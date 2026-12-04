import type { CityConfig, HolidayMark, MasterData, ProtectionFlags, RulesGlobal } from "./types";

export const CITY_DISCLAIMER = "示例/占位配置，请按当地最新政策修改。这不是已核对的官方缴费数字。";

export const HOLIDAY_NOTE =
  "2026 年放假区间依据国办发明电〔2025〕7号，2027 年依据国办发明电〔2026〕10号。春节三薪默认勾选除夕到初四，和已验收的节假日三薪核对器相同，可在这里改。2026 年劳动节只把 5 月 1 日标为三薪日；2027 年劳动节按该核对器默认勾选 5 月 1 日和 5 月 2 日。";

function city(
  partial: Omit<CityConfig, "example_only" | "disclaimer">,
): CityConfig {
  return { ...partial, example_only: true, disclaimer: CITY_DISCLAIMER };
}

export function defaultCities(): CityConfig[] {
  return [
    city({
      city_code: "EX-CW",
      city_name: "示意澄湾",
      min_wage_monthly: 2300,
      si_base_floor: 4500,
      si_base_cap: 22000,
      hf_base_floor: 2300,
      hf_base_cap: 28000,
      average_wage_monthly: 9000,
      triple_average_cap: 27000,
      pension_er: 0.16,
      pension_ee: 0.08,
      medical_er: 0.08,
      medical_ee: 0.02,
      unemployment_er: 0.005,
      unemployment_ee: 0.005,
      injury_er: 0.004,
      maternity_er: 0.008,
      hf_er: 0.07,
      hf_ee: 0.07,
    }),
    city({
      city_code: "EX-LJ",
      city_name: "示意临江",
      min_wage_monthly: 2100,
      si_base_floor: 4000,
      si_base_cap: 20000,
      hf_base_floor: 2100,
      hf_base_cap: 25000,
      average_wage_monthly: 8000,
      triple_average_cap: 24000,
      pension_er: 0.16,
      pension_ee: 0.08,
      medical_er: 0.075,
      medical_ee: 0.02,
      unemployment_er: 0.005,
      unemployment_ee: 0.005,
      injury_er: 0.003,
      maternity_er: 0.008,
      hf_er: 0.05,
      hf_ee: 0.05,
    }),
    city({
      city_code: "EX-BA",
      city_name: "示意北岸",
      min_wage_monthly: 2000,
      si_base_floor: 3800,
      si_base_cap: 19000,
      hf_base_floor: 2000,
      hf_base_cap: 24000,
      average_wage_monthly: 7500,
      triple_average_cap: 22500,
      pension_er: 0.16,
      pension_ee: 0.08,
      medical_er: 0.07,
      medical_ee: 0.02,
      unemployment_er: 0.005,
      unemployment_ee: 0.005,
      injury_er: 0.002,
      maternity_er: 0.005,
      hf_er: 0.05,
      hf_ee: 0.05,
    }),
  ];
}

function marks(rows: Array<[string, string, HolidayMark["kind"]]>): HolidayMark[] {
  return rows.map(([date, name, kind]) => ({ date, name, kind }));
}

