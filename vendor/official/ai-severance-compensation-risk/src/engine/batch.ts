import { parseISODate, formatISODate } from "./dates";
import { blankEvidence, SCENARIOS, SCENARIO_MAP } from "./scenarios";
import { matchCityByName } from "./cities";
import { findCity } from "./rules";
import type { EmployeeInput, ProtectedFlags, Rules, ScenarioId } from "./types";

export interface BatchDraft {
  id: string;
  name: string;
  cityId: string;
  hireDate: string;
  leaveDate: string;
  avgWage: number;
  lastMonthPay: number;
  monthlySalary: number;
  unusedLeaveDays: number;
  scenarioId: ScenarioId;
  contractSigned: boolean;
  notice30: boolean;
  evidenceComplete: boolean;
  protectedFlags: ProtectedFlags;
}

export interface MappedPreviewRow {
  rowNumber: number;
  raw: Record<string, string>;
  draft: BatchDraft | null;
  error: string;
}

export const BATCH_FIELDS = [
  { key: "name", label: "员工代号", required: true, aliases: ["员工代号", "姓名", "员工", "代号", "工号"] },
  { key: "city", label: "城市", required: true, aliases: ["城市", "工作城市", "履行地"] },
  { key: "hireDate", label: "入职日期", required: true, aliases: ["入职日期", "入职时间", "入职"] },
  { key: "leaveDate", label: "计划离职日期", required: true, aliases: ["计划离职日期", "离职日期", "解除日期", "离职时间"] },
  { key: "avgWage", label: "近12个月平均工资", required: true, aliases: ["近12个月平均工资", "平均工资", "月平均工资", "补偿基数"] },
  { key: "lastMonthPay", label: "上月实发工资", required: true, aliases: ["上月实发工资", "上月工资", "实发工资"] },
  { key: "monthlySalary", label: "月薪", required: true, aliases: ["月薪", "约定月薪", "基本月薪"] },
  { key: "unusedLeaveDays", label: "未休年假天数", required: false, aliases: ["未休年假天数", "未休年假", "年假天数"] },
  { key: "scenario", label: "解除或终止情形", required: true, aliases: ["解除或终止情形", "解除情形", "离职情形", "情形"] },
  { key: "contractSigned", label: "已签书面劳动合同", required: true, aliases: ["已签书面劳动合同", "书面合同", "是否签合同"] },
  { key: "notice30", label: "已提前30日书面通知", required: false, aliases: ["已提前30日书面通知", "提前30日通知", "代通知"] },
  { key: "evidenceComplete", label: "关键证据齐全", required: true, aliases: ["关键证据齐全", "证据齐全", "证据链"] },
  { key: "pregnancy", label: "孕期 / 产期 / 哺乳期（三期女职工）", required: false, aliases: ["孕期 / 产期 / 哺乳期（三期女职工）", "孕期/产期/哺乳期（三期女职工）", "三期女职工", "三期", "孕期产期哺乳期", "孕期、产期或哺乳期"] },
  { key: "medicalPeriod", label: "法定医疗期内", required: false, aliases: ["法定医疗期内", "医疗期内", "医疗期"] },
  { key: "workInjury", label: "工伤停工留薪期或 1–4 级伤残", required: false, aliases: ["工伤停工留薪期或 1–4 级伤残", "工伤停工留薪期或1-4级伤残", "工伤停工留薪期或1–4级伤残", "工伤停工留薪或职业病", "工伤", "停工留薪", "1-4级伤残", "1–4级伤残"] },
  { key: "nearRetirement", label: "在本单位连续工作满 15 年且距法定退休年龄不足 5 年", required: false, aliases: ["在本单位连续工作满 15 年且距法定退休年龄不足 5 年", "在本单位连续工作满15年且距法定退休年龄不足5年", "满15年且距退休不足5年", "临近退休"] },
  { key: "occupational", label: "疑似职业病诊断或医学观察期（附加开关）", required: false, aliases: ["疑似职业病诊断或医学观察期（附加开关）", "疑似职业病诊断或医学观察期", "疑似职业病诊断、医学观察期", "疑似职业病诊断观察期", "疑似职业病", "医学观察期", "观察期"] },
] as const;

export type BatchFieldKey = (typeof BATCH_FIELDS)[number]["key"];

export type ColumnMapping = Record<BatchFieldKey, string>;

function normalizeHeader(value: string): string {
  return value.replace(/\s+/g, "").replace(/（/g, "(").replace(/）/g, ")").toLowerCase();
}

