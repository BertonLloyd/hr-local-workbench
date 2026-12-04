import { daysBetween } from "./dates";
import type { CityConfig, MasterData, MonthlyPayroll, TaxBracket } from "./types";
import { isSalaryFilled } from "./salary";
import { listPayrollPopulation } from "./queries";

export type PayMethod = "forward" | "reverse";

export interface DeductionInput {
  children?: number;
  education?: number;
  illness?: number;
  mortgage?: number;
  rent?: number;
  elder?: number;
  personal_pension?: number;
  overtime_pay?: number;
  attendance_deduction?: number;
  absence_days?: number;
  special_additional?: number;
}

export interface PayrollSettings {
  method?: PayMethod;
  scheduledDays?: number;
}

export interface PayrollLine {
  emp_id: string;
  name: string;
  period: string;
  legal_entity_id: string;
  legal_entity_name: string;
  dept_id: string;
  social_city_code: string;
  base_pay: number;
  overtime_pay: number;
  attendance_deduction: number;
  deferred_bonus_payout: number;
  gross_pay: number;
  si_base: number;
  hf_base: number;
  ee_si_hf: number;
  employer_cost: number;
  special_children: number;
  special_education: number;
  special_illness: number;
  special_mortgage: number;
  special_rent: number;
  special_elder: number;
  special_additional: number;
  personal_pension: number;
  pay_method: PayMethod;
  tax_withheld: number;
  ytd_taxable_income: number;
  ytd_tax_withheld: number;
  net_pay: number;
  fluctuation_flag: boolean;
  month_index: number;
  gap_note: string;
}

export interface PayrollSkip {
  emp_id: string;
  name: string;
  reason: string;
}

export interface PayrollDraft {
  period: string;
  lines: PayrollLine[];
  skipped: PayrollSkip[];
  locked_unchanged: string[];
}

const SETTLEMENT_GAPS = [
  "专项附加扣除中途变化后的追溯，本系统只按本月录入的金额累计，不替代汇算更正。",
  "个人养老金要以税局凭证为准，这里只按录入金额预扣。",
  "年终奖可以选择单独计税或并入综合所得，汇算时可能和按月预扣不同。",
  "劳务报酬、稿酬、特许权使用费不在工资预扣里。",
  "商业健康险、税优养老保险和其他扣除不在本次预扣里。",
  "全年汇算的多退少补不由本系统自动结清。",
];

