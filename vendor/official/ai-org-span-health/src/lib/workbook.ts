import * as XLSX from "xlsx";
import type { Notice, Person } from "../types";

export type FieldKey = "name" | "manager" | "dept" | "rank" | "title" | "salary";

export type ColumnMapping = Record<FieldKey, number | null>;

export type SheetTable = {
  sheetName: string;
  headers: string[];
  rows: unknown[][];
  blankSkipped: number;
};

export type PreviewRow = {
  rowNumber: number;
  status: "ok" | "missing-name" | "empty";
  note: string;
  name: string;
  managerName: string;
  dept: string;
  rank: string;
  title: string;
  salary: number | null;
  salaryText: string;
};

type FieldDef = {
  key: FieldKey;
  label: string;
  required: boolean;
  synonyms: string[];
};

export const FIELD_DEFS: FieldDef[] = [
  { key: "name", label: "姓名", required: true, synonyms: ["姓名", "员工姓名", "名字", "人员姓名", "员工"] },
  { key: "manager", label: "汇报对象", required: true, synonyms: ["汇报对象", "直属上级", "直接上级", "上级姓名", "汇报给", "直属主管"] },
  { key: "dept", label: "部门", required: true, synonyms: ["部门", "所属部门", "部门名称"] },
  { key: "rank", label: "职级", required: true, synonyms: ["职级", "级别", "职等"] },
  { key: "title", label: "岗位", required: false, synonyms: ["岗位", "职位", "职务", "岗位名称"] },
  { key: "salary", label: "月薪", required: false, synonyms: ["月薪", "月度薪酬", "薪资", "月工资", "工资"] },
];

export function emptyMapping(): ColumnMapping {
  return { name: null, manager: null, dept: null, rank: null, title: null, salary: null };
}

function normHeader(value: string): string {
  return value.replace(/^\uFEFF/, "").replace(/\s+/g, "").trim();
}

