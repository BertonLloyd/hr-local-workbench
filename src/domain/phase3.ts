import { daysBetween } from "./dates";
import type { Employee, MasterData } from "./types";

/** 《职工带薪年休假条例》：累计工作满 1/10/20 年，分别 5/10/15 天；不满 1 年不享受。 */
export function statutoryBaseDays(firstWorkDate: string, yearEnd: string): number {
  const years = completedYears(firstWorkDate, yearEnd);
  if (years < 1) return 0;
  if (years < 10) return 5;
  if (years < 20) return 10;
  return 15;
}

function completedYears(start: string, end: string): number {
  let years = Number(end.slice(0, 4)) - Number(start.slice(0, 4));
  if (end.slice(5) < start.slice(5)) years -= 1;
  return years;
}

function inclusiveDays(start: string, end: string): number {
  return daysBetween(start, end) + 1;
}

export interface AnnualLeaveView {
  base: number | null;
  prorated: number | null;
  welfare: number;
  used: number;
  remaining: number | null;
  note: string;
}

/** 入职当年按《企业职工带薪年休假实施办法》：floor(当年剩余日历天数 / 365 × 基数)，不足 1 天不享受。 */
export function annualLeave(employee: Employee, master: MasterData, year: number): AnnualLeaveView {
  const account = master.leave_accounts.find((row) => row.emp_id === employee.emp_id && row.year === year);
  const welfare = account?.welfare_days ?? 0;
  const used = account?.used_annual_days ?? 0;
  if (!employee.first_work_date) {
    return { base: null, prorated: null, welfare, used, remaining: null, note: "未填首次参加工作日期，不按 0 天估算。" };
  }
  const yearEnd = `${year}-12-31`;
  const base = statutoryBaseDays(employee.first_work_date, yearEnd);
  if (!employee.hire_date) {
    const total = base + welfare;
    return { base, prorated: base, welfare, used, remaining: total - used, note: "未填入职日，未做入职当年折算。" };
  }
  const hireYear = Number(employee.hire_date.slice(0, 4));
  let prorated = base;
  let note = "非入职当年，按全年法定天数。依据《职工带薪年休假条例》。";
  if (hireYear > year) {
    prorated = 0;
    note = "该年尚未入职。";
  } else if (hireYear === year && base > 0) {
    const remainingDays = inclusiveDays(employee.hire_date, yearEnd);
    prorated = Math.floor((remainingDays / 365) * base);
    note = "入职当年按剩余日历天数折算，不足 1 整天的部分不享受。依据《企业职工带薪年休假实施办法》。";
  } else if (base === 0) {
    note = "累计工作未满 1 年，不享受法定年假。";
  }
  return { base, prorated, welfare, used, remaining: prorated + welfare - used, note };
}

/** 《企业职工患病或非因工负伤医疗期规定》（劳部发〔1994〕479号）。 */
export function medicalTerm(totalYears: number, companyYears: number): { months: number; cycleMonths: number } {
  if (totalYears < 10 && companyYears < 5) return { months: 3, cycleMonths: 6 };
  if (totalYears < 10) return { months: 6, cycleMonths: 12 };
  if (companyYears < 5) return { months: 6, cycleMonths: 12 };
  if (companyYears < 10) return { months: 9, cycleMonths: 15 };
  if (companyYears < 15) return { months: 12, cycleMonths: 18 };
  if (companyYears < 20) return { months: 18, cycleMonths: 24 };
  return { months: 24, cycleMonths: 30 };
}

export function medicalView(employee: Employee, master: MasterData, asOf: string) {
  if (!employee.first_work_date || !employee.hire_date) {
    return { months: null as number | null, cycleMonths: null as number | null, sickDays: 0, remainingDays: null as number | null, note: "缺少首次参加工作日期或入职日，不估算医疗期。" };
  }
  const total = completedYears(employee.first_work_date, asOf);
  const company = completedYears(employee.hire_date, asOf);
  const term = medicalTerm(Math.max(0, total), Math.max(0, company));
  const sickDays = master.leave_accounts.find((row) => row.emp_id === employee.emp_id && row.year === Number(asOf.slice(0, 4)))?.sick_days ?? 0;
  const allowance = term.months * 30;
  return {
    months: term.months,
    cycleMonths: term.cycleMonths,
    sickDays,
    remainingDays: allowance - sickDays,
    note: `实际工作约 ${Math.max(0, total)} 年，本单位约 ${Math.max(0, company)} 年。医疗期 ${term.months} 个月，累计病休计算周期 ${term.cycleMonths} 个月。剩余天数按每月 30 天折算，只用于预警。`,
  };
}

export function suggestRaise(grade: string | null, cr: number | null): number {
  const high = grade === "甲" || grade === "A" || grade === "S";
  const low = grade === "丙" || grade === "C";
  if (cr == null) return 0;
  if (high && cr < 0.9) return 0.12;
  if (high && cr > 1.1) return 0.03;
  if (high) return 0.08;
  if (low && cr > 1) return 0;
  if (low) return 0.02;
  if (cr < 0.85) return 0.08;
  if (cr > 1.15) return 0;
  return 0.04;
}

export function bandFor(master: MasterData, employee: Employee) {
  return master.salary_bands.find((band) => band.position_id === employee.position_id && band.job_level === employee.job_level)
    ?? master.salary_bands.find((band) => band.job_level === employee.job_level && !band.position_id);
}

export function defaultBand(level: string): { p25: number; p50: number; p75: number; p90: number } {
  const table: Record<string, [number, number, number, number]> = {
    P3: [6000, 8000, 10000, 12000],
    P4: [8000, 11000, 14000, 17000],
    P5: [12000, 16000, 20000, 24000],
    P6: [16000, 21000, 26000, 32000],
    P8: [24000, 32000, 40000, 48000],
  };
  const row = table[level] ?? [8000, 12000, 16000, 20000];
  return { p25: row[0], p50: row[1], p75: row[2], p90: row[3] };
}
