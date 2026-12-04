import { useMemo, useState } from "react";
import { BTN_TEMPLATE, DIALOG_MAPPING } from "../content/copy";
import type { Notice, Person } from "../types";
import {
  buildPreview,
  downloadTemplate,
  emptyMapping,
  FIELD_DEFS,
  guessMapping,
  mappingReady,
  readFirstTable,
  type ColumnMapping,
  type SheetTable,
} from "../lib/workbook";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";

export function ImportDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (people: Person[], notices: Notice[]) => void;
}) {
  const [table, setTable] = useState<SheetTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const preview = useMemo(() => (table ? buildPreview(table, mapping) : null), [table, mapping]);
  const duplicateColumn = useMemo(() => {
    const seen = new Set<number>();
    for (const field of FIELD_DEFS) {
      const index = mapping[field.key];
      if (index == null) continue;
      if (seen.has(index)) return true;
      seen.add(index);
    }
    return false;
  }, [mapping]);

  return (
    <Dialog
      wide
      open={open}
      onOpenChange={onOpenChange}
      title={DIALOG_MAPPING}
      description="先下载模板或选择花名册。预览会列出文件中的全部数据行，月薪和人数按原值保留。"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => downloadTemplate()}>
            {BTN_TEMPLATE}
          </Button>
          <label className="inline-flex h-10 cursor-pointer items-center rounded-md bg-ink px-3 text-sm text-paper">
            {reading ? "正在读取花名册…" : "选择花名册文件"}
            <input
              data-testid="import-file"
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                setReading(true);
                setError("");
                try {
                  const next = readFirstTable(await file.arrayBuffer());
                  if (!next.headers.length) {
                    setError("这个文件没有读出表格，请换用模板另存后再试。");
                    setTable(null);
                    return;
                  }
                  setTable(next);
                  setMapping(guessMapping(next.headers));
                } catch {
                  setError("这个文件没有读出表格，请换用模板另存后再试。");
                  setTable(null);
                } finally {
                  setReading(false);
                }
              }}
            />
          </label>
        </div>
        {error ? <p className="text-sm text-seal">{error}</p> : null}
        {table && preview ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELD_DEFS.map((field) => (
                <label key={field.key} className="text-sm">
                  {field.label}
                  {field.required ? "（必选）" : "（可选）"}
                  <select
                    className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-white px-2"
                    value={mapping[field.key] == null ? "" : String(mapping[field.key])}
                    onChange={(event) => {
                      const value = event.target.value;
                      setMapping((current) => ({ ...current, [field.key]: value === "" ? null : Number(value) }));
                    }}
                  >
                    <option value="">{field.required ? "请选择列" : "不导入此列"}</option>
                    {table.headers.map((header, index) => (
                      <option key={`${header}-${index}`} value={index}>
                        第 {index + 1} 列 {header || "（空表头）"}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="text-sm" data-testid="preview-count">
              预览 {preview.previews.length} 行，将导入 {preview.people.length} 人。来自工作表「{table.sheetName}」。
              {table.blankSkipped ? `末尾空行 ${table.blankSkipped} 行已单独跳过，不计入人数。` : "合法人数和月薪不做截断。"}
            </p>
            {duplicateColumn ? <p className="text-sm text-seal">同一列不能同时映射到两个字段。</p> : null}
            <div className="max-h-[46vh] overflow-auto rounded-lg border border-ink/20">
              <table className="min-w-[880px] w-full text-left text-xs">
                <thead className="sticky top-0 bg-paper">
                  <tr>
                    {["行号", "状态", "姓名", "汇报对象", "部门", "职级", "岗位", "月薪"].map((head) => (
                      <th key={head} className="px-2 py-2 font-medium">
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.previews.map((row) => (
                    <tr key={row.rowNumber} className="border-t border-ink/10">
                      <td className="px-2 py-1 tabular">{row.rowNumber}</td>
                      <td className="px-2 py-1">{row.note}</td>
                      <td className="px-2 py-1">{row.name}</td>
                      <td className="px-2 py-1">{row.managerName}</td>
                      <td className="px-2 py-1">{row.dept}</td>
                      <td className="px-2 py-1">{row.rank}</td>
                      <td className="px-2 py-1">{row.title}</td>
                      <td className="px-2 py-1 tabular">{row.salaryText}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button
              variant="jade"
              disabled={!mappingReady(mapping) || duplicateColumn || preview.people.length === 0}
              onClick={() => {
                onConfirm(preview.people, preview.notices);
                onOpenChange(false);
              }}
            >
              按此映射开始诊断
            </Button>
          </>
        ) : (
          <p className="text-sm leading-6 text-ink/70">还没有选择文件。模板第一张表叫「花名册」，请删掉示例行后再填写本公司人员。</p>
        )}
      </div>
    </Dialog>
  );
}
