import * as XLSX from "xlsx";
import { overlapsMonth } from "./calendar";
import {
  parseAmount,
  parseDays,
  parseHeadcount,
  parseIsoDate,
  parseLeaveType,
  parseMonth,
} from "./parse";
import type { Employee, Ledger, LeaveType, PersonMonth } from "./types";

export interface FieldDef {
  key: string;
  label: string;
  kind: "text" | "date" | "amount" | "days" | "month" | "leave" | "headcount";
  required?: boolean;
}

export const FIELD_DEFS: FieldDef[] = [
  { key: "id", label: "工号", kind: "text" },
  { key: "name", label: "姓名", kind: "text", required: true },
  { key: "department", label: "部门", kind: "text", required: true },
  { key: "role", label: "岗位", kind: "text" },
  { key: "hireDate", label: "入职日期", kind: "date", required: true },
  { key: "leaveDate", label: "离职日期", kind: "date" },
  { key: "leaveType", label: "离职类型", kind: "leave" },
  { key: "month", label: "月份", kind: "month" },
  { key: "headcount", label: "人数", kind: "headcount" },
  { key: "base", label: "基本工资", kind: "amount" },
  { key: "social", label: "企业五险一金", kind: "amount" },
  { key: "bonus", label: "奖金", kind: "amount" },
  { key: "welfare", label: "福利", kind: "amount" },
  { key: "recruit", label: "招聘费", kind: "amount" },
  { key: "training", label: "培训费", kind: "amount" },
  { key: "outsource", label: "外包/劳务费", kind: "amount" },
  { key: "output", label: "产值", kind: "amount" },
  { key: "cycleDays", label: "招聘周期天数", kind: "days" },
  { key: "leaveReason", label: "离职主因", kind: "text" },
  { key: "core", label: "核心骨干", kind: "text" },
  { key: "coreRole", label: "核心岗位", kind: "text" },
  { key: "quota", label: "编制人数", kind: "headcount" },
  { key: "demand", label: "招聘需求", kind: "headcount" },
];

const FIELD_BY_KEY = new Map(FIELD_DEFS.map((field) => [field.key, field]));

const SYNONYMS: { field: string; names: string[] }[] = [
  { field: "id", names: ["工号", "员工编号", "员工工号", "人员编号"] },
  { field: "name", names: ["姓名", "员工姓名", "名字", "人员姓名"] },
  { field: "department", names: ["部门", "所属部门", "科室"] },
  { field: "role", names: ["岗位", "职位", "职务"] },
  { field: "hireDate", names: ["入职日期", "入职时间", "入职日"] },
  { field: "leaveDate", names: ["离职日期", "离职时间", "离职日"] },
  { field: "leaveType", names: ["离职类型", "离职性质"] },
  { field: "month", names: ["月份", "会计月"] },
  { field: "headcount", names: ["人数", "在职人数"] },
  { field: "quota", names: ["编制人数", "编制"] },
  { field: "demand", names: ["招聘需求", "需求人数"] },
  { field: "leaveReason", names: ["离职主因", "离职原因"] },
  { field: "core", names: ["核心骨干", "是否核心骨干"] },
  { field: "coreRole", names: ["核心岗位", "是否核心岗位"] },
  { field: "base", names: ["基本工资", "基本薪资", "底薪", "工资"] },
  { field: "social", names: ["企业五险一金", "社保公积金", "社保", "公积金", "五险一金"] },
  { field: "bonus", names: ["奖金", "绩效奖金", "提成"] },
  { field: "welfare", names: ["福利", "福利费"] },
  { field: "recruit", names: ["招聘费", "招聘费用"] },
  { field: "training", names: ["培训费", "培训费用"] },
  { field: "outsource", names: ["外包/劳务费", "外包劳务费", "外包费", "外包费用", "劳务费"] },
  { field: "output", names: ["产值", "产出", "业绩", "个人产值"] },
  { field: "cycleDays", names: ["招聘周期天数", "招聘周期", "到岗周期", "到岗天数"] },
];

const FLAT_SYNONYMS = SYNONYMS.flatMap((item) =>
  item.names.map((name) => ({ field: item.field, name: normalizeHeader(name) })),
).sort((a, b) => b.name.length - a.name.length);

export interface MappedCell {
  raw: string;
  value: string | number | null;
  error: string | null;
  hint: string | null;
}

export interface MappedRow {
  sourceIndex: number;
  included: boolean;
  cells: Record<string, MappedCell>;
}

