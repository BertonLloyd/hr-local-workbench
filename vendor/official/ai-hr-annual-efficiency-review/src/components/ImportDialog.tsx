import { useEffect, useMemo, useState } from "react";
import {
  FIELD_DEFS,
  autoMap,
  buildImportedLedger,
  mapAllRows,
  prepareImportMatrix,
  readWorkbook,
  replaceImportCell,
  rowErrors,
  type ColumnMap,
  type MappedRow,
} from "../engine/importing";
import { parseReviewYear } from "../engine/parse";
import { templateWorkbook } from "../engine/template";
import type { Ledger } from "../engine/types";
import { downloadBlob } from "../lib/download";
import { CommitInput } from "./CommitInput";

export function ImportDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (ledger: Ledger) => void;
}) {
  const [matrix, setMatrix] = useState<unknown[][]>([]);
  const [columns, setColumns] = useState<ColumnMap[]>([]);
  const [rows, setRows] = useState<MappedRow[]>([]);
  const [trailing, setTrailing] = useState(0);
  const [yearText, setYearText] = useState("2025");
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const visible = useMemo(
    () => (onlyErrors ? rows.filter((row) => rowErrors(row).length > 0) : rows),
    [onlyErrors, rows],
  );
  if (!open) return null;

  function applyColumns(next: ColumnMap[], source = matrix) {
    const mapped = mapAllRows(source, next);
    setColumns(next);
    setRows(mapped.rows);
    setTrailing(mapped.trailingBlank);
  }

  async function onFile(file: File) {
    try {
      const prepared = prepareImportMatrix(readWorkbook(await file.arrayBuffer()));
      const headers = prepared.matrix[0] ?? [];
      const next = autoMap(headers);
      setMatrix(prepared.matrix);
      setMessage(prepared.note || (prepared.matrix.length < 2 ? "这张表除了表头没有数据行。" : ""));
      applyColumns(next, prepared.matrix);
    } catch {
      setMessage("这个文件没有读出来，请确认它是表格。");
    }
  }

  function confirm() {
    const year = parseReviewYear(yearText);
    if (!year.ok) {
      setMessage(`复盘年份：${year.error}`);
      return;
    }
    const built = buildImportedLedger(rows, year.value);
    if (!built.ok) {
      setMessage(built.errors.slice(0, 6).join(" "));
      return;
    }
    onConfirm(built.ledger);
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-3">
      <div className="mx-auto my-4 w-full max-w-6xl rounded-2xl bg-paper p-4 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">导入花名册/成本表</h2>
            <p className="text-sm text-mute">先对上列，再看全部行。确认后页面显示表内原名。</p>
          </div>
          <button type="button" className="biz-btn light" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="biz-btn cursor-pointer">
            选择表格
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onFile(file);
                event.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            className="biz-btn light"
            onClick={() =>
              downloadBlob(
                templateWorkbook(),
                "花名册与成本模板.xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              )
            }
          >
            下载空白模板
          </button>
          <label className="flex items-center gap-2 text-sm">
            复盘年份
            <CommitInput
              ariaLabel="复盘年份"
              value={yearText}
              onCommit={setYearText}
              className="h-9 w-24 rounded-lg border border-line bg-card px-2"
            />
          </label>
        </div>
        {columns.length > 0 ? (
          <div className="mt-4 space-y-3">
            <h3 className="text-sm font-semibold">列对应</h3>
            <div className="grid gap-2 md:grid-cols-2">
              {columns.map((column) => (
                <label key={column.index} className="text-sm">
                  <span className="keep">{column.header || `第 ${column.index + 1} 列`}</span>
                  <select
                    aria-label={`${column.header || "空白列"}对应字段`}
                    className="dept-select mt-1 w-full"
                    value={column.field}
                    onChange={(event) => {
                      const field = event.target.value;
                      applyColumns(
                        columns.map((item) => {
                          if (item.index === column.index) return { ...item, field };
                          if (field && item.field === field) return { ...item, field: "" };
                          return item;
                        }),
                      );
                      setMessage("调整列对应后，已按原表重新读取。");
                    }}
                  >
                    <option value="">不导入这一列</option>
                    {FIELD_DEFS.map((field) => (
                      <option key={field.key} value={field.key}>
                        {field.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p>
                共 {rows.length} 行，预览已列出 {visible.length} 行
                {onlyErrors ? `，全部 ${rows.length} 行仍保留` : ""}。
                {trailing > 0 ? ` 表尾空行 ${trailing} 行已标明不导入。` : ""}
              </p>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={onlyErrors} onChange={(event) => setOnlyErrors(event.target.checked)} />
                只看有问题的行
              </label>
            </div>
            <div className="table-scroll max-h-[28rem] overflow-y-auto rounded-xl border border-line">
              <table className="sheet">
                <thead className="sticky top-0 bg-card">
                  <tr>
                    <th>导入</th>
                    <th>行号</th>
                    {FIELD_DEFS.filter((field) => columns.some((column) => column.field === field.key)).map((field) => (
                      <th key={field.key}>{field.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => {
                    const fields = FIELD_DEFS.filter((field) => columns.some((column) => column.field === field.key));
                    return (
                      <tr key={row.sourceIndex}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`导入第 ${row.sourceIndex} 行`}
                            checked={row.included}
                            disabled={Boolean(row.cells._blank)}
                            onChange={(event) =>
                              setRows((current) =>
                                current.map((item) =>
                                  item.sourceIndex === row.sourceIndex
                                    ? { ...item, included: event.target.checked }
                                    : item,
                                ),
                              )
                            }
                          />
                        </td>
                        <td>{row.sourceIndex}</td>
                        {fields.map((field) => {
                          const cell = row.cells[field.key];
                          return (
                            <td key={field.key} className={cell?.error ? "bg-signal/10" : undefined}>
                              <CommitInput
                                ariaLabel={`第 ${row.sourceIndex} 行 ${field.label}`}
                                value={cell?.raw ?? ""}
                                onCommit={(text) =>
                                  setRows((current) => replaceImportCell(current, row.sourceIndex, field.key, text))
                                }
                                className="w-28 rounded border border-line bg-paper px-2 py-1"
                              />
                              {cell?.error ? <span className="block text-xs text-signal">{cell.error}</span> : null}
                              {cell?.hint ? <span className="block text-xs text-mute">{cell.hint}</span> : null}
                            </td>
                          );
                        })}
                        {row.cells._blank?.error ? <td className="text-signal">{row.cells._blank.error}</td> : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-mute">还没有选择表格。也可以先下载空白模板，按列填好再导入。</p>
        )}
        {message ? <p className="mt-3 text-sm text-signal">{message}</p> : null}
        <div className="mt-4 flex justify-end">
          <button type="button" className="biz-btn" onClick={confirm} disabled={rows.length === 0}>
            确认导入
          </button>
        </div>
      </div>
    </div>
  );
}
