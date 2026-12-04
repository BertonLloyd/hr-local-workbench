import type { MasterData } from "./types";

/** 与离职风控台同一口径：月薪 ÷ 21.75 × 天数 × 200%，四舍五入到分。 */
export function unusedLeavePay(monthlySalary: number | null, days: number, payDays = 21.75): number {
  if (monthlySalary == null || !(payDays > 0) || !(days > 0)) return 0;
  const sign = 1;
  const raw = (monthlySalary / payDays) * days * 2;
  const fen = Math.round(Math.abs(raw) * 100 + 1e-8);
  return (sign * fen) / 100;
}

/**
 * 年终奖沙盘用的累计应纳税所得额。
 * 有已锁定月份上的累计数就用最新一个月；否则用已锁定应发减去 5000 乘月数、个人五险一金、专项附加和个人养老金。
 * 这是本系统预扣口径，不是汇算清缴。没有任何已锁定月份时，才暂用月薪乘发薪月数。
 */
export function bonusTaxableEstimate(master: MasterData, empId: string, year: string): { amount: number; source: string } {
  const locked = master.monthly_payroll
    .filter((row) => row.emp_id === empId && row.status === "locked" && row.period.startsWith(year))
    .sort((a, b) => (a.period < b.period ? -1 : 1));
  const withYtd = [...locked].reverse().find((row) => row.ytd_taxable_income != null);
  if (withYtd?.ytd_taxable_income != null) {
    return { amount: withYtd.ytd_taxable_income, source: "已锁定月份上的累计应纳税所得额" };
  }
  if (locked.length) {
    const income = locked.reduce((sum, row) => sum + row.gross_pay, 0);
    const social = locked.reduce((sum, row) => sum + (row.ee_si_hf ?? 0), 0);
    const additional = locked.reduce((sum, row) => sum + (row.special_additional ?? 0), 0);
    const pension = locked.reduce((sum, row) => sum + (row.personal_pension ?? 0), 0);
    const amount = Math.round((income - 5000 * locked.length - social - additional - pension) * 100) / 100;
    return { amount, source: "已锁定应发按本系统预扣口径估算，不是汇算清缴" };
  }
  const person = master.employees.find((item) => item.emp_id === empId);
  return {
    amount: (person?.monthly_salary ?? 0) * (person?.pay_months || 12),
    source: "没有已锁定月份，暂用月薪乘发薪月数，不是汇算清缴结果",
  };
}