export interface ColumnMap {
  index: number;
  header: string;
  field: string;
}

export interface MappedSheet {
  rows: MappedRow[];
  trailingBlank: number;
}

export function rawToText(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return "";
    if (Number.isInteger(raw)) return String(raw);
    return raw.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 8 });
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const month = String(raw.getMonth() + 1).padStart(2, "0");
    const day = String(raw.getDate()).padStart(2, "0");
    return `${raw.getFullYear()}-${month}-${day}`;
  }
  return String(raw);
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .replace(/\s+/g, "")
    .replace(/[（(][^）)]*[）)]/g, "")
    .replace(/人数/g, "人数")
    .replace(/元|天数|％|%/g, "")
    .toLowerCase();
}

export function autoMap(headers: unknown[]): ColumnMap[] {
  const used = new Set<string>();
  return headers.map((header, index) => {
    const text = rawToText(header).trim();
    const normalized = normalizeHeader(text);
    let field = "";
    for (const item of FLAT_SYNONYMS) {
      if (used.has(item.field)) continue;
      if (normalized === item.name) {
        field = item.field;
        used.add(field);
        break;
      }
    }
    return { index, header: text, field };
  });
}

export function interpretCell(field: string, raw: unknown): MappedCell {
  const text = rawToText(raw).trim();
  const definition = FIELD_BY_KEY.get(field);
  if (!definition) return { raw: text, value: null, error: "未识别的列", hint: null };
  if (text === "") {
    if (definition.required) return { raw: "", value: null, error: "不能为空", hint: null };
    if (definition.kind === "amount") return { raw: "", value: null, error: null, hint: "空着按 0 计入" };
    if (definition.kind === "days") return { raw: "", value: null, error: null, hint: "空着不计入平均周期" };
    return { raw: "", value: null, error: null, hint: null };
  }
  const source = typeof raw === "number" ? raw : text;
  if (definition.kind === "amount") return fromParse(text, parseAmount(source), null);
  if (definition.kind === "headcount") {
    const parsed = fromParse(text, parseHeadcount(source), "此人数只作核对，不会改写金额，也不会把本行拆开或压成 1");
    return parsed;
  }
  if (definition.kind === "days") return fromParse(text, parseDays(source), null);
  if (definition.kind === "month") return fromParse(text, parseMonth(source), null);
  if (definition.kind === "date") return fromParse(text, parseIsoDate(source), null);
  if (definition.kind === "leave") return fromParse(text, parseLeaveType(source), null);
  return { raw: text, value: text, error: null, hint: null };
}

function fromParse(
  raw: string,
  parsed: { ok: true; value: string | number | null } | { ok: false; error: string },
  hint: string | null,
): MappedCell {
  if (!parsed.ok) return { raw, value: null, error: parsed.error, hint: null };
  return { raw, value: parsed.value, error: null, hint };
}

function lineHasText(line: unknown[]): boolean {
  return line.some((cell) => rawToText(cell).trim() !== "");
}

export function mapAllRows(matrix: unknown[][], columns: ColumnMap[]): MappedSheet {
  let last = 0;
  for (let index = 1; index < matrix.length; index += 1) {
    if (lineHasText(matrix[index] ?? [])) last = index;
  }
  const rows: MappedRow[] = [];
  for (let index = 1; index <= last; index += 1) {
    const line = matrix[index] ?? [];
    const hasText = lineHasText(line);
    const cells: Record<string, MappedCell> = {};
    if (!hasText) {
      cells._blank = { raw: "", value: null, error: "空行会留在预览里，不会导入", hint: null };
    } else {
      for (const column of columns) {
        if (!column.field) continue;
        cells[column.field] = interpretCell(column.field, line[column.index]);
      }
    }
    rows.push({ sourceIndex: index + 1, included: hasText, cells });
  }
  return { rows, trailingBlank: Math.max(0, matrix.length - 1 - last) };
}

export function replaceImportCell(
  rows: MappedRow[],
  sourceIndex: number,
  field: string,
  text: string,
): MappedRow[] {
  const next = rows.map((row) => {
    if (row.sourceIndex !== sourceIndex) return row;
    return {
      ...row,
      cells: { ...row.cells, [field]: interpretCell(field, text) },
    };
  });
  return next.length === rows.length ? next : rows;
}