export function settlementGapNotes(): string[] {
  return [...SETTLEMENT_GAPS];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function monthBounds(period: string): { start: string; end: string; days: number } {
  const [year, month] = period.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${period}-01`,
    end: `${period}-${String(last).padStart(2, "0")}`,
    days: last,
  };
}

function inclusiveDays(start: string, end: string): number {
  return daysBetween(start, end) + 1;
}

function clamp(value: number, floor: number, cap: number): number {
  return Math.min(cap, Math.max(floor, value));
}

export function taxOnAnnual(taxable: number, brackets: TaxBracket[]): number {
  if (taxable <= 0) return 0;
  const row = brackets.find((item) => taxable > item.amount_from && (item.amount_to == null || taxable <= item.amount_to))
    ?? brackets[brackets.length - 1];
  return round2(Math.max(0, taxable * row.rate - row.quick_deduction));
}

function salaryOn(master: MasterData, empId: string, date: string, fallback: number): number {
  const rows = master.salary_history.filter((row) => row.emp_id === empId && row.monthly_salary != null);
  const applicable = rows
    .filter((row) => row.effective_date <= date)
    .sort((a, b) => (a.effective_date < b.effective_date ? 1 : -1));
  if (applicable[0]?.monthly_salary != null) return applicable[0].monthly_salary;
  if (rows.length > 0) return 0;
  return fallback;
}

export function proratedBase(master: MasterData, empId: string, period: string, fallback: number, hire: string | null, leave: string | null): number {
  const bounds = monthBounds(period);
  const start = hire && hire > bounds.start ? hire : bounds.start;
  const end = leave && leave < bounds.end ? leave : bounds.end;
  if (start > end) return 0;
  let total = 0;
  let cursor = start;
  while (cursor <= end) {
    const salary = salaryOn(master, empId, cursor, fallback);
    let next = end;
    for (const row of master.salary_history) {
      if (row.emp_id === empId && row.effective_date > cursor && row.effective_date <= end && row.effective_date < next) {
        const previous = new Date(`${row.effective_date}T00:00:00Z`);
        previous.setUTCDate(previous.getUTCDate() - 1);
        const previousIso = previous.toISOString().slice(0, 10);
        if (previousIso >= cursor && previousIso < next) next = previousIso;
      }
    }
    total += salary * inclusiveDays(cursor, next);
    const following = new Date(`${next}T00:00:00Z`);
    following.setUTCDate(following.getUTCDate() + 1);
    cursor = following.toISOString().slice(0, 10);
  }
  return round2(total / bounds.days);
}

function cityOf(master: MasterData, code: string): CityConfig | undefined {
  return master.rules_global.city_configs.find((city) => city.city_code === code);
}

function contributions(city: CityConfig | undefined, siBase: number, hfBase: number) {
  if (!city) return { ee: 0, er: 0, siBase, hfBase };
  const si = clamp(siBase, city.si_base_floor, city.si_base_cap);
  const hf = clamp(hfBase, city.hf_base_floor, city.hf_base_cap);
  const ee = round2(si * (city.pension_ee + city.medical_ee + city.unemployment_ee) + hf * city.hf_ee);
  const er = round2(si * (city.pension_er + city.medical_er + city.unemployment_er + city.injury_er + city.maternity_er) + hf * city.hf_er);
  return { ee, er, siBase: si, hfBase: hf };
}

function employedRatio(period: string, hire: string | null, leave: string | null): number {
  const bounds = monthBounds(period);
  const start = hire && hire > bounds.start ? hire : bounds.start;
  const end = leave && leave < bounds.end ? leave : bounds.end;
  if (start > end || bounds.days <= 0) return 0;
  return inclusiveDays(start, end) / bounds.days;
}

function applyPayMethod(prorated: number, monthly: number, payDays: number, scheduledDays: number, absence: number, method: PayMethod): number {
  if (!(monthly > 0)) return round2(Math.max(0, prorated));
  const ratio = Math.min(1, Math.max(0, prorated / monthly));
  if (method === "reverse") {
    const daily = monthly / Math.max(scheduledDays, 0.01);
    return round2(Math.max(0, monthly - daily * (scheduledDays * (1 - ratio) + absence)));
  }
  const daily = monthly / Math.max(payDays, 0.01);
  return round2(Math.max(0, daily * Math.max(0, payDays * ratio - absence)));
}

export function missingLockedMonths(master: MasterData, period: string): string[] {
  const month = Number(period.slice(5, 7));
  const year = period.slice(0, 4);
  const locked = new Set(
    master.monthly_payroll.filter((row) => row.status === "locked" && row.period.startsWith(year)).map((row) => row.period),
  );
  const missing: string[] = [];
  for (let index = 1; index < month; index += 1) {
    const key = `${year}-${String(index).padStart(2, "0")}`;
    if (!locked.has(key)) missing.push(key);
  }
  return missing;
}

export function rowsForExport(master: MasterData, period: string, legalEntityId: string, lines: PayrollLine[]): PayrollLine[] {
  const seen = new Set(lines.map((line) => line.emp_id));
  const locked = master.monthly_payroll.filter((row) => row.period === period && row.status === "locked" && (!legalEntityId || row.legal_entity_id === legalEntityId) && !seen.has(row.emp_id));
  const extras = locked.map((row) => {
    const person = master.employees.find((item) => item.emp_id === row.emp_id);
    const entity = master.legal_entities.find((item) => item.legal_entity_id === row.legal_entity_id);
    return {
      emp_id: row.emp_id,
      name: person?.name ?? row.emp_id,
      period: row.period,
      legal_entity_id: row.legal_entity_id,
      legal_entity_name: entity?.legal_entity_name ?? person?.legal_entity_name ?? row.legal_entity_id,
      dept_id: person?.dept_id ?? "",
      social_city_code: row.social_city_code,
      base_pay: row.base_pay ?? row.gross_pay,
      overtime_pay: row.overtime_pay ?? 0,
      attendance_deduction: row.attendance_deduction ?? 0,
      deferred_bonus_payout: row.deferred_bonus_payout ?? 0,
      gross_pay: row.gross_pay,
      si_base: row.si_base,
      hf_base: row.hf_base,
      ee_si_hf: row.ee_si_hf ?? 0,
      employer_cost: row.employer_cost,
      special_children: row.special_children ?? 0,
      special_education: row.special_education ?? 0,
      special_illness: row.special_illness ?? 0,
      special_mortgage: row.special_mortgage ?? 0,
      special_rent: row.special_rent ?? 0,
      special_elder: row.special_elder ?? 0,
      special_additional: row.special_additional ?? 0,
      personal_pension: row.personal_pension ?? 0,
      pay_method: "forward" as const,
      tax_withheld: row.tax_withheld ?? 0,
      ytd_taxable_income: row.ytd_taxable_income ?? 0,
      ytd_tax_withheld: row.ytd_tax_withheld ?? 0,
      net_pay: row.net_pay,
      fluctuation_flag: row.fluctuation_flag ?? false,
      month_index: Number(period.slice(5, 7)),
      gap_note: "已锁定",
    };
  });
  return [...lines, ...extras];
}

export function buildPayrollDraft(
  master: MasterData,
  period: string,
  legalEntityId?: string,
  extras?: Record<string, DeductionInput>,
  settings?: PayrollSettings,
): PayrollDraft {
  const bounds = monthBounds(period);
  const monthIndex = Number(period.slice(5, 7));
  const year = period.slice(0, 4);
  const lines: PayrollLine[] = [];
  const skipped: PayrollSkip[] = [];
  const lockedUnchanged: string[] = [];
  const people = listPayrollPopulation(master, { legal_entity_id: legalEntityId || null });
  for (const employee of people) {
    const hire = employee.hire_date;
    const leave = employee.leave_date;
    if (hire && hire > bounds.end) {
      skipped.push({ emp_id: employee.emp_id, name: employee.name, reason: "尚未入职，不进本月发薪" });
      continue;
    }
    if (leave && leave < bounds.start) {
      skipped.push({ emp_id: employee.emp_id, name: employee.name, reason: "已在本月前离职，不进本月发薪" });
      continue;
    }
    const locked = master.monthly_payroll.find((row) => row.period === period && row.emp_id === employee.emp_id && row.status === "locked");
    if (locked) {
      lockedUnchanged.push(employee.emp_id);
      continue;
    }
    if (!isSalaryFilled(employee.monthly_salary, employee.status)) {
      skipped.push({ emp_id: employee.emp_id, name: employee.name, reason: "月薪未填，不按 0 元参与算薪" });
      continue;
    }
    const extra = extras?.[employee.emp_id] ?? {};
    const attendance = master.monthly_attendance.find((row) => row.period === period && row.emp_id === employee.emp_id);
    const overtime = extra.overtime_pay ?? attendance?.overtime_pay ?? 0;
    const deduction = extra.attendance_deduction ?? attendance?.deduction_pay ?? 0;
    const deferred = master.pending_payouts
      .filter((item) => item.emp_id === employee.emp_id && item.target_period === period && item.status === "pending")
      .reduce((sum, item) => sum + item.amount, 0);
    const method = settings?.method ?? "forward";
    const payDays = master.rules_global.pay_days;
    const scheduled = settings?.scheduledDays && settings.scheduledDays > 0 ? settings.scheduledDays : payDays;
    const absence = extra.absence_days ?? 0;
    const fallback = employee.monthly_salary ?? 0;
    const segmented = proratedBase(master, employee.emp_id, period, fallback, hire, leave);
    const ratio = employedRatio(period, hire, leave);
    const basis = ratio > 0 ? segmented / ratio : segmented;
    let base = segmented;
    if (method === "reverse" || absence > 0 || scheduled !== payDays) {
      base = applyPayMethod(segmented, basis, payDays, scheduled, absence, method);
    }
    const gross = round2(base + overtime - deduction + deferred);
    const city = cityOf(master, employee.social_city_code);
    const rawSi = employee.declared_si_base ?? base;
    const rawHf = employee.declared_hf_base ?? base;
    const cost = contributions(city, rawSi, rawHf);
    const priors = master.monthly_payroll.filter((row) => row.emp_id === employee.emp_id && row.period.startsWith(year) && row.period < period && row.status === "locked");
    const missingDetail = priors.some((row) => row.tax_withheld == null || row.ee_si_hf == null);
    const priorIncome = priors.reduce((sum, row) => sum + row.gross_pay, 0);
    const priorSpecial = priors.reduce((sum, row) => sum + (row.ee_si_hf ?? 0), 0);
    const priorAdditional = priors.reduce((sum, row) => sum + (row.special_additional ?? 0), 0);
    const priorPension = priors.reduce((sum, row) => sum + (row.personal_pension ?? 0), 0);
    const priorTax = priors.reduce((sum, row) => sum + (row.tax_withheld ?? 0), 0);
    const part = (value: number | undefined) => (value != null && Number.isFinite(value) ? value : 0);
    const children = part(extra.children);
    const education = part(extra.education);
    const illness = part(extra.illness);
    const mortgage = part(extra.mortgage);
    const rent = part(extra.rent);
    const elder = part(extra.elder);
    const hasParts = [extra.children, extra.education, extra.illness, extra.mortgage, extra.rent, extra.elder].some((value) => value != null);
    const additional = hasParts ? round2(children + education + illness + mortgage + rent + elder) : (extra.special_additional ?? 0);
    const pension = extra.personal_pension ?? 0;
    const ytdIncome = round2(priorIncome + gross);
    const ytdSpecial = round2(priorSpecial + cost.ee);
    const ytdAdditional = round2(priorAdditional + additional);
    const ytdPension = round2(priorPension + pension);
    const ytdDeduction = 5000 * monthIndex;
    const ytdTaxable = round2(Math.max(0, ytdIncome - ytdDeduction - ytdSpecial - ytdAdditional - ytdPension));
    const ytdTax = taxOnAnnual(ytdTaxable, master.rules_global.tax_brackets.comprehensive_annual);
    const tax = round2(Math.max(0, ytdTax - priorTax));
    const net = round2(gross - cost.ee - tax);
    const previous = master.monthly_payroll
      .filter((row) => row.emp_id === employee.emp_id && row.period < period)
      .sort((a, b) => (a.period < b.period ? 1 : -1))[0];
    const fluctuation = previous ? Math.abs(net - previous.net_pay) / Math.max(previous.net_pay, 1) > 0.15 : false;
    lines.push({
      emp_id: employee.emp_id,
      name: employee.name,
      period,
      legal_entity_id: employee.legal_entity_id,
      legal_entity_name: employee.legal_entity_name,
      dept_id: employee.dept_id,
      social_city_code: employee.social_city_code,
      base_pay: base,
      overtime_pay: overtime,
      attendance_deduction: deduction,
      deferred_bonus_payout: deferred,
      gross_pay: gross,
      si_base: cost.siBase,
      hf_base: cost.hfBase,
      ee_si_hf: cost.ee,
      employer_cost: cost.er,
      special_children: children,
      special_education: education,
      special_illness: illness,
      special_mortgage: mortgage,
      special_rent: rent,
      special_elder: elder,
      special_additional: additional,
      personal_pension: pension,
      pay_method: method,
      tax_withheld: tax,
      ytd_taxable_income: ytdTaxable,
      ytd_tax_withheld: ytdTax,
      net_pay: net,
      fluctuation_flag: fluctuation,
      month_index: monthIndex,
      gap_note: missingDetail ? "历史锁定月份缺少累计预扣明细，本年累计从已有应发重算，汇算时要用完整个税记录核对。" : "",
    });
  }
  return { period, lines, skipped, locked_unchanged: lockedUnchanged };
}

export function toPayrollRows(lines: PayrollLine[]): MonthlyPayroll[] {
  return lines.map((line) => ({
    period: line.period,
    emp_id: line.emp_id,
    legal_entity_id: line.legal_entity_id,
    status: "draft",
    social_city_code: line.social_city_code,
    gross_pay: line.gross_pay,
    net_pay: line.net_pay,
    si_base: line.si_base,
    hf_base: line.hf_base,
    employer_cost: line.employer_cost,
    locked_at: null,
    overtime_pay: line.overtime_pay,
    attendance_deduction: line.attendance_deduction,
    deferred_bonus_payout: line.deferred_bonus_payout,
    base_pay: line.base_pay,
    ee_si_hf: line.ee_si_hf,
    tax_withheld: line.tax_withheld,
    ytd_taxable_income: line.ytd_taxable_income,
    ytd_tax_withheld: line.ytd_tax_withheld,
    special_additional: line.special_additional,
    personal_pension: line.personal_pension,
    special_children: line.special_children,
    special_education: line.special_education,
    special_illness: line.special_illness,
    special_mortgage: line.special_mortgage,
    special_rent: line.special_rent,
    special_elder: line.special_elder,
    fluctuation_flag: line.fluctuation_flag,
  }));
}
