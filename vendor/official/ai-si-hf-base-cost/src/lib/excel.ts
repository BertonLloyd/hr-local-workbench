import * as XLSX from "xlsx";
import { activeCity } from "./cities.ts";
import { explainKind, kindLabel } from "./calc.ts";
import { centsToYuan, formatSignedYuan } from "./format.ts";
import type { Calculation, Employee, Rules } from "../types.ts";

export const TEMPLATE_FILENAME = "标准工资导入模板.xlsx";
export const DEPARTMENT_FILENAME = "部门增本与补缴汇总表.xlsx";
export const PERSONAL_FILENAME = "个人调基扣款变动告知明细.xlsx";
export const RULES_FILENAME = "城市基数与比例配置.json";

export type ColumnField = "name" | "department" | "oldSiBase" | "oldHfBase" | "avgWage";

export type ColumnMapping = Record<ColumnField, number | null>;

export type ParsedRow = {
  rowNumber: number;
  name: string;
  department: string;
  oldSiBase: number | null;
  oldHfBase: number | null;
  avgWage: number | null;
  issues: string[];
};

export type PayrollTable = {
  sheetName: string;
  headerRowNumber: number;
  headers: string[];
  mapping: ColumnMapping;
  rows: ParsedRow[];
  blankRows: number;
};

const ALIASES: Record<ColumnField, string[]> = {
  name: ["姓名", "员工姓名", "职工姓名", "名字", "脱敏姓名"],
  department: ["部门", "所属部门", "科室"],
  oldSiBase: ["原缴费基数", "原基数", "原社保基数", "原社保缴费基数"],
  oldHfBase: ["原公积金基数", "原公积金缴费基数"],
  avgWage: ["上年度月均工资", "上年月均工资", "月均工资", "平均工资"],
};

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  return String(value).trim();
}

function parseAmount(text: string): number | null {
  const cleaned = text.replace(/,/g, "").replace(/，/g, "").replace(/¥/g, "").replace(/￥/g, "").trim();
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return value;
}

export function emptyMapping(): ColumnMapping {
  return { name: null, department: null, oldSiBase: null, oldHfBase: null, avgWage: null };
}

export function guessMapping(headers: string[]): ColumnMapping {
  const mapping = emptyMapping();
  const used = new Set<number>();
  (Object.keys(ALIASES) as ColumnField[]).forEach((field) => {
    const aliases = ALIASES[field];
    let found = headers.findIndex((header, index) => !used.has(index) && aliases.some((alias) => header === alias));
    if (found < 0) {
      found = headers.findIndex((header, index) => !used.has(index) && aliases.some((alias) => header.includes(alias)));
    }
    if (found >= 0) {
      mapping[field] = found;
      used.add(found);
    }
  });
  return mapping;
}

function findHeaderIndex(matrix: string[][]): number {
  const limit = Math.min(matrix.length, 8);
  for (let index = 0; index < limit; index += 1) {
    const joined = matrix[index]?.join(" ") ?? "";
    if (joined.includes("姓名") && (joined.includes("工资") || joined.includes("基数"))) return index;
  }
  return 0;
}

export function matrixFromWorkbook(data: ArrayBuffer | Uint8Array): { sheetName: string; matrix: string[][] } {
  const book = XLSX.read(data, { type: "array" });
  const sheetName = book.SheetNames[0] ?? "工资表";
  const sheet = book.Sheets[sheetName];
  if (!sheet) return { sheetName, matrix: [] };
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" }) as unknown[][];
  return {
    sheetName,
    matrix: raw.map((row) => (Array.isArray(row) ? row.map(cellText) : [])),
  };
}

export function applyMapping(matrix: string[][], headerIndex: number, mapping: ColumnMapping): Omit<PayrollTable, "sheetName" | "mapping"> & { mapping: ColumnMapping } {
  const headers = matrix[headerIndex] ?? [];
  const rows: ParsedRow[] = [];
  let blankRows = 0;
  for (let index = headerIndex + 1; index < matrix.length; index += 1) {
    const source = matrix[index] ?? [];
    if (source.every((cell) => cell.trim() === "")) {
      blankRows += 1;
      continue;
    }
    const read = (field: ColumnField) => {
      const column = mapping[field];
      if (column == null) return "";
      return source[column] ?? "";
    };
    const name = read("name").trim();
    const department = read("department").trim();
    const oldText = read("oldSiBase").trim();
    const hfText = read("oldHfBase").trim();
    const wageText = read("avgWage").trim();
    const oldSiBase = oldText ? parseAmount(oldText) : null;
    const oldHfBase = hfText ? parseAmount(hfText) : null;
    const avgWage = wageText ? parseAmount(wageText) : null;
    const issues: string[] = [];
    if (mapping.name == null) issues.push("未对应姓名列");
    else if (!name) issues.push("缺少姓名");
    if (mapping.department == null) issues.push("未对应部门列");
    else if (!department) issues.push("缺少部门");
    if (mapping.oldSiBase == null) issues.push("未对应原缴费基数列");
    else if (oldSiBase == null) issues.push("原缴费基数不是有效数字");
    else if (oldSiBase < 0) issues.push("原缴费基数不能为负数");
    if (mapping.avgWage == null) issues.push("未对应上年度月均工资列");
    else if (avgWage == null) issues.push("上年度月均工资不是有效数字");
    else if (avgWage < 0) issues.push("上年度月均工资不能为负数");
    if (hfText && oldHfBase == null) issues.push("原公积金基数不是有效数字");
    if (oldHfBase != null && oldHfBase < 0) issues.push("原公积金基数不能为负数");
    rows.push({
      rowNumber: index + 1,
      name,
      department,
      oldSiBase,
      oldHfBase,
      avgWage,
      issues,
    });
  }
  return { headerRowNumber: headerIndex + 1, headers, mapping, rows, blankRows };
}