export function rowErrors(row: MappedRow): string[] {
  return Object.entries(row.cells)
    .filter(([, cell]) => cell.error)
    .map(([key, cell]) => `${fieldLabel(key)}：${cell.error}`);
}

function fieldLabel(key: string): string {
  if (key === "_blank") return "空行";
  return FIELD_BY_KEY.get(key)?.label ?? key;
}

interface DraftRow {
  sourceIndex: number;
  id: string;
  name: string;
  department: string;
  role: string;
  hireDate: string;
  leaveDate: string | null;
  leaveType: LeaveType | null;
  month: number | null;
  monthRaw: string;
  base: number;
  social: number;
  bonus: number;
  welfare: number;
  recruit: number;
  training: number;
  outsource: number;
  output: number;
  cycleDays: number | null;
  leaveReason: string | null;
  core: boolean;
  coreRole: boolean;
  quota: number | null;
  demand: number | null;
}

export function buildImportedLedger(
  rows: MappedRow[],
  year: number,
): { ok: true; ledger: Ledger; ignored: number } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const drafts: DraftRow[] = [];
  let ignored = 0;
  for (const row of rows) {
    if (!row.included || row.cells._blank) {
      ignored += 1;
      continue;
    }
    const problems = rowErrors(row);
    if (problems.length > 0) {
      errors.push(`第 ${row.sourceIndex} 行 ${problems.join("；")}`);
      continue;
    }
    const monthRaw = row.cells.month?.raw ?? "";
    const yearInMonth = monthRaw.match(/^(\d{4})[-/.]\d{1,2}$/);
    if (yearInMonth && Number(yearInMonth[1]) !== year) {
      errors.push(`第 ${row.sourceIndex} 行月份年份与复盘年份不一致，未丢弃原值`);
    }
    const leaveDate = textOrNull(row.cells.leaveDate);
    const leaveType = (row.cells.leaveType?.value ?? null) as LeaveType | null;
    if (leaveDate && !leaveType) errors.push(`第 ${row.sourceIndex} 行有离职日期，请标明主动或被动`);
    if (!leaveDate && leaveType) errors.push(`第 ${row.sourceIndex} 行有离职类型，请填写离职日期`);
    drafts.push({
      sourceIndex: row.sourceIndex,
      id: textOrNull(row.cells.id) ?? "",
      name: String(row.cells.name?.value ?? ""),
      department: String(row.cells.department?.value ?? ""),
      role: textOrNull(row.cells.role) ?? "",
      hireDate: String(row.cells.hireDate?.value ?? ""),
      leaveDate,
      leaveType,
      month: typeof row.cells.month?.value === "number" ? row.cells.month.value : null,
      monthRaw,
      base: money(row.cells.base),
      social: money(row.cells.social),
      bonus: money(row.cells.bonus),
      welfare: money(row.cells.welfare),
      recruit: money(row.cells.recruit),
      training: money(row.cells.training),
      outsource: money(row.cells.outsource),
      output: money(row.cells.output),
      cycleDays: typeof row.cells.cycleDays?.value === "number" ? row.cells.cycleDays.value : null,
      leaveReason: textOrNull(row.cells.leaveReason),
      core: flagOn(row.cells.core),
      coreRole: flagOn(row.cells.coreRole),
      quota: typeof row.cells.quota?.value === "number" ? row.cells.quota.value : null,
      demand: typeof row.cells.demand?.value === "number" ? row.cells.demand.value : null,
    });
  }
  if (errors.length > 0) return { ok: false, errors };
  if (drafts.length === 0) return { ok: false, errors: ["没有可导入的行"] };
  const groups = new Map<string, DraftRow[]>();
  for (const draft of drafts) {
    const key = draft.id || `${draft.name}|${draft.department}|${draft.hireDate}`;
    const list = groups.get(key) ?? [];
    list.push(draft);
    groups.set(key, list);
  }
  const employees: Employee[] = [];
  let sequence = 1;
  for (const group of groups.values()) {
    const first = group[0];
    for (const item of group) {
      if (
        item.name !== first.name ||
        item.department !== first.department ||
        item.hireDate !== first.hireDate ||
        item.leaveDate !== first.leaveDate ||
        item.leaveType !== first.leaveType
      ) {
        errors.push(`第 ${item.sourceIndex} 行与第 ${first.sourceIndex} 行属于同一人，但姓名、部门或入离职不一致`);
      }
    }
    const hasMonth = group.some((item) => item.month !== null);
    const missingMonth = group.some((item) => item.month === null);
    if (hasMonth && missingMonth) {
      errors.push(`${first.name} 有的行写了月份，有的行没写，请补齐后再导入`);
      continue;
    }
    if (!hasMonth && group.length > 1) {
      errors.push(`${first.name} 没有月份却出现多行，请合并或补上月份，未自动相加`);
      continue;
    }
    const months: PersonMonth[] = [];
    if (hasMonth) {
      const seen = new Set<number>();
      for (const item of group) {
        if (item.month === null) continue;
        if (seen.has(item.month)) {
          errors.push(`${first.name} 的 ${item.month} 月出现多次，请先合并，未自动相加`);
          continue;
        }
        seen.add(item.month);
        months.push(monthFromDraft(item, item.month, first.hireDate, year, false));
      }
    } else {
      const active = employedMonths(first.hireDate, first.leaveDate, year);
      const shares = splitMoney(
        {
          base: first.base,
          social: first.social,
          bonus: first.bonus,
          welfare: first.welfare,
          recruit: first.recruit,
          training: first.training,
          outsource: first.outsource,
          output: first.output,
        },
        Math.max(active.length, 1),
      );
      if (active.length === 0) {
        months.push(monthFromParts(12, shares[0], null, false));
      } else {
        active.forEach((month, index) => {
          const hired = hiredIn(first.hireDate, year, month);
          months.push(monthFromParts(month, shares[index], hired ? first.cycleDays : null, hired));
        });
      }
    }
    employees.push({
      id: first.id || `导${String(sequence).padStart(3, "0")}`,
      name: first.name,
      department: first.department,
      role: first.role,
      hireDate: first.hireDate,
      leaveDate: first.leaveDate,
      leaveType: first.leaveType,
      leaveReason: first.leaveReason,
      core: first.core,
      coreRole: first.coreRole,
      months,
    });
    sequence += 1;
  }
  if (errors.length > 0) return { ok: false, errors };
  const staffing: Record<string, number> = {};
  const demandKey = new Map<string, number>();
  for (const draft of drafts) {
    if (draft.quota && draft.quota > (staffing[draft.department] ?? 0)) staffing[draft.department] = draft.quota;
    if (draft.demand && draft.month) {
      const key = `${draft.department}-${draft.month}`;
      demandKey.set(key, Math.max(demandKey.get(key) ?? 0, draft.demand));
    }
  }
  const recruitDemand = [...demandKey.entries()].map(([key, demand]) => {
    const splitAt = key.lastIndexOf("-");
    return {
      department: key.slice(0, splitAt),
      month: Number(key.slice(splitAt + 1)),
      demand,
    };
  });
  return { ok: true, ledger: { year, source: "import", employees, staffing, recruitDemand }, ignored };
}

