import { finiteNumber, formatLimit, roundMoney } from "./money.ts";
import type {
  DayBucket,
  DeptBar,
  Employee,
  PayMode,
  PayRow,
  RowFilter,
  Rules,
  Summary,
  TagId,
} from "./types.ts";

const DEPARTMENT_ORDER = ["门店运营", "客户服务", "仓储物流", "生产车间", "职能支持"];

export function classifyDate(iso: string, rules: Rules): DayBucket {
  if (rules.tripleDates.includes(iso)) return "statutory";
  if (rules.makeupWorkDates.includes(iso)) return "work";
  if (rules.publicRestDates.includes(iso)) return "rest";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return "work";
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (weekday === 0 || weekday === 6) return "rest";
  return "work";
}

export function bucketHours(employee: Employee, rules: Rules): { work: number; rest: number; statutory: number } {
  if (employee.daily.length > 0) {
    const totals = { work: 0, rest: 0, statutory: 0 };
    for (const line of employee.daily) {
      const hours = finiteNumber(line.hours);
      const kind = classifyDate(line.date, rules);
      if (kind === "statutory") totals.statutory += hours;
      else if (kind === "rest") totals.rest += hours;
      else totals.work += hours;
    }
    return totals;
  }
  return {
    work: finiteNumber(employee.weekdayHours),
    rest: finiteNumber(employee.restHours),
    statutory: finiteNumber(employee.statutoryHours),
  };
}

export function resolveBase(employee: Employee, rules: Rules): number {
  if (rules.baseMode === "gross") return finiteNumber(employee.grossSalary);
  if (rules.baseMode === "net") return finiteNumber(employee.netSalary);
  if (rules.baseMode === "custom") {
    if (rules.customBase != null && Number.isFinite(rules.customBase)) return rules.customBase;
    if (employee.customBase != null && Number.isFinite(employee.customBase)) return employee.customBase;
    return finiteNumber(employee.baseSalary);
  }
  return finiteNumber(employee.baseSalary);
}

export function hourlyWage(base: number, rules: Rules): number {
  if (!(rules.payDays > 0) || !(rules.hoursPerDay > 0)) return 0;
  return base / rules.payDays / rules.hoursPerDay;
}

export function buildHeadline(
  anomalyCount: number,
  missedCount: number,
  overCount: number,
  limit: number,
  spring: boolean,
): string {
  const kind = spring ? "春节三薪漏算" : "法定三薪漏算";
  return `发现 ${anomalyCount} 人异常｜含 ${missedCount} 人${kind}、${overCount} 人月加班超 ${formatLimit(limit)}h！`;
}

export function tagLabel(tag: TagId, limit: number): string {
  if (tag === "missed-triple") return "漏算三薪";
  if (tag === "missing-punch") return "缺卡未补";
  return `超时>${formatLimit(limit)}h`;
}

export function usesSpringWording(employees: Employee[]): boolean {
  return employees.some((employee) => {
    if (employee.period.endsWith("-02")) return true;
    return employee.daily.some((line) => line.date.slice(5, 7) === "02");
  });
}

export function explainRow(row: PayRow, limit: number): string {
  const parts: string[] = [];
  if (row.tags.includes("missed-triple")) {
    parts.push(`法定三薪加班 ${row.statutoryHours} 小时，工资表只认定了 ${row.recognizedStatutoryHours} 小时`);
  }
  if (row.tags.includes("over-cap")) {
    parts.push(`本月加班合计 ${row.totalOtHours} 小时，超过 ${formatLimit(limit)} 小时`);
  }
  if (row.tags.includes("missing-punch")) {
    parts.push(`缺卡 ${row.employee.missingPunchCount} 次，尚未补卡`);
  }
  if (row.sickFloorApplied) parts.push("病假工资已按地区最低工资保底");
  return parts.join("；");
}

function severity(row: PayRow): number {
  if (row.tags.includes("missed-triple")) return 0;
  if (row.tags.includes("over-cap")) return 1;
  if (row.tags.includes("missing-punch")) return 2;
  return 3;
}

export function sortRows(rows: PayRow[]): PayRow[] {
  return [...rows].sort((left, right) => {
    const diff = severity(left) - severity(right);
    if (diff !== 0) return diff;
    return left.employee.id.localeCompare(right.employee.id, "zh-CN");
  });
}

export function filterRows(rows: PayRow[], filter: RowFilter, query: string): PayRow[] {
  const keyword = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === "anomaly" && row.tags.length === 0) return false;
    if (filter === "triple" && !(row.statutoryHours > 0)) return false;
    if (!keyword) return true;
    return `${row.name} ${row.department} ${row.employee.id}`.toLowerCase().includes(keyword);
  });
}

