import * as XLSX from "xlsx";
import { explainRow, tagLabel } from "./calculate.ts";
import { formatLimit, roundMoney } from "./money.ts";
import type { Employee, PayMode, PayRow, Rules } from "./types.ts";

export const TEMPLATE_HEADERS = [
  "工号",
  "脱敏姓名",
  "部门",
  "基本工资",
  "应发工资",
  "实发工资",
  "自定义加班基数",
  "工作日加班小时",
  "休息日加班小时",
  "法定三薪加班小时",
  "已认定三薪小时",
  "事假天数",
  "病假天数",
  "缺卡次数",
] as const;

export const DAILY_HEADERS = [
  "工号",
  "脱敏姓名",
  "部门",
  "日期",
  "当日加班小时",
  "基本工资",
  "应发工资",
  "实发工资",
  "自定义加班基数",
  "已认定三薪小时",
  "事假天数",
  "病假天数",
  "缺卡次数",
] as const;

export const IMPORT_FIELDS = [
  { key: "id", label: "工号" },
  { key: "name", label: "脱敏姓名" },
  { key: "department", label: "部门" },
  { key: "baseSalary", label: "基本工资" },
  { key: "grossSalary", label: "应发工资" },
  { key: "netSalary", label: "实发工资" },
  { key: "customBase", label: "自定义加班基数" },
  { key: "weekdayHours", label: "工作日加班小时" },
  { key: "restHours", label: "休息日加班小时" },
  { key: "statutoryHours", label: "法定三薪加班小时" },
  { key: "recognizedStatutoryHours", label: "已认定三薪小时" },
  { key: "personalLeaveDays", label: "事假天数" },
  { key: "sickLeaveDays", label: "病假天数" },
  { key: "missingPunchCount", label: "缺卡次数" },
  { key: "date", label: "日期" },
  { key: "dailyHours", label: "当日加班小时" },
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number]["key"];

export type ColumnMapping = Record<ImportFieldKey, number | null>;

const ALIASES: Record<ImportFieldKey, readonly string[]> = {
  id: ["工号", "员工编号", "编号", "员工工号"],
  name: ["脱敏姓名", "姓名", "员工姓名", "名字"],
  department: ["部门", "科室", "组织"],
  baseSalary: ["基本工资", "基本薪资", "底薪"],
  grossSalary: ["应发工资", "应发", "应发合计"],
  netSalary: ["实发工资", "实发", "实发合计"],
  customBase: ["自定义加班基数", "自定义基数", "加班基数"],
  weekdayHours: ["工作日加班小时", "工作日加班", "延时加班小时", "平时加班小时"],
  restHours: ["休息日加班小时", "休息日加班", "双薪加班小时"],
  statutoryHours: ["法定三薪加班小时", "三薪加班小时", "法定加班小时", "春节三薪小时"],
  recognizedStatutoryHours: ["已认定三薪小时", "已计三薪小时", "工资表三薪小时"],
  personalLeaveDays: ["事假天数", "事假"],
  sickLeaveDays: ["病假天数", "病假"],
  missingPunchCount: ["缺卡次数", "缺卡", "未补卡次数"],
  date: ["日期", "考勤日期", "加班日期"],
  dailyHours: ["当日加班小时", "当天加班小时", "加班小时"],
};

export interface SheetMatrix {
  name: string;
  matrix: unknown[][];
}

export interface PreviewLine {
  sourceRow: number;
  id: string;
  name: string;
  department: string;
  date: string;
  dailyHours: number | null;
  weekdayHours: number | null;
  restHours: number | null;
  statutoryHours: number | null;
  recognizedStatutoryHours: number | null;
  baseSalary: number | null;
  grossSalary: number | null;
  netSalary: number | null;
  customBase: number | null;
  personalLeaveDays: number | null;
  sickLeaveDays: number | null;
  missingPunchCount: number | null;
  raw: Record<ImportFieldKey, string>;
  invalid: ImportFieldKey[];
  blank: boolean;
}

export interface BuiltImport {
  employees: Employee[];
  notes: string[];
}

const BASE_LABEL = {
  base: "基本工资",
  gross: "应发",
  net: "实发",
  custom: "自定义",
} as const;

const PAY_LABEL = {
  cash: "全发加班费",
  comp: "休息日优先调休",
} as const;

export function emptyMapping(): ColumnMapping {
  return {
    id: null,
    name: null,
    department: null,
    baseSalary: null,
    grossSalary: null,
    netSalary: null,
    customBase: null,
    weekdayHours: null,
    restHours: null,
    statutoryHours: null,
    recognizedStatutoryHours: null,
    personalLeaveDays: null,
    sickLeaveDays: null,
    missingPunchCount: null,
    date: null,
    dailyHours: null,
  };
}