export function guessMapping(headers: string[]): ColumnMapping {
  const mapping = {} as ColumnMapping;
  for (const field of BATCH_FIELDS) {
    const aliases = field.aliases.map((alias) => normalizeHeader(alias));
    const found = headers.find((header) => aliases.includes(normalizeHeader(header)));
    mapping[field.key] = found ?? "";
  }
  return mapping;
}

export function emptyMapping(): ColumnMapping {
  const mapping = {} as ColumnMapping;
  for (const field of BATCH_FIELDS) mapping[field.key] = "";
  return mapping;
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(value).trim();
}

export function parseLooseNumber(value: string): number | null {
  const text = value.replace(/,/g, "").replace(/，/g, "").replace(/元/g, "").trim();
  if (!text) return null;
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function parseLooseDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatISODate({ y: value.getFullYear(), m: value.getMonth() + 1, d: value.getDate() });
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 20000 && value < 80000) {
    const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000);
    return formatISODate({ y: utc.getUTCFullYear(), m: utc.getUTCMonth() + 1, d: utc.getUTCDate() });
  }
  const text = cellText(value).replace(/[./]/g, "-");
  const matched = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (!matched) return null;
  const iso = `${matched[1]}-${matched[2].padStart(2, "0")}-${matched[3].padStart(2, "0")}`;
  return parseISODate(iso) ? iso : null;
}

export function parseYesNo(value: string): boolean | null {
  const text = value.trim().toLowerCase();
  if (!text) return null;
  if (["是", "已", "有", "已签", "齐全", "true", "y", "yes", "1"].includes(text)) return true;
  if (["否", "未", "无", "未签", "不齐全", "false", "n", "no", "0"].includes(text)) return false;
  return null;
}

const SCENARIO_ALIASES: { id: ScenarioId; words: string[] }[] = [
  { id: "probation", words: ["试用期不符合录用条件", "试用期"] },
  { id: "misconduct", words: ["严重违反规章制度（严重违纪）", "严重违反规章制度", "严重违纪", "违纪"] },
  { id: "incompetent", words: ["不能胜任工作", "不能胜任", "不胜任"] },
  { id: "medical", words: ["医疗期满不能从事工作", "医疗期满", "医疗期解除"] },
  { id: "objective", words: ["客观情况发生重大变化", "客观情况"] },
  { id: "layoff", words: ["经济性裁员", "裁员"] },
  { id: "mutual", words: ["协商一致解除（公司提出）", "协商一致", "协商解除", "协商"] },
  { id: "resign", words: ["员工主动辞职", "主动辞职", "辞职"] },
  { id: "non_renewal", words: ["劳动合同到期公司不续签", "到期不续签", "不续签", "合同到期"] },
];

export function parseScenario(value: string): ScenarioId | null {
  const text = value.trim();
  if (!text) return null;
  const ordered = [...SCENARIO_ALIASES].sort((a, b) => {
    const aLen = Math.max(...a.words.map((word) => word.length));
    const bLen = Math.max(...b.words.map((word) => word.length));
    return bLen - aLen;
  });
  for (const entry of ordered) {
    if (entry.words.some((word) => text.includes(word))) return entry.id;
  }
  return null;
}

function rowIsEmpty(cells: unknown[]): boolean {
  return cells.every((cell) => cellText(cell) === "");
}