export function preparePayroll(data: ArrayBuffer | Uint8Array): {
  sheetName: string;
  matrix: string[][];
  headerIndex: number;
  mapping: ColumnMapping;
} {
  const { sheetName, matrix } = matrixFromWorkbook(data);
  const headerIndex = findHeaderIndex(matrix);
  return { sheetName, matrix, headerIndex, mapping: guessMapping(matrix[headerIndex] ?? []) };
}

export function readPayroll(data: ArrayBuffer | Uint8Array): PayrollTable {
  const prepared = preparePayroll(data);
  return { sheetName: prepared.sheetName, ...applyMapping(prepared.matrix, prepared.headerIndex, prepared.mapping) };
}

export function employeesFromRows(rows: ParsedRow[]): { employees: Employee[]; skipped: ParsedRow[] } {
  const employees: Employee[] = [];
  const skipped: ParsedRow[] = [];
  rows.forEach((row) => {
    if (row.issues.length || row.oldSiBase == null || row.avgWage == null) {
      skipped.push(row);
      return;
    }
    employees.push({
      id: `imp-${row.rowNumber}`,
      name: row.name,
      department: row.department,
      oldSiBase: row.oldSiBase,
      oldHfBase: row.oldHfBase ?? row.oldSiBase,
      avgWage: row.avgWage,
    });
  });
  return { employees, skipped };
}

function setWidths(sheet: XLSX.WorkSheet, widths: number[]) {
  sheet["!cols"] = widths.map((wch) => ({ wch }));
}

function bookWith(sheets: Array<{ name: string; rows: (string | number)[][]; widths: number[] }>): XLSX.WorkBook {
  const book = XLSX.utils.book_new();
  sheets.forEach((item) => {
    const sheet = XLSX.utils.aoa_to_sheet(item.rows);
    setWidths(sheet, item.widths);
    XLSX.utils.book_append_sheet(book, sheet, item.name);
  });
  return book;
}

function yuan(cents: number): number {
  return centsToYuan(cents);
}

export function buildTemplateWorkbook(): XLSX.WorkBook {
  return bookWith([
    {
      name: "工资表",
      widths: [14, 14, 18, 22, 20],
      rows: [
        ["姓名", "部门", "原缴费基数", "原公积金缴费基数", "上年度月均工资"],
        ["示例-可删除", "研发部", 12000, 12000, 15000],
      ],
    },
    {
      name: "填写说明",
      widths: [88],
      rows: [
        ["1. 在「工资表」填写姓名、部门、原缴费基数、原公积金缴费基数、上年度月均工资。示例行请删除。"],
        ["2. 原公积金缴费基数可以留空。留空时，公积金按原缴费基数计算。"],
        ["3. 金额填数字即可。合法小数会原样进入测算，导入时不会改成上下限，也不会只保留前若干行。"],
        ["4. 导入后会打开「智能列映射」。请核对每一列，并在预览中看完全部数据行再确认。"],
      ],
    },
  ]);
}