export function suggestMapping(headers: string[]): ColumnMapping {
  const mapping = emptyMapping();
  const used = new Set<number>();
  for (const field of IMPORT_FIELDS) {
    const index = headers.findIndex((header, headerIndex) => {
      if (used.has(headerIndex)) return false;
      return ALIASES[field.key].includes(header.trim());
    });
    if (index >= 0) {
      used.add(index);
      mapping[field.key] = index;
    }
  }
  return mapping;
}

export function parseLooseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean" || value == null) return null;
  const text = String(value).trim().replace(/,/g, "").replace(/，/g, "").replace(/元|小时|天/g, "").trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function excelSerialToIso(serial: number): string {
  const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateCell(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (typeof value === "number" && value > 20000 && value < 80000) return excelSerialToIso(value);
  const text = String(value ?? "").trim();
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
  if (!match) return "";
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
}

export function splitHeader(matrix: unknown[][]): { headers: string[]; rows: unknown[][] } {
  if (matrix.length === 0) return { headers: [], rows: [] };
  const headers = (matrix[0] ?? []).map((cell) => String(cell ?? "").trim());
  return { headers, rows: matrix.slice(1) };
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return parseDateCell(value);
  return String(value).trim();
}

function readMapped(row: unknown[], index: number | null): unknown {
  if (index == null) return "";
  return row[index] ?? "";
}

export function previewLines(rows: unknown[][], mapping: ColumnMapping): PreviewLine[] {
  return rows.map((row, index) => {
    const raw = {} as Record<ImportFieldKey, string>;
    const invalid: ImportFieldKey[] = [];
    for (const field of IMPORT_FIELDS) {
      raw[field.key] = cellText(readMapped(row, mapping[field.key]));
    }
    const numeric = (key: ImportFieldKey): number | null => {
      if (mapping[key] == null) return null;
      const value = readMapped(row, mapping[key]);
      if (cellText(value) === "") return null;
      const parsed = parseLooseNumber(value);
      if (parsed == null) invalid.push(key);
      return parsed;
    };
    const line: PreviewLine = {
      sourceRow: index + 2,
      id: mapping.id == null ? "" : cellText(readMapped(row, mapping.id)),
      name: mapping.name == null ? "" : cellText(readMapped(row, mapping.name)),
      department: mapping.department == null ? "" : cellText(readMapped(row, mapping.department)),
      date: mapping.date == null ? "" : parseDateCell(readMapped(row, mapping.date)),
      dailyHours: numeric("dailyHours"),
      weekdayHours: numeric("weekdayHours"),
      restHours: numeric("restHours"),
      statutoryHours: numeric("statutoryHours"),
      recognizedStatutoryHours: numeric("recognizedStatutoryHours"),
      baseSalary: numeric("baseSalary"),
      grossSalary: numeric("grossSalary"),
      netSalary: numeric("netSalary"),
      customBase: numeric("customBase"),
      personalLeaveDays: numeric("personalLeaveDays"),
      sickLeaveDays: numeric("sickLeaveDays"),
      missingPunchCount: numeric("missingPunchCount"),
      raw,
      invalid,
      blank: false,
    };
    if (mapping.date != null && cellText(readMapped(row, mapping.date)) !== "" && line.date === "") {
      invalid.push("date");
    }
    line.blank = !line.name && !line.id && !line.date && line.invalid.length === 0
      && line.dailyHours == null && line.weekdayHours == null && line.restHours == null
      && line.statutoryHours == null && line.recognizedStatutoryHours == null
      && line.baseSalary == null && line.grossSalary == null && line.netSalary == null
      && line.customBase == null && line.personalLeaveDays == null && line.sickLeaveDays == null
      && line.missingPunchCount == null && !line.department;
    return line;
  });
}

function firstNumber(lines: PreviewLine[], pick: (line: PreviewLine) => number | null): number | null {
  for (const line of lines) {
    const value = pick(line);
    if (value != null) return value;
  }
  return null;
}

function maxNumber(lines: PreviewLine[], pick: (line: PreviewLine) => number | null): number | null {
  let found: number | null = null;
  for (const line of lines) {
    const value = pick(line);
    if (value == null) continue;
    found = found == null ? value : Math.max(found, value);
  }
  return found;
}

function majorityPeriod(dates: string[]): string {
  const counts = new Map<string, number>();
  for (const date of dates) {
    if (date.length >= 7) {
      const period = date.slice(0, 7);
      counts.set(period, (counts.get(period) ?? 0) + 1);
    }
  }
  let best = "";
  let count = 0;
  for (const [period, times] of counts) {
    if (times > count) {
      best = period;
      count = times;
    }
  }
  return best;
}

export function buildEmployees(lines: PreviewLine[]): BuiltImport {
  const notes: string[] = [];
  const blankCount = lines.filter((line) => line.blank).length;
  if (blankCount > 0) notes.push(`已忽略空行 ${blankCount} 行。`);
  for (const line of lines) {
    if (line.invalid.length === 0) continue;
    const labels = line.invalid.map((key) => IMPORT_FIELDS.find((field) => field.key === key)?.label ?? key);
    notes.push(`第 ${line.sourceRow} 行「${labels.join("、")}」不是数字或日期，该格按空值，其余原样保留。`);
  }
  const usable = lines.filter((line) => !line.blank);
  const groups = new Map<string, PreviewLine[]>();
  const order: string[] = [];
  for (const line of usable) {
    const key = line.id ? `id:${line.id}` : `name:${line.name || `行${line.sourceRow}`}`;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)?.push(line);
  }
  const hasDaily = usable.some((line) => line.date !== "");
  if (hasDaily) notes.push("检测到日期列，加班小时按“当日加班小时”归类；月汇总里的三类小时列不重复累加。");
  const usedIds = new Set<string>();
  const employees: Employee[] = [];
  for (const key of order) {
    const group = groups.get(key) ?? [];
    const first = group[0];
    if (!first) continue;
    const name = group.find((line) => line.name)?.name || `未命名第${first.sourceRow}行`;
    const baseId = group.find((line) => line.id)?.id || `导入${first.sourceRow}`;
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    const dailyMap = new Map<string, number>();
    for (const line of group) {
      if (!line.date || line.dailyHours == null) continue;
      dailyMap.set(line.date, (dailyMap.get(line.date) ?? 0) + line.dailyHours);
    }
    const daily = [...dailyMap.entries()].map(([date, hours]) => ({ date, hours }));
    const baseSalary = firstNumber(group, (line) => line.baseSalary) ?? 0;
    const grossSalary = firstNumber(group, (line) => line.grossSalary) ?? 0;
    const netSalary = firstNumber(group, (line) => line.netSalary) ?? 0;
    const customBase = firstNumber(group, (line) => line.customBase);
    const noteConflict = (label: string, pick: (line: PreviewLine) => number | null, chosen: number | null) => {
      const values = group.map(pick).filter((value): value is number => value != null);
      if (chosen == null || values.every((value) => Math.abs(value - chosen) < 0.001)) return;
      notes.push(`${name} 的${label}出现了多个不同数值，已采用最先出现的 ${chosen}。`);
    };
    noteConflict("基本工资", (line) => line.baseSalary, baseSalary);
    const recognized = maxNumber(group, (line) => line.recognizedStatutoryHours);
    employees.push({
      id,
      name,
      department: group.find((line) => line.department)?.department || "未分部门",
      period: majorityPeriod(daily.map((line) => line.date)),
      baseSalary,
      grossSalary,
      netSalary,
      customBase,
      recognizedStatutoryHours: recognized,
      personalLeaveDays: maxNumber(group, (line) => line.personalLeaveDays) ?? 0,
      sickLeaveDays: maxNumber(group, (line) => line.sickLeaveDays) ?? 0,
      missingPunchCount: maxNumber(group, (line) => line.missingPunchCount) ?? 0,
      daily,
      weekdayHours: hasDaily ? 0 : group.reduce((total, line) => total + (line.weekdayHours ?? 0), 0),
      restHours: hasDaily ? 0 : group.reduce((total, line) => total + (line.restHours ?? 0), 0),
      statutoryHours: hasDaily ? 0 : group.reduce((total, line) => total + (line.statutoryHours ?? 0), 0),
    });
  }
  if (employees.length === 0) notes.push("没有可导入的人员。");
  return { employees, notes };
}