export function mapAllRows(
  dataRows: unknown[][],
  headers: string[],
  mapping: ColumnMapping,
  rules: Rules,
): MappedPreviewRow[] {
  const previews: MappedPreviewRow[] = [];
  dataRows.forEach((cells, index) => {
    if (rowIsEmpty(cells)) return;
    const raw: Record<string, string> = {};
    headers.forEach((header, column) => {
      raw[header || `第${column + 1}列`] = cellText(cells[column]);
    });
    const read = (key: BatchFieldKey): string => {
      const header = mapping[key];
      if (!header) return "";
      const column = headers.indexOf(header);
      if (column < 0) return "";
      return cellText(cells[column]);
    };
    const problems: string[] = [];
    const name = read("name") || `第${index + 2}行`;
    const cityName = read("city");
    const city = matchCityByName(rules.cities, cityName);
    if (!city) problems.push(cityName ? `不认识城市「${cityName}」` : "缺城市");
    const hireDate = parseLooseDate(read("hireDate"));
    const leaveDate = parseLooseDate(read("leaveDate"));
    if (!hireDate) problems.push("入职日期无法识别");
    if (!leaveDate) problems.push("计划离职日期无法识别");
    const avgWage = parseLooseNumber(read("avgWage"));
    const lastMonthPay = parseLooseNumber(read("lastMonthPay"));
    const monthlySalary = parseLooseNumber(read("monthlySalary"));
    if (avgWage == null) problems.push("近12个月平均工资不是数字");
    if (lastMonthPay == null) problems.push("上月实发工资不是数字");
    if (monthlySalary == null) problems.push("月薪不是数字");
    const leaveText = read("unusedLeaveDays");
    const unusedLeaveDays = leaveText ? parseLooseNumber(leaveText) : 0;
    if (unusedLeaveDays == null) problems.push("未休年假天数不是数字");
    const scenarioId = parseScenario(read("scenario"));
    if (!scenarioId) problems.push("解除或终止情形无法识别");
    const contract = parseYesNo(read("contractSigned"));
    const evidenceFlag = parseYesNo(read("evidenceComplete"));
    const notice = parseYesNo(read("notice30"));
    if (contract == null) problems.push("已签书面劳动合同请填是或否");
    if (evidenceFlag == null) problems.push("关键证据齐全请填是或否");
    const flag = (key: BatchFieldKey): boolean => parseYesNo(read(key)) === true;
    if (problems.length || !city || !hireDate || !leaveDate || avgWage == null || lastMonthPay == null || monthlySalary == null || unusedLeaveDays == null || !scenarioId || contract == null || evidenceFlag == null) {
      previews.push({ rowNumber: index + 2, raw, draft: null, error: problems.join("；") });
      return;
    }
    previews.push({
      rowNumber: index + 2,
      raw,
      error: "",
      draft: {
        id: `import-${index + 2}`,
        name,
        cityId: city.id,
        hireDate,
        leaveDate,
        avgWage,
        lastMonthPay,
        monthlySalary,
        unusedLeaveDays,
        scenarioId,
        contractSigned: contract,
        notice30: notice === true,
        evidenceComplete: evidenceFlag,
        protectedFlags: {
          pregnancy: flag("pregnancy"),
          medicalPeriod: flag("medicalPeriod"),
          workInjury: flag("workInjury"),
          nearRetirement: flag("nearRetirement"),
          occupational: flag("occupational"),
        },
      },
    });
  });
  return previews;
}

export function draftToEmployee(draft: BatchDraft): EmployeeInput {
  return {
    name: draft.name,
    cityId: draft.cityId,
    hireDate: draft.hireDate,
    leaveDate: draft.leaveDate,
    avgWage: draft.avgWage,
    lastMonthPay: draft.lastMonthPay,
    monthlySalary: draft.monthlySalary,
    unusedLeaveDays: draft.unusedLeaveDays,
    contractSigned: draft.contractSigned,
  };
}

export function draftEvidence(draft: BatchDraft): Record<string, boolean> {
  const evidence = blankEvidence(draft.scenarioId);
  for (const item of SCENARIO_MAP[draft.scenarioId].evidence) {
    if (item.role === "plus") evidence[item.id] = draft.notice30;
    else evidence[item.id] = draft.evidenceComplete;
  }
  return evidence;
}

export function scenarioLabel(id: ScenarioId): string {
  return SCENARIO_MAP[id].label;
}

export function filterDrafts(rows: BatchDraft[], query: string, cityName: (cityId: string) => string = (cityId) => cityId): BatchDraft[] {
  const text = query.trim();
  if (!text) return rows.slice();
  return rows.filter((row) =>
    [row.name, cityName(row.cityId), scenarioLabel(row.scenarioId), row.hireDate, row.leaveDate].some((part) => part.includes(text)),
  );
}

export function templateRows(): string[][] {
  const header = BATCH_FIELDS.map((field) => field.label);
  const body = [
    ["案例甲", "上海", "2026-09-01", "2026-12-01", "18000", "18000", "18000", "0", "试用期不符合录用条件", "是", "否", "否", "否", "否", "否", "否", "否"],
    ["案例乙", "上海", "2018-01-01", "2026-04-01", "45000", "45000", "45000", "0", "不能胜任工作", "是", "否", "否", "否", "否", "否", "否", "否"],
    ["案例丙", "成都", "2025-01-01", "2026-06-01", "12000", "12000", "12000", "0", "严重违反规章制度（严重违纪）", "否", "否", "否", "否", "否", "否", "否", "否"],
  ];
  return [header, ...body];
}

export function knownScenarioLabels(): string[] {
  return SCENARIOS.map((scenario) => scenario.label);
}

export function cityNames(rules: Rules): string[] {
  return rules.cities.map((city) => city.name);
}

export function resolveCityName(rules: Rules, cityId: string): string {
  return findCity(rules, cityId).name;
}