export function buildDepartmentWorkbook(result: Calculation, rules: Rules): XLSX.WorkBook {
  const city = activeCity(rules);
  const deptRows: (string | number)[][] = [
    ["部门", "人数", "调基前企业月成本", "调基后企业月成本", "公司月增本", "全年企业增本", "企业补缴额", "个人补扣额"],
  ];
  for (const item of result.departments) {
    deptRows.push([
      item.department,
      item.headcount,
      yuan(item.oldErCents),
      yuan(item.newErCents),
      yuan(item.erDeltaCents),
      yuan(item.annualErCents),
      yuan(item.retroErCents),
      yuan(item.retroEeCents),
    ]);
  }
  deptRows.push([
    "合计",
    result.summary.total,
    yuan(result.rows.reduce((sum, row) => sum + row.oldErCents, 0)),
    yuan(result.rows.reduce((sum, row) => sum + row.newErCents, 0)),
    yuan(result.summary.erDeltaCents),
    yuan(result.summary.annualErDeltaCents),
    yuan(result.summary.retroErCents),
    yuan(result.summary.retroEeCents),
  ]);
  const lineRows: (string | number)[][] = [
    ["险种", "企业调基前", "企业调基后", "企业月增本", "个人调基前", "个人调基后", "个人月增扣"],
  ];
  for (const item of result.lines) {
    lineRows.push([
      item.label,
      yuan(item.oldErCents),
      yuan(item.newErCents),
      yuan(item.erDeltaCents),
      yuan(item.oldEeCents),
      yuan(item.newEeCents),
      yuan(item.eeDeltaCents),
    ]);
  }
  const peopleRows: (string | number)[][] = [
    ["姓名", "部门", "原基数", "原公积金基数", "上年度月均工资", "核定新社保基数", "核定新公积金基数"],
  ];
  for (const row of result.rows) {
    peopleRows.push([
      row.employee.name,
      row.employee.department,
      row.employee.oldSiBase,
      row.employee.oldHfBase,
      row.employee.avgWage,
      row.newSiBase,
      row.newHfBase,
    ]);
  }
  return bookWith([
    { name: "部门汇总", rows: deptRows, widths: [14, 10, 20, 20, 16, 16, 16, 16] },
    { name: "人员基数", rows: peopleRows, widths: [12, 12, 14, 16, 18, 18, 20] },
    { name: "险种拆解", rows: lineRows, widths: [24, 16, 16, 16, 16, 16, 16] },
    {
      name: "口径说明",
      widths: [96],
      rows: [
        [`当前城市：${city.name}。追溯补缴月数：${rules.retroMonths} 个月。`],
        ["公司月增本 = 新基数下企业养老、医疗（含大病/生育）、失业、工伤、住房公积金合计 − 原基数下的合计。"],
        ["全年企业增本 = 公司月增本 × 12，不含一次性追溯补缴。"],
        ["企业补缴额 = 公司月增本 × 追溯月数。个人补扣额 = 个人每月多扣 × 追溯月数。基数下降时为负数，表示应退或少扣。"],
        ["月均工资高于上限按新上限，低于下限按新下限，介于上下限之间按上年度月均工资。社保与公积金分别对照各自上下限。"],
        ["仅供演示，请按本地最新文件改上下限和比例。正式申报以参保地核定为准。"],
      ],
    },
  ]);
}

export function personalNotice(row: Calculation["rows"][number], retroMonths: number): string {
  const takeHome = `个人月实发变动 ${formatSignedYuan(row.netPayDeltaCents)}，负数表示到手减少。`;
  const retro =
    retroMonths > 0
      ? `按追溯 ${retroMonths} 个月，个人补扣 ${formatSignedYuan(row.retroEeCents)}。`
      : "当前追溯 0 个月，没有个人补扣。";
  return `${explainKind(row.chartKind)}社保按「${kindLabel(row.siKind)}」核定，公积金按「${kindLabel(row.hfKind)}」核定。${takeHome}${retro}`;
}

export function buildPersonalWorkbook(result: Calculation, rules: Rules): XLSX.WorkBook {
  const rows: (string | number)[][] = [
    ["姓名", "部门", "原基数", "原公积金基数", "上年度月均工资", "核定新社保基数", "核定新公积金基数", "调基类型", "公司月增本", "个人月实发变动", "追溯补扣额", "告知说明"],
  ];
  for (const row of result.rows) {
    rows.push([
      row.employee.name,
      row.employee.department,
      row.employee.oldSiBase,
      row.employee.oldHfBase,
      row.employee.avgWage,
      row.newSiBase,
      row.newHfBase,
      kindLabel(row.chartKind),
      yuan(row.erDeltaCents),
      yuan(row.netPayDeltaCents),
      yuan(row.retroEeCents),
      personalNotice(row, rules.retroMonths),
    ]);
  }
  return bookWith([
    { name: "告知明细", rows, widths: [12, 12, 14, 16, 18, 18, 20, 12, 14, 18, 14, 64] },
    {
      name: "阅读说明",
      widths: [96],
      rows: [
        ["这张表用于和员工说明本次基数调整后，个人每月到手会怎样变化，以及追溯期间要补扣或退回多少。"],
        ["个人月实发变动为负，表示个人代扣增加、到手减少。例如 -315.00 表示每月到手少 315.00 元。"],
        ["追溯补扣额 = 个人每月多扣 × 追溯月数。当前追溯月数见测算页。0 个月时这一列为 0。"],
        ["触顶封顶：月均工资高于上限，按新上限缴。托底上调：月均工资低于下限，按新下限缴。据实上调或据实下调：工资在上下限之间，按月均工资缴。"],
        ["仅供演示，请按本地最新文件改上下限和比例。发给员工前，请再与参保地核定结果核对。"],
      ],
    },
  ]);
}

export function downloadWorkbook(book: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(book, filename);
}

export function workbookSheet(book: XLSX.WorkBook, name: string): (string | number)[][] {
  const sheet = book.Sheets[name];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" }) as (string | number)[][];
}