function cellText(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

export function parseSalary(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = String(value).replace(/[,，\s元￥¥]/g, "").trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function salaryText(value: unknown, parsed: number | null): string {
  if (value == null || value === "") return "";
  if (parsed == null) return String(value);
  if (Number.isInteger(parsed)) return String(parsed);
  return String(parsed);
}

function isBlankRow(row: unknown[]): boolean {
  return row.every((cell) => cell == null || String(cell).trim() === "");
}

export function guessMapping(headers: string[]): ColumnMapping {
  const mapping = emptyMapping();
  const scored: { key: FieldKey; index: number; score: number }[] = [];
  for (const field of FIELD_DEFS) {
    let bestIndex = -1;
    let bestScore = 0;
    headers.forEach((header, index) => {
      const normalized = normHeader(header);
      for (const synonym of field.synonyms) {
        const needle = normHeader(synonym);
        let score = 0;
        if (normalized === needle) score = 100 + needle.length;
        else if (needle && normalized.includes(needle)) score = 50 + needle.length;
        if (score > bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      }
    });
    if (bestScore > 0) scored.push({ key: field.key, index: bestIndex, score: bestScore });
  }
  scored.sort((a, b) => b.score - a.score);
  const used = new Set<number>();
  for (const item of scored) {
    if (used.has(item.index)) continue;
    used.add(item.index);
    mapping[item.key] = item.index;
  }
  return mapping;
}

export function readFirstTable(data: ArrayBuffer | Uint8Array): SheetTable {
  const book = XLSX.read(data, { type: "array", cellDates: false });
  const sheetName = book.SheetNames.find((name) => name === "花名册") ?? book.SheetNames[0];
  if (!sheetName) {
    return { sheetName: "", headers: [], rows: [], blankSkipped: 0 };
  }
  const sheet = book.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: true }) as unknown[][];
  if (matrix.length === 0) return { sheetName, headers: [], rows: [], blankSkipped: 0 };
  const headers = (matrix[0] ?? []).map((cell) => cellText(cell));
  const body = matrix.slice(1).map((row) => (Array.isArray(row) ? row : []));
  let end = body.length;
  let blankSkipped = 0;
  while (end > 0 && isBlankRow(body[end - 1] ?? [])) {
    end -= 1;
    blankSkipped += 1;
  }
  return { sheetName, headers, rows: body.slice(0, end), blankSkipped };
}

export function buildPreview(table: SheetTable, mapping: ColumnMapping): { previews: PreviewRow[]; people: Person[]; notices: Notice[] } {
  const previews: PreviewRow[] = [];
  const notices: Notice[] = [];
  table.rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const read = (key: FieldKey) => {
      const column = mapping[key];
      if (column == null) return "";
      return row[column];
    };
    const name = cellText(read("name"));
    const managerName = cellText(read("manager"));
    const dept = cellText(read("dept"));
    const rank = cellText(read("rank"));
    const title = cellText(read("title"));
    const rawSalary = mapping.salary == null ? "" : read("salary");
    const salary = mapping.salary == null ? null : parseSalary(rawSalary);
    const text = mapping.salary == null ? "" : salaryText(rawSalary, salary);
    if (isBlankRow(row)) {
      previews.push({
        rowNumber,
        status: "empty",
        note: "空行，不进入诊断",
        name: "",
        managerName: "",
        dept: "",
        rank: "",
        title: "",
        salary: null,
        salaryText: "",
      });
      return;
    }
    if (!name) {
      const note = "没有姓名，这一行不进入诊断";
      previews.push({
        rowNumber,
        status: "missing-name",
        note,
        name: "",
        managerName,
        dept,
        rank,
        title,
        salary,
        salaryText: text,
      });
      notices.push({ level: "error", message: `第 ${rowNumber} 行没有姓名，这一行没有进入诊断。` });
      return;
    }
    let note = "将导入";
    if (mapping.salary != null && cellText(rawSalary) !== "" && salary == null) {
      note = "将导入；月薪无法识别，按未填处理";
    }
    previews.push({
      rowNumber,
      status: "ok",
      note,
      name,
      managerName,
      dept,
      rank,
      title,
      salary,
      salaryText: text || (salary == null ? "" : String(salary)),
    });
  });

  const counts = new Map<string, number>();
  const people: Person[] = [];
  for (const preview of previews) {
    if (preview.status !== "ok") continue;
    const seen = (counts.get(preview.name) ?? 0) + 1;
    counts.set(preview.name, seen);
    people.push({
      id: seen === 1 ? preview.name : `${preview.name}#${preview.rowNumber}`,
      name: preview.name,
      title: preview.title,
      dept: preview.dept,
      rank: preview.rank,
      salary: preview.salary,
      managerName: preview.managerName,
      rowNumber: preview.rowNumber,
    });
  }
  return { previews, people, notices };
}

export function mappingReady(mapping: ColumnMapping): boolean {
  return FIELD_DEFS.filter((field) => field.required).every((field) => mapping[field.key] != null);
}

export function templateWorkbook(): XLSX.WorkBook {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["姓名", "汇报对象", "部门", "职级", "岗位", "月薪"],
    ["赵明", "", "总经办", "M8", "总经理", 30000],
    ["钱芳", "赵明", "总经办", "P3", "专员", 8000],
  ]);
  sheet["!cols"] = [{ wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 12 }, { wch: 16 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(book, sheet, "花名册");
  const note = XLSX.utils.aoa_to_sheet([
    ["填写说明"],
    ["一行一个人。姓名不要重复。"],
    ["汇报对象填写直属上级的姓名，要和上级那一行的姓名完全一致。"],
    ["最高负责人的汇报对象留空。不要填部门名称。"],
    ["职级用来识别管理者。默认识别词是 M、经理、主管、总监。专员请写成 P2、P3。"],
    ["月薪可以不填。填写时请用脱敏后的整数，建议整百或整千。"],
    ["请删掉花名册里的两行示例，再填本公司人员。"],
    ["本表只在您的电脑上使用，不会上传。"],
  ]);
  note["!cols"] = [{ wch: 72 }];
  XLSX.utils.book_append_sheet(book, note, "填写说明");
  book.Props = { Title: "花名册模板", Author: "李维天" };
  return book;
}

export function downloadTemplate() {
  XLSX.writeFile(templateWorkbook(), "花名册模板.xlsx");
}