function flagOn(cell: MappedCell | undefined): boolean {
  const text = String(cell?.value ?? "").trim();
  return text === "是" || text === "1" || text === "Y" || text === "true";
}

function textOrNull(cell: MappedCell | undefined): string | null {
  if (!cell || cell.value === null || cell.value === "") return null;
  return String(cell.value);
}

function money(cell: MappedCell | undefined): number {
  if (!cell || typeof cell.value !== "number") return 0;
  return cell.value;
}

function hiredIn(hireDate: string, year: number, month: number): boolean {
  return hireDate.startsWith(`${year}-`) && Number(hireDate.slice(5, 7)) === month;
}

function monthFromDraft(
  item: DraftRow,
  month: number,
  hireDate: string,
  year: number,
  annual: boolean,
): PersonMonth {
  const hired = !annual && hiredIn(hireDate, year, month);
  return {
    month,
    base: item.base,
    social: item.social,
    bonus: item.bonus,
    welfare: item.welfare,
    recruit: item.recruit,
    training: item.training,
    outsource: item.outsource,
    output: item.output,
    hired,
    cycleDays: hired ? item.cycleDays : null,
  };
}

function monthFromParts(
  month: number,
  parts: MoneyParts,
  cycleDays: number | null,
  hired: boolean,
): PersonMonth {
  return { month, ...parts, hired, cycleDays };
}

interface MoneyParts {
  base: number;
  social: number;
  bonus: number;
  welfare: number;
  recruit: number;
  training: number;
  outsource: number;
  output: number;
}

