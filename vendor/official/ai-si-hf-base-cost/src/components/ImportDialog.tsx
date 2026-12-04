import { useMemo, useState } from "react";
import {
  applyMapping,
  buildTemplateWorkbook,
  downloadWorkbook,
  employeesFromRows,
  emptyMapping,
  preparePayroll,
  TEMPLATE_FILENAME,
  type ColumnField,
  type ColumnMapping,
} from "../lib/excel.ts";
import { formatNumber } from "../lib/format.ts";
import type { Employee } from "../types.ts";
import { Button } from "./Button.tsx";
import { Modal } from "./Modal.tsx";

const FIELDS: Array<[ColumnField, string]> = [
  ["name", "姓名"],
  ["department", "部门"],
  ["oldSiBase", "原缴费基数"],
  ["oldHfBase", "原公积金缴费基数（可空）"],
  ["avgWage", "上年度月均工资"],
];

export function ImportDialog({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (people: Employee[]) => void;
}) {
  const [sheetName, setSheetName] = useState("");
  const [matrix, setMatrix] = useState<string[][]>([]);
  const [headerIndex, setHeaderIndex] = useState(0);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping());
  const [error, setError] = useState("");

  const table = useMemo(
    () => (matrix.length ? applyMapping(matrix, headerIndex, mapping) : null),
    [matrix, headerIndex, mapping],
  );
  const imported = table ? employeesFromRows(table.rows) : { employees: [], skipped: [] };
  const headers = table?.headers ?? [];

  async function onFile(file: File) {
    setError("");
    try {
      const prepared = preparePayroll(await file.arrayBuffer());
      setSheetName(prepared.sheetName);
      setMatrix(prepared.matrix);
      setHeaderIndex(prepared.headerIndex);
      setMapping(prepared.mapping);
    } catch {
      setError("这个文件读不出来。请用「📥 下载标准工资导入模板」另存后再试。");
    }
  }

  return (
    <Modal open={open} title="智能列映射" onClose={onClose} wide>
      <p className="text-sm leading-6">
        先下载模板，或直接选择已有工资表。表头会自动对应，也可以手动改。预览列出全部数据行，合法工资和基数按原值保留，不会静默截断。
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="navy"
          onClick={() => downloadWorkbook(buildTemplateWorkbook(), TEMPLATE_FILENAME)}
        >
          📥 下载标准工资导入模板
        </Button>
        <label className="inline-flex cursor-pointer items-center rounded-lg bg-jade px-3 py-2 text-sm text-paper">
          选择工资表
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void onFile(file);
            }}
          />
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-cinnabar">{error}</p> : null}
      {table ? (
        <>
          <p className="mt-3 text-sm">
            读取工作表「{sheetName}」，表头在第 {table.headerRowNumber} 行。共列出 {table.rows.length} 行，空行 {table.blankRows} 行已单独计数。可导入 {imported.employees.length} 人，另有 {imported.skipped.length} 行因缺字段或金额无效不会导入，这些行仍留在下面。
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {FIELDS.map(([field, label]) => (
              <label key={field} className="text-xs">
                <span className="mb-1 block">{label}</span>
                <select
                  value={mapping[field] ?? ""}
                  className="w-full rounded-lg border border-ink bg-paper px-2 py-1.5 text-sm"
                  onChange={(event) => {
                    const value = event.target.value;
                    setMapping((current) => ({ ...current, [field]: value === "" ? null : Number(value) }));
                  }}
                >
                  <option value="">不对应</option>
                  {headers.map((header, index) => (
                    <option key={`${header}-${index}`} value={index}>
                      {header || `第 ${index + 1} 列`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="mt-3 max-h-[50vh] overflow-auto rounded-xl border border-ink">
            <table className="min-w-[860px] w-full text-xs">
              <thead className="sticky top-0 bg-paper">
                <tr className="text-left">
                  <th className="px-2 py-2">行</th>
                  <th className="px-2 py-2">姓名</th>
                  <th className="px-2 py-2">部门</th>
                  <th className="px-2 py-2">原缴费基数</th>
                  <th className="px-2 py-2">原公积金基数</th>
                  <th className="px-2 py-2">上年度月均工资</th>
                  <th className="px-2 py-2">检查</th>
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row) => (
                  <tr key={row.rowNumber} className={row.issues.length ? "bg-cinnabar text-paper" : "bg-paper"}>
                    <td className="px-2 py-1">{row.rowNumber}</td>
                    <td className="px-2 py-1">{row.name}</td>
                    <td className="px-2 py-1">{row.department}</td>
                    <td className="px-2 py-1 tabular-nums">{row.oldSiBase == null ? "—" : formatNumber(row.oldSiBase)}</td>
                    <td className="px-2 py-1 tabular-nums">{row.oldHfBase == null ? "随原基数" : formatNumber(row.oldHfBase)}</td>
                    <td className="px-2 py-1 tabular-nums">{row.avgWage == null ? "—" : formatNumber(row.avgWage)}</td>
                    <td className="px-2 py-1">{row.issues.length ? row.issues.join("；") : "可导入"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Button variant="primary" disabled={!imported.employees.length} onClick={() => onImport(imported.employees)}>
              确认导入 {imported.employees.length} 人
            </Button>
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm text-ink">还没有选择工资表。选中后，这里会列出每一行，供你核对列映射。</p>
      )}
    </Modal>
  );
}