export function calculateRow(employee: Employee, rules: Rules, payMode: PayMode): PayRow {
  const buckets = bucketHours(employee, rules);
  const base = resolveBase(employee, rules);
  const hourly = hourlyWage(base, rules);
  const dailyWage = rules.payDays > 0 ? base / rules.payDays : 0;
  const minimumDaily = rules.payDays > 0 ? rules.minimumWage / rules.payDays : 0;
  const pay150 = roundMoney(hourly * 1.5 * buckets.work);
  const pay200 = roundMoney(hourly * 2 * buckets.rest);
  const pay300 = roundMoney(hourly * 3 * buckets.statutory);
  const cash200 = payMode === "comp" ? 0 : pay200;
  const payable = roundMoney(pay150 + cash200 + pay300);
  const rawSickPay = dailyWage * rules.sickPayRatio;
  const sickFloorApplied = employee.sickLeaveDays > 0 && dailyWage > 0 && rawSickPay < minimumDaily;
  const sickPaidPerDay = Math.min(dailyWage, Math.max(rawSickPay, minimumDaily));
  const sickDeduct = employee.sickLeaveDays > 0 && dailyWage > 0
    ? roundMoney(Math.max(0, dailyWage - sickPaidPerDay) * employee.sickLeaveDays)
    : 0;
  const personalDeduct = employee.personalLeaveDays > 0 && dailyWage > 0
    ? roundMoney(dailyWage * employee.personalLeaveDays)
    : 0;
  const absenceDeduct = roundMoney(sickDeduct + personalDeduct);
  const recognized = employee.recognizedStatutoryHours == null
    ? buckets.statutory
    : finiteNumber(employee.recognizedStatutoryHours);
  const missedStatutoryHours = Math.max(0, buckets.statutory - recognized);
  const totalOtHours = buckets.work + buckets.rest + buckets.statutory;
  const tags: TagId[] = [];
  if (buckets.statutory > recognized + 1e-9 && buckets.statutory > 0) tags.push("missed-triple");
  if (totalOtHours > rules.overtimeWarnHours + 1e-9) tags.push("over-cap");
  if (employee.missingPunchCount > 0) tags.push("missing-punch");
  return {
    employee,
    name: employee.name || "未命名",
    department: employee.department || "未分部门",
    base,
    hourly,
    dailyWage,
    workHours: buckets.work,
    restHours: buckets.rest,
    statutoryHours: buckets.statutory,
    totalOtHours,
    recognizedStatutoryHours: recognized,
    missedStatutoryHours,
    pay150,
    pay200,
    pay300,
    payable,
    savings: pay200,
    sickDeduct,
    personalDeduct,
    absenceDeduct,
    net: roundMoney(payable - absenceDeduct),
    sickFloorApplied,
    tags,
  };
}

function sumMoney(rows: PayRow[], pick: (row: PayRow) => number): number {
  return roundMoney(rows.reduce((total, row) => total + pick(row), 0));
}

function namesOf(rows: PayRow[]): string[] {
  return [...rows]
    .sort((left, right) => left.employee.id.localeCompare(right.employee.id, "zh-CN"))
    .map((row) => row.name);
}

function departmentBars(rows: PayRow[]): DeptBar[] {
  const map = new Map<string, DeptBar>();
  for (const row of rows) {
    const current = map.get(row.department) ?? {
      department: row.department,
      pay150: 0,
      pay200: 0,
      pay300: 0,
      cashAll: 0,
      cashComp: 0,
    };
    current.pay150 = roundMoney(current.pay150 + row.pay150);
    current.pay200 = roundMoney(current.pay200 + row.pay200);
    current.pay300 = roundMoney(current.pay300 + row.pay300);
    current.cashAll = roundMoney(current.pay150 + current.pay200 + current.pay300);
    current.cashComp = roundMoney(current.pay150 + current.pay300);
    map.set(row.department, current);
  }
  return [...map.values()].sort((left, right) => {
    const leftIndex = DEPARTMENT_ORDER.indexOf(left.department);
    const rightIndex = DEPARTMENT_ORDER.indexOf(right.department);
    const leftRank = leftIndex === -1 ? 99 : leftIndex;
    const rightRank = rightIndex === -1 ? 99 : rightIndex;
    if (leftRank !== rightRank) return leftRank - rightRank;
    return left.department.localeCompare(right.department, "zh-CN");
  });
}

export function summarize(employees: Employee[], rules: Rules, payMode: PayMode): Summary {
  const rows = sortRows(employees.map((employee) => calculateRow(employee, rules, payMode)));
  const missedRows = rows.filter((row) => row.tags.includes("missed-triple"));
  const overRows = rows.filter((row) => row.tags.includes("over-cap"));
  const punchRows = rows.filter((row) => row.tags.includes("missing-punch"));
  const anomalyRows = rows.filter((row) => row.tags.includes("missed-triple") || row.tags.includes("over-cap"));
  const springWording = usesSpringWording(employees);
  const pay150 = sumMoney(rows, (row) => row.pay150);
  const pay200 = sumMoney(rows, (row) => row.pay200);
  const pay300 = sumMoney(rows, (row) => row.pay300);
  const payable = sumMoney(rows, (row) => row.payable);
  const savings = sumMoney(rows, (row) => row.savings);
  const absenceDeduct = sumMoney(rows, (row) => row.absenceDeduct);
  return {
    rows,
    headcount: rows.length,
    missedCount: missedRows.length,
    overCount: overRows.length,
    punchCount: punchRows.length,
    anomalyCount: anomalyRows.length,
    headline: buildHeadline(anomalyRows.length, missedRows.length, overRows.length, rules.overtimeWarnHours, springWording),
    pay150,
    pay200,
    pay300,
    payable,
    savings,
    absenceDeduct,
    net: roundMoney(payable - absenceDeduct),
    missedNames: namesOf(missedRows),
    overNames: namesOf(overRows),
    punchNames: namesOf(punchRows),
    departments: departmentBars(rows),
    springWording,
  };
}