/** 2027 年三薪/休息/调休与已验收核对器默认勾选一致，春节含初四，不是 4 天。 */
export function holidayCalendar(): HolidayMark[] {
  return [
    ...marks([
      ["2026-01-01", "元旦", "triple"],
      ["2026-01-02", "元旦假期", "rest"],
      ["2026-01-03", "元旦假期", "rest"],
      ["2026-01-04", "元旦调休上班", "makeup"],
      ["2026-02-14", "春节调休上班", "makeup"],
      ["2026-02-15", "春节假期", "rest"],
      ["2026-02-16", "除夕", "triple"],
      ["2026-02-17", "春节初一", "triple"],
      ["2026-02-18", "春节初二", "triple"],
      ["2026-02-19", "春节初三", "triple"],
      ["2026-02-20", "春节初四", "triple"],
      ["2026-02-21", "春节初五", "rest"],
      ["2026-02-22", "春节初六", "rest"],
      ["2026-02-23", "春节初七", "rest"],
      ["2026-02-28", "春节调休上班", "makeup"],
      ["2026-04-04", "清明假期", "rest"],
      ["2026-04-05", "清明节", "triple"],
      ["2026-04-06", "清明假期", "rest"],
      ["2026-05-01", "劳动节", "triple"],
      ["2026-05-02", "劳动节假期", "rest"],
      ["2026-05-03", "劳动节假期", "rest"],
      ["2026-05-04", "劳动节假期", "rest"],
      ["2026-05-05", "劳动节假期", "rest"],
      ["2026-05-09", "劳动节调休上班", "makeup"],
      ["2026-06-19", "端午节", "triple"],
      ["2026-06-20", "端午假期", "rest"],
      ["2026-06-21", "端午假期", "rest"],
      ["2026-09-20", "国庆调休上班", "makeup"],
      ["2026-09-25", "中秋节", "triple"],
      ["2026-09-26", "中秋假期", "rest"],
      ["2026-09-27", "中秋假期", "rest"],
      ["2026-10-01", "国庆节", "triple"],
      ["2026-10-02", "国庆节", "triple"],
      ["2026-10-03", "国庆节", "triple"],
      ["2026-10-04", "国庆假期", "rest"],
      ["2026-10-05", "国庆假期", "rest"],
      ["2026-10-06", "国庆假期", "rest"],
      ["2026-10-07", "国庆假期", "rest"],
      ["2026-10-10", "国庆调休上班", "makeup"],
    ]),
    ...marks([
      ["2027-01-01", "元旦", "triple"],
      ["2027-01-02", "元旦假期", "rest"],
      ["2027-01-03", "元旦假期", "rest"],
      ["2027-01-31", "春节调休上班", "makeup"],
      ["2027-02-05", "除夕", "triple"],
      ["2027-02-06", "春节初一", "triple"],
      ["2027-02-07", "春节初二", "triple"],
      ["2027-02-08", "春节初三", "triple"],
      ["2027-02-09", "春节初四", "triple"],
      ["2027-02-10", "春节初五", "rest"],
      ["2027-02-11", "春节初六", "rest"],
      ["2027-02-12", "春节初七", "rest"],
      ["2027-02-13", "春节初八", "rest"],
      ["2027-02-14", "春节调休上班", "makeup"],
      ["2027-04-03", "清明假期", "rest"],
      ["2027-04-04", "清明假期", "rest"],
      ["2027-04-05", "清明节", "triple"],
      ["2027-05-01", "劳动节", "triple"],
      ["2027-05-02", "劳动节", "triple"],
      ["2027-05-03", "劳动节假期", "rest"],
      ["2027-05-04", "劳动节假期", "rest"],
      ["2027-05-05", "劳动节假期", "rest"],
      ["2027-05-08", "劳动节调休上班", "makeup"],
      ["2027-06-09", "端午节", "triple"],
      ["2027-09-15", "中秋节", "triple"],
      ["2027-09-26", "国庆调休上班", "makeup"],
      ["2027-10-01", "国庆节", "triple"],
      ["2027-10-02", "国庆节", "triple"],
      ["2027-10-03", "国庆节", "triple"],
      ["2027-10-04", "国庆假期", "rest"],
      ["2027-10-05", "国庆假期", "rest"],
      ["2027-10-06", "国庆假期", "rest"],
      ["2027-10-07", "国庆假期", "rest"],
      ["2027-10-09", "国庆调休上班", "makeup"],
    ]),
  ];
}

export function springTripleDates(year: 2026 | 2027): string[] {
  return holidayCalendar()
    .filter((item) => item.kind === "triple" && item.date.startsWith(`${year}-02-`))
    .map((item) => item.date);
}

