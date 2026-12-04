import { useMemo, useState } from "react";
import { BTN_TEMPLATE, IMPORT_TITLE } from "../content/copy.ts";
import {
  IMPORT_FIELDS,
  buildEmployees,
  buildTemplateWorkbook,
  downloadWorkbook,
  emptyMapping,
  pickSheetName,
  previewLines,
  readSheets,
  splitHeader,
  suggestMapping,
  type ColumnMapping,
  type SheetMatrix,
} from "../lib/excel.ts";
import type { Employee } from "../lib/types.ts";
import { Dialog } from "./ui.tsx";

export function ImportDialog({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (employees: Employee[], notes: string[]) => void;
}) {
  const [sheets, setSheets] = useState<SheetMatrix[]>([]);
  const [sheetName, setSheetName] = useState("");
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping());
  const [mappingSheet, setMappingSheet] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);

  const sheet = sheets.find((item) => item.name === sheetName) ?? sheets[0];
  const { headers, rows } = useMemo(() => splitHeader(sheet?.matrix ?? []), [sheet]);
  const suggested = useMemo(() => suggestMapping(headers), [headers]);
  const activeMapping = mappingSheet === (sheet?.name ?? "") ? mapping : suggested;

  const lines = useMemo(() => previewLines(rows, activeMapping), [activeMapping, rows]);
  const notes = useMemo(() => (rows.length ? buildEmployees(lines).notes : []), [lines, rows.length]);

  async function loadFile(file: File) {
    setError("");
    setReading(true);
    try {
      const buffer = await file.arrayBuffer();
      const nextSheets = readSheets(buffer);
      if (nextSheets.length === 0) {
        setError("这个文件里没有表格。");
        return;
      }
      setSheets(nextSheets);
      setSheetName(pickSheetName(nextSheets.map((item) => item.name)));
    } catch {
      setError("没有读出表格。请用「📥 下载标准考勤模板」另存后再试。");
    } finally {
      setReading(false);
    }
  }

  function confirm() {
    if (activeMapping.name == null) {
      setError("请先指定姓名列。");
      return;
    }
    const built = buildEmployees(lines);
    if (built.employees.length === 0) {
      setError(built.notes.join(" ") || "没有可导入的人员。");
      return;
    }
    onImported(built.employees, built.notes);
  }

  return (
    <Dialog title={IMPORT_TITLE} titleId="import-title" onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="rounded-full bg-jade px-3 py-2 text-sm font-medium text-white" onClick={() => downloadWorkbook(buildTemplateWorkbook(), "标准考勤模板.xlsx")}>
          {BTN_TEMPLATE}
        </button>
        <label className="cursor-pointer rounded-full bg-navy px-3 py-2 text-sm text-white">
          选择表格
          <input
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void loadFile(file);
            }}
          />
        </label>
        {sheets.length > 1 ? (
          <select value={sheetName} onChange={(event) => setSheetName(event.target.value)} className="rounded-full border border-navy/15 bg-white px-3 py-2 text-sm" aria-label="工作表">
            {sheets.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
        ) : null}
      </div>
      <p className="mt-3 text-sm leading-6 text-navy/75">
        把每一列对到下面的字段。预览列出全部 {rows.length} 行，不会截断合法的小时、天数或金额。空行会标明后忽略，其余行原样进入核对。
      </p>
      {reading ? <p className="mt-2 text-sm">正在读取表格…</p> : null}
      {error ? <p className="mt-2 text-sm text-cinnabar" role="alert">{error}</p> : null}
      <div
        className="mt-3 rounded-2xl border border-dashed border-navy/20 bg-white px-4 py-6 text-center text-sm text-navy/70"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file) void loadFile(file);
        }}
      >
        也可以把表格拖到这里
      </div>
      {headers.length > 0 ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {IMPORT_FIELDS.map((field) => (
            <label key={field.key} className="text-sm">
              <span className="text-navy/70">{field.label}{field.key === "name" ? "（必填）" : ""}</span>
              <select
                className="mt-1 w-full rounded-xl border border-navy/15 bg-white px-2 py-1.5"
                value={activeMapping[field.key] ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  const sheetKey = sheet?.name ?? "";
                  setMappingSheet(sheetKey);
                  setMapping((current) => ({
                    ...(mappingSheet === sheetKey ? current : suggested),
                    [field.key]: value === "" ? null : Number(value),
                  }));
                }}
              >
                <option value="">不导入</option>
                {headers.map((header, index) => (
                  <option key={`${header}-${index}`} value={index}>{header || `第 ${index + 1} 列`}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}
      {notes.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-navy/80">
          {notes.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : null}
      {lines.length > 0 ? (
        <div className="mt-3 max-h-[420px] overflow-auto rounded-2xl ring-1 ring-navy/10">
          <table className="w-full min-w-[980px] border-collapse text-xs">
            <thead className="sticky top-0 bg-paper text-left">
              <tr>
                <th className="px-2 py-2">行</th>
                <th className="px-2 py-2">姓名</th>
                <th className="px-2 py-2">部门</th>
                <th className="px-2 py-2">日期</th>
                <th className="px-2 py-2">当日小时</th>
                <th className="px-2 py-2">工作日</th>
                <th className="px-2 py-2">休息日</th>
                <th className="px-2 py-2">三薪小时</th>
                <th className="px-2 py-2">基本工资</th>
                <th className="px-2 py-2">事假</th>
                <th className="px-2 py-2">病假</th>
                <th className="px-2 py-2">缺卡</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.sourceRow} className={`border-t border-navy/5 ${line.blank ? "text-navy/40" : ""}`}>
                  <td className="px-2 py-1">{line.sourceRow}{line.blank ? " 空行" : ""}</td>
                  <td className="px-2 py-1">{showText(line.name, line.invalid.includes("name"))}</td>
                  <td className="px-2 py-1">{line.department}</td>
                  <td className="px-2 py-1">{line.invalid.includes("date") ? <span className="text-cinnabar">{line.raw.date}</span> : line.date}</td>
                  <NumCell value={line.dailyHours} invalid={line.invalid.includes("dailyHours")} raw={line.raw.dailyHours} />
                  <NumCell value={line.weekdayHours} invalid={line.invalid.includes("weekdayHours")} raw={line.raw.weekdayHours} />
                  <NumCell value={line.restHours} invalid={line.invalid.includes("restHours")} raw={line.raw.restHours} />
                  <NumCell value={line.statutoryHours} invalid={line.invalid.includes("statutoryHours")} raw={line.raw.statutoryHours} />
                  <NumCell value={line.baseSalary} invalid={line.invalid.includes("baseSalary")} raw={line.raw.baseSalary} />
                  <NumCell value={line.personalLeaveDays} invalid={line.invalid.includes("personalLeaveDays")} raw={line.raw.personalLeaveDays} />
                  <NumCell value={line.sickLeaveDays} invalid={line.invalid.includes("sickLeaveDays")} raw={line.raw.sickLeaveDays} />
                  <NumCell value={line.missingPunchCount} invalid={line.invalid.includes("missingPunchCount")} raw={line.raw.missingPunchCount} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="rounded-full bg-navy px-4 py-2 text-sm text-white disabled:opacity-40" disabled={rows.length === 0} onClick={confirm}>确认导入</button>
        <button type="button" className="rounded-full bg-white px-4 py-2 text-sm ring-1 ring-navy/10" onClick={onClose}>取消</button>
      </div>
    </Dialog>
  );
}

function showText(value: string, invalid: boolean) {
  if (invalid) return <span className="text-cinnabar">{value}</span>;
  return value || "—";
}

function NumCell({ value, invalid, raw }: { value: number | null; invalid: boolean; raw: string }) {
  if (invalid) return <td className="px-2 py-1 text-cinnabar">{raw}</td>;
  if (value == null) return <td className="px-2 py-1 text-navy/40">—</td>;
  return <td className="px-2 py-1 tabular-nums">{String(value)}</td>;
}