export function pickSheetName(names: string[]): string {
  for (const name of ["考勤月汇总", "按日明细"]) {
    if (names.includes(name)) return name;
  }
  return names.find((name) => name !== "填写说明") ?? names[0] ?? "";
}

export function readSheets(buffer: ArrayBuffer): SheetMatrix[] {
  const book = XLSX.read(buffer, { type: "array", cellDates: true });
  return book.SheetNames.map((name) => {
    const sheet = book.Sheets[name];
    const matrix = sheet
      ? XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" }) as unknown[][]
      : [];
    return { name, matrix };
  });
}

function applyWidths(sheet: XLSX.WorkSheet, widths: number[]) {
  sheet["!cols"] = widths.map((width) => ({ wch: width }));
}

function bookFrom(name: string, rows: (string | number | null)[][], widths: number[]): XLSX.WorkBook {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  applyWidths(sheet, widths);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, name);
  return book;
}

export function buildTemplateWorkbook(): XLSX.WorkBook {
  const monthly = XLSX.utils.aoa_to_sheet([Array.from(TEMPLATE_HEADERS)]);
  applyWidths(monthly, TEMPLATE_HEADERS.map(() => 18));
  const daily = XLSX.utils.aoa_to_sheet([Array.from(DAILY_HEADERS)]);
  applyWidths(daily, DAILY_HEADERS.map(() => 18));
  const help = XLSX.utils.aoa_to_sheet([
    ["标准考勤模板说明"],
    ["月汇总每个员工一行。小时、天数和金额按原值填写，不要自己先截断。"],
    ["若有日期和当日加班小时，请填在「按日明细」。工具会按已生效的三薪日、公休日和调休上班日自动归类。"],
    ["已认定三薪小时留空，表示工资表已按法定三薪小时全额认定；填 0 表示完全没计三薪。"],
    ["病假天数按月填写一次。按日明细里如果每行都重复同一个天数，工具取最大的一次，不会按行相加。"],
    ["法定节假日加班按 300% 计发，不能用调休抵扣。休息日加班可以比较发 200% 和安排等时调休。"],
  ]);
  applyWidths(help, [88]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, monthly, "考勤月汇总");
  XLSX.utils.book_append_sheet(book, daily, "按日明细");
  XLSX.utils.book_append_sheet(book, help, "填写说明");
  return book;
}