function splitMoney(total: MoneyParts, parts: number): MoneyParts[] {
  const keys = Object.keys(total) as (keyof MoneyParts)[];
  const columns = {} as Record<keyof MoneyParts, number[]>;
  for (const key of keys) {
    const cents = Math.round(total[key] * 100);
    const base = Math.floor(cents / parts);
    let remainder = cents - base * parts;
    columns[key] = Array.from({ length: parts }, () => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      return (base + extra) / 100;
    });
  }
  return Array.from({ length: parts }, (_, index) => {
    const row = {} as MoneyParts;
    for (const key of keys) row[key] = columns[key][index];
    return row;
  });
}

function employedMonths(hireDate: string, leaveDate: string | null, year: number): number[] {
  const months: number[] = [];
  for (let month = 1; month <= 12; month += 1) {
    if (overlapsMonth(hireDate, leaveDate, year, month)) months.push(month);
  }
  return months;
}

export function readWorkbook(data: ArrayBuffer): { name: string; matrix: unknown[][] }[] {
  const book = XLSX.read(data, { type: "array", cellDates: false });
  return book.SheetNames.map((name) => {
    const sheet = book.Sheets[name];
    const matrix = sheet
      ? (XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" }) as unknown[][])
      : [];
    return { name, matrix };
  });
}

export function prepareImportMatrix(sheets: { name: string; matrix: unknown[][] }[]): {
  matrix: unknown[][];
  note: string;
} {
  const roster = sheets.find((sheet) => sheet.name.includes("花名册"));
  const monthly = sheets.find((sheet) => sheet.name.includes("月度"));
  if (roster && monthly && roster.matrix.length > 1 && monthly.matrix.length > 1) {
    return {
      matrix: joinRosterAndMonthly(roster.matrix, monthly.matrix),
      note: "已合并「花名册」与「月度经营台账」。请核对列对应，预览会列出全部待导入行。",
    };
  }
  const first = sheets.find((sheet) => sheet.matrix.length > 0) ?? sheets[0];
  return { matrix: first?.matrix ?? [], note: "" };
}

function joinRosterAndMonthly(roster: unknown[][], monthly: unknown[][]): unknown[][] {
  const rosterHeader = (roster[0] ?? []).map((cell) => rawToText(cell).trim());
  const monthHeader = (monthly[0] ?? []).map((cell) => rawToText(cell).trim());
  const rosterIndex = new Map(rosterHeader.map((name, index) => [name, index]));
  const idIndex = rosterHeader.findIndex((name) => name === "工号" || name === "员工编号");
  const monthIdIndex = monthHeader.findIndex((name) => name === "工号" || name === "员工编号");
  const rosterById = new Map<string, unknown[]>();
  if (idIndex >= 0) {
    for (const line of roster.slice(1)) {
      const id = rawToText(line[idIndex]).trim();
      if (id) rosterById.set(id, line);
    }
  }
  const header = [...rosterHeader];
  for (const name of monthHeader) {
    if (name && !header.includes(name)) header.push(name);
  }
  const rows: unknown[][] = [header];
  for (const line of monthly.slice(1)) {
    if (!line.some((cell) => rawToText(cell).trim() !== "")) continue;
    const id = monthIdIndex >= 0 ? rawToText(line[monthIdIndex]).trim() : "";
    const profile = rosterById.get(id);
    const row = header.map((name) => {
      const monthAt = monthHeader.indexOf(name);
      if (monthAt >= 0 && rawToText(line[monthAt]).trim() !== "") return line[monthAt];
      const profileAt = rosterIndex.get(name);
      if (profile && profileAt !== undefined) return profile[profileAt];
      return "";
    });
    rows.push(row);
  }
  if (rows.length === 1) return roster;
  return rows;
}

export function readTable(data: ArrayBuffer): { sheetName: string; matrix: unknown[][] } {
  const book = XLSX.read(data, { type: "array", cellDates: false });
  const sheetName = book.SheetNames[0] ?? "空表";
  const sheet = book.Sheets[sheetName];
  if (!sheet) return { sheetName, matrix: [] };
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: "",
  }) as unknown[][];
  return { sheetName, matrix };
}

export function workbookFromSheets(sheets: { name: string; rows: unknown[][] }[]): ArrayBuffer {
  const book = XLSX.utils.book_new();
  for (const item of sheets) {
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(item.rows), item.name);
  }
  return XLSX.write(book, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
}

export function workbookFromRows(sheetName: string, rows: unknown[][]): ArrayBuffer {
  return workbookFromSheets([{ name: sheetName, rows }]);
}
