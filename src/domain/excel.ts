import * as XLSX from "xlsx";
import { checksumOf } from "./migrate";
import { ROSTER_COLUMNS } from "./rosterImport";
import { SCHEMA_VERSION, WorkspaceRejected, type MasterData, type MigrationPack } from "./types";

export function workbookFromPack(pack: MigrationPack): XLSX.WorkBook {
  const book = XLSX.utils.book_new();
  const note = [
    ["说明", "这是人事本地工作台的整包迁移文件。"],
    ["导入依据", "只认「完整快照」表里的内容和「校验」表里的校验和。"],
    ["明细表", "员工、工资等表方便审阅。改这些表不会被导入；改完整快照会因校验和失败被拒绝。"],
    ["数据包版本", pack.schema_version],
  ];
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(note), "说明");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([
    { 数据包版本: pack.schema_version, 校验和: pack.checksum, 导出时间: pack.exported_at },
  ]), "校验");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([
    { 完整快照: JSON.stringify({ schema_version: pack.schema_version, layers: pack.layers }) },
  ]), "完整快照");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.employees.map((employee) => ({
    工号: employee.emp_id,
    姓名: employee.name,
    状态: ({ pending_onboard: "待入职", probation: "试用期", active: "在职", resigned: "离职" } as Record<string, string>)[employee.status] ?? employee.status,
    用工主体编码: employee.legal_entity_id,
    部门编码: employee.dept_id,
    月薪: employee.monthly_salary == null ? "未填" : employee.monthly_salary,
    参保城市编码: employee.social_city_code,
  }))), "员工");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.departments), "部门");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.positions), "岗位");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.salary_history.map((row) => ({
    ...row,
    monthly_salary: row.monthly_salary == null ? "未填" : row.monthly_salary,
  }))), "薪资履历");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.monthly_attendance), "月度考勤");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.monthly_payroll), "月度工资");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.monthly_business), "月度业务");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.pending_payouts), "待发项");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.candidates), "候选人");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.domain_events.map((event) => ({
    ...event,
    payload: JSON.stringify(event.payload),
  }))), "领域事件");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.rules_global.city_configs), "城市费率示例");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.rules_global.holiday_calendar), "节假日");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.rules_global.tax_brackets.comprehensive_annual), "个税税率");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(pack.layers.rules_global.tax_brackets.bonus_blind_zones), "奖金盲区");
  return book;
}

export function packFromWorkbook(book: XLSX.WorkBook): unknown {
  const check = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets["校验"] ?? {}, { defval: null })[0];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets["完整快照"] ?? {}, { defval: null })[0];
  if (!check || !raw || typeof raw["完整快照"] !== "string") {
    throw new WorkspaceRejected("这不是完整迁移包。花名册模板请走花名册导入。");
  }
  let parsed: { schema_version?: string; layers?: MasterData };
  try {
    parsed = JSON.parse(String(raw["完整快照"])) as { schema_version?: string; layers?: MasterData };
  } catch {
    throw new WorkspaceRejected("完整快照无法读取，已拒绝导入。");
  }
  return {
    schema_version: parsed.schema_version,
    product: "hr-local-workbench",
    exported_at: check["导出时间"],
    checksum: check["校验和"],
    layers: parsed.layers,
  };
}

export function migrationWorkbookBuffer(pack: MigrationPack): ArrayBuffer {
  const expected = checksumOf(pack.schema_version, pack.layers);
  if (expected !== pack.checksum || pack.schema_version !== SCHEMA_VERSION) {
    throw new WorkspaceRejected("导出前校验和没有对上，已中止。");
  }
  const book = workbookFromPack(pack);
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return bytes;
}

export function readMigrationWorkbook(data: ArrayBuffer): unknown {
  const book = XLSX.read(data, { type: "array" });
  return packFromWorkbook(book);
}

export function rosterTemplateBuffer(): ArrayBuffer {
  const headers = ROSTER_COLUMNS.map((column) => column.headers[0]);
  const sample = [
    "E00020",
    "",
    "示例姓名",
    "在职",
    "LE-CW",
    "澄湾咨询服务有限公司",
    "D01",
    "POS-CON",
    "P5",
    "E00002",
    "EX-CW",
    "2026-01-06",
    "",
    "",
    10000,
    "2026-01-06",
    "是",
    "固定期限",
    1,
    "2028-01-05",
    "2026-01-06",
    "",
    "",
  ];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ["花名册导入模板"],
    ["待入职可以不填工号，确认后只占编制。"],
    ["修改月薪、部门、职级、参保城市或汇报对象时，必须填写薪资生效日期。"],
    ["状态可填：待入职、试用期、在职、离职。"],
    ["样例行请删除后再导入。"],
  ]), "说明");
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([headers, sample]), "花名册");
  return XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

export function readRosterSheet(data: ArrayBuffer): Record<string, unknown>[] {
  const book = XLSX.read(data, { type: "array" });
  const sheet = book.Sheets["花名册"] ?? book.Sheets[book.SheetNames[0]];
  if (!sheet) throw new WorkspaceRejected("工作簿里没有可导入的表格。");
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });
}

export function downloadBuffer(filename: string, data: ArrayBuffer, mime: string) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, value: unknown) {
  const data = new TextEncoder().encode(JSON.stringify(value, null, 2));
  downloadBuffer(filename, data.buffer as ArrayBuffer, "application/json");
}