export function buildDetailWorkbook(rows: PayRow[], rules: Rules, payMode: PayMode): XLSX.WorkBook {
  const header = [
    "工号", "脱敏姓名", "部门", "加班基数口径", "加班基数", "小时工资",
    "工作日加班小时", "休息日加班小时", "法定三薪加班小时", "已认定三薪小时",
    "工作日加班费150%", "休息日加班费200%", "法定三薪加班费300%", "计入现金的休息日加班费",
    "应付加班费", "事假天数", "事假扣款", "病假天数", "病假扣款", "缺勤扣款", "净增减额",
    "发放方式", "异常标签", "病假是否触及最低工资保底",
  ];
  const body = rows.map((row) => {
    const cash200 = payMode === "comp" ? 0 : row.pay200;
    return [
      row.employee.id,
      row.name,
      row.department,
      BASE_LABEL[rules.baseMode],
      roundMoney(row.base),
      Math.round(row.hourly * 10000) / 10000,
      row.workHours,
      row.restHours,
      row.statutoryHours,
      row.recognizedStatutoryHours,
      row.pay150,
      row.pay200,
      row.pay300,
      cash200,
      row.payable,
      row.employee.personalLeaveDays,
      row.personalDeduct,
      row.employee.sickLeaveDays,
      row.sickDeduct,
      row.absenceDeduct,
      row.net,
      PAY_LABEL[payMode],
      row.tags.map((tag) => tagLabel(tag, rules.overtimeWarnHours)).join("、"),
      row.sickFloorApplied ? "是" : "否",
    ];
  });
  return bookFrom("加班扣款明细", [header, ...body], header.map(() => 18));
}

export function buildAnomalyWorkbook(rows: PayRow[], rules: Rules): XLSX.WorkBook {
  const header = [
    "工号", "脱敏姓名", "部门", "异常标签", "待确认说明",
    "法定三薪加班小时", "已认定三薪小时", "漏算三薪小时", "月加班小时", "预警上限",
    "缺卡次数", "病假天数", "事假天数", "应付加班费", "缺勤扣款", "净增减额",
  ];
  const flagged = rows.filter((row) => row.tags.length > 0);
  const body = flagged.length > 0
    ? flagged.map((row) => [
      row.employee.id,
      row.name,
      row.department,
      row.tags.map((tag) => tagLabel(tag, rules.overtimeWarnHours)).join("、"),
      explainRow(row, rules.overtimeWarnHours),
      row.statutoryHours,
      row.recognizedStatutoryHours,
      row.missedStatutoryHours,
      row.totalOtHours,
      formatLimit(rules.overtimeWarnHours),
      row.employee.missingPunchCount,
      row.employee.sickLeaveDays,
      row.employee.personalLeaveDays,
      row.payable,
      row.absenceDeduct,
      row.net,
    ])
    : [["", "", "", "", "本次核对没有需要确认的异常员工", "", "", "", "", "", "", "", "", "", "", ""]];
  return bookFrom("异常待确认", [header, ...body], header.map(() => 18));
}

export function downloadWorkbook(book: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(book, filename);
}