export function defaultRules(): RulesGlobal {
  return {
    pay_days: 21.75,
    work_hours_per_day: 8,
    overtime_warn_hours: 36,
    city_configs: defaultCities(),
    holiday_calendar: holidayCalendar(),
    holiday_calendar_note: HOLIDAY_NOTE,
    tax_brackets: {
      valid_through: "2027-12-31",
      standard_deduction_annual: 60000,
      policy_note:
        "综合所得税率表自 2018 年 10 月 1 日起施行。全年一次性奖金可选择单独计税，见财政部 税务总局公告 2023 年第 30 号，执行至 2027 年 12 月 31 日。盲区是单独计税在税率跳档处的税后倒挂区间。专项扣除和专项附加扣除不在本表，留给后续算薪阶段按人采集。",
      comprehensive_annual: [
        { level: 1, amount_from: 0, amount_to: 36000, rate: 0.03, quick_deduction: 0 },
        { level: 2, amount_from: 36000, amount_to: 144000, rate: 0.1, quick_deduction: 2520 },
        { level: 3, amount_from: 144000, amount_to: 300000, rate: 0.2, quick_deduction: 16920 },
        { level: 4, amount_from: 300000, amount_to: 420000, rate: 0.25, quick_deduction: 31920 },
        { level: 5, amount_from: 420000, amount_to: 660000, rate: 0.3, quick_deduction: 52920 },
        { level: 6, amount_from: 660000, amount_to: 960000, rate: 0.35, quick_deduction: 85920 },
        { level: 7, amount_from: 960000, amount_to: null, rate: 0.45, quick_deduction: 181920 },
      ],
      bonus_separate: [
        { level: 1, amount_from: 0, amount_to: 3000, rate: 0.03, quick_deduction: 0 },
        { level: 2, amount_from: 3000, amount_to: 12000, rate: 0.1, quick_deduction: 210 },
        { level: 3, amount_from: 12000, amount_to: 25000, rate: 0.2, quick_deduction: 1410 },
        { level: 4, amount_from: 25000, amount_to: 35000, rate: 0.25, quick_deduction: 2660 },
        { level: 5, amount_from: 35000, amount_to: 55000, rate: 0.3, quick_deduction: 4410 },
        { level: 6, amount_from: 55000, amount_to: 80000, rate: 0.35, quick_deduction: 7160 },
        { level: 7, amount_from: 80000, amount_to: null, rate: 0.45, quick_deduction: 15160 },
      ],
      bonus_blind_zones: [
        { from_exclusive: 36000, to_inclusive: 38566.67, note: "3% 跨入 10% 的单独计税盲区" },
        { from_exclusive: 144000, to_inclusive: 160500, note: "10% 跨入 20% 的单独计税盲区" },
        { from_exclusive: 300000, to_inclusive: 318333.33, note: "20% 跨入 25% 的单独计税盲区" },
        { from_exclusive: 420000, to_inclusive: 447500, note: "25% 跨入 30% 的单独计税盲区" },
        { from_exclusive: 660000, to_inclusive: 706538.46, note: "30% 跨入 35% 的单独计税盲区" },
        { from_exclusive: 960000, to_inclusive: 1120000, note: "35% 跨入 45% 的单独计税盲区" },
      ],
    },
  };
}

export function emptyProtection(): ProtectionFlags {
  return {
    pregnancy: false,
    maternity: false,
    lactation: false,
    medical_period: false,
    work_injury: false,
    long_service_near_retire: false,
    paternity: false,
    parental: false,
  };
}

export function createEmptyMaster(): MasterData {
  return {
    rules_global: defaultRules(),
    legal_entities: [],
    employees: [],
    departments: [],
    positions: [],
    salary_history: [],
    monthly_attendance: [],
    monthly_payroll: [],
    monthly_business: [],
    pending_payouts: [],
    candidates: [],
    domain_events: [],
    leave_accounts: [],
    comp_time: [],
    protection_records: [],
    salary_bands: [],
    merit_lines: [],
    merit_budgets: [],
    recruiting_demands: [],
    assessments: [],
    talent_syncs: [],
    generated_documents: [],
    training_records: [],
  };
}

export function ensureMasterShape(master: MasterData): MasterData {
  if (!Array.isArray(master.leave_accounts)) master.leave_accounts = [];
  if (!Array.isArray(master.comp_time)) master.comp_time = [];
  if (!Array.isArray(master.protection_records)) master.protection_records = [];
  if (!Array.isArray(master.salary_bands)) master.salary_bands = [];
  if (!Array.isArray(master.merit_lines)) master.merit_lines = [];
  if (!Array.isArray(master.merit_budgets)) master.merit_budgets = [];
  if (!Array.isArray(master.recruiting_demands)) master.recruiting_demands = [];
  if (!Array.isArray(master.assessments)) master.assessments = [];
  if (!Array.isArray(master.talent_syncs)) master.talent_syncs = [];
  if (!Array.isArray(master.generated_documents)) master.generated_documents = [];
  if (!Array.isArray(master.training_records)) master.training_records = [];
  return master;
}
