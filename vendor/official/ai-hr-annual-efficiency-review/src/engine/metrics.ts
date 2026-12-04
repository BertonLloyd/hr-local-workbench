import { employedOn, iso, lastDay, QUARTER_NAME, tenureMonths } from "./calendar";
import { bucketOf } from "./rules";
import type {
  CostItems,
  DepartmentFilter,
  Employee,
  Ledger,
  Light,
  PersonMonth,
  Rules,
  ViewQuery,
} from "./types";

export interface CostBreakdown {
  base: number;
  social: number;
  bonus: number;
  welfare: number;
  recruit: number;
  training: number;
  outsource: number;
  included: number;
  output: number;
}

export interface TenureStat {
  id: string;
  label: string;
  opening: number;
  voluntary: number;
  rate: number | null;
}

export interface MonthPoint {
  month: number;
  output: number;
  laborCost: number;
  headcount: number;
  perCapita: number | null;
  voluntary: number;
  opening: number;
  closing: number;
  voluntaryRate: number | null;
  avgCycleDays: number | null;
  laborCostRate: number | null;
}

export interface Snapshot {
  label: string;
  opening: number;
  closing: number;
  voluntary: number;
  passive: number;
  voluntaryRate: number | null;
  hires: number;
  avgCycleDays: number | null;
  output: number;
  laborCost: number;
  laborCostRate: number | null;
  perCapitaStart: number | null;
  perCapitaEnd: number | null;
  perCapitaLift: number | null;
  liftCaption: string;
  tenure: TenureStat[];
  tenureNow: { id: string; label: string; count: number }[];
  coreOpening: number;
  coreKept: number;
  coreLeft: number;
  staffingRate: number | null;
  staffingQuota: number;
  recruitDemand: number;
  monthly: MonthPoint[];
  breakdown: CostBreakdown;
}

export interface RateCell {
  department: string;
  quarter: 1 | 2 | 3 | 4;
  label: string;
  opening: number;
  closing: number;
  voluntary: number;
  rate: number | null;
  light: Light | null;
}

export interface CycleCell {
  department: string;
  days: number | null;
  hires: number;
  light: Light | null;
}

interface Period {
  start: string;
  end: string;
  months: number[];
  liftFrom: number;
  liftTo: number;
  label: string;
  liftCaption: string;
}

export function laborOf(month: PersonMonth, items: CostItems): number {
  let total = 0;
  if (items.base) total += month.base;
  if (items.social) total += month.social;
  if (items.bonus) total += month.bonus;
  if (items.welfare) total += month.welfare;
  if (items.recruit) total += month.recruit;
  if (items.training) total += month.training;
  if (items.outsource) total += month.outsource;
  return total;
}

export function turnoverRate(
  voluntary: number,
  opening: number,
  closing: number,
  basis: Rules["turnoverBasis"],
): number | null {
  if (basis === "期末在职人数法") {
    if (closing <= 0) return null;
    return voluntary / closing;
  }
  const average = (opening + closing) / 2;
  if (average <= 0) return null;
  return voluntary / average;
}

export function turnoverLight(rate: number | null, rules: Rules): Light | null {
  if (rate === null) return null;
  const point = rate * 100;
  if (point >= rules.thresholds.turnoverRed) return "预警";
  if (point >= rules.thresholds.turnoverWarning) return "关注";
  return "健康";
}

export function costLight(rate: number | null, rules: Rules): Light | null {
  if (rate === null) return null;
  const point = rate * 100;
  if (point >= rules.thresholds.laborCostRed) return "预警";
  return "健康";
}

export function cycleLight(days: number | null, rules: Rules): Light | null {
  if (days === null) return null;
  if (days >= rules.thresholds.cycleRed) return "预警";
  if (days >= rules.thresholds.cycleWarning) return "关注";
  return "健康";
}

export function liftLight(lift: number | null, rules: Rules): Light | null {
  if (lift === null) return null;
  const point = lift * 100;
  if (point >= rules.thresholds.productivityTarget) return "健康";
  if (point >= 0) return "关注";
  return "预警";
}

export function listDepartments(ledger: Ledger): string[] {
  const present = new Set(ledger.employees.map((employee) => employee.department));
  const preferred = ["销售部", "研发部", "交付部", "市场部", "职能部"].filter((name) =>
    present.has(name),
  );
  const rest = [...present]
    .filter((name) => !preferred.includes(name))
    .sort((a, b) => a.localeCompare(b, "zh-CN"));
  return [...preferred, ...rest];
}

export function resolvePeriod(year: number, view: ViewQuery): Period {
  if (view.grain === "年") {
    return {
      start: iso(year, 1, 1),
      end: `${year}-12-31`,
      months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      liftFrom: 1,
      liftTo: 12,
      label: `${year}年全年`,
      liftCaption: "12月较1月",
    };
  }
  if (view.grain === "半年") {
    const startMonth = view.half === 2 ? 7 : 1;
    const months = [0, 1, 2, 3, 4, 5].map((offset) => startMonth + offset);
    return {
      start: iso(year, startMonth, 1),
      end: lastDay(year, months[5]),
      months,
      liftFrom: months[0],
      liftTo: months[5],
      label: `${year}年${view.half === 2 ? "下半年" : "上半年"}`,
      liftCaption: "半年末较半年初",
    };
  }
  if (view.grain === "季") {
    const startMonth = (view.quarter - 1) * 3 + 1;
    const months = [startMonth, startMonth + 1, startMonth + 2];
    return {
      start: iso(year, startMonth, 1),
      end: lastDay(year, months[2]),
      months,
      liftFrom: months[0],
      liftTo: months[2],
      label: `${year}年${QUARTER_NAME[view.quarter]}`,
      liftCaption: "季末较季初",
    };
  }
  return {
    start: iso(year, view.month, 1),
    end: lastDay(year, view.month),
    months: [view.month],
    liftFrom: view.month > 1 ? view.month - 1 : 0,
    liftTo: view.month,
    label: `${year}年${view.month}月`,
    liftCaption: view.month > 1 ? `较${view.month - 1}月` : "1月无上月可比",
  };
}

function peopleOf(ledger: Ledger, department: ViewQuery["department"]): Employee[] {
  if (department === "全公司") return ledger.employees;
  return ledger.employees.filter((employee) => employee.department === department);
}

function monthStats(people: Employee[], month: number): { output: number; headcount: number; perCapita: number | null } {
  let output = 0;
  let headcount = 0;
  for (const employee of people) {
    const record = employee.months.find((item) => item.month === month);
    if (!record) continue;
    output += record.output;
    headcount += 1;
  }
  return { output, headcount, perCapita: headcount > 0 ? output / headcount : null };
}

function emptyBreakdown(): CostBreakdown {
  return {
    base: 0,
    social: 0,
    bonus: 0,
    welfare: 0,
    recruit: 0,
    training: 0,
    outsource: 0,
    included: 0,
    output: 0,
  };
}

export function computeSnapshot(ledger: Ledger, rules: Rules, view: ViewQuery): Snapshot {
  const period = resolvePeriod(ledger.year, view);
  const people = peopleOf(ledger, view.department);
  const opening = people.filter((employee) =>
    employedOn(employee.hireDate, employee.leaveDate, period.start),
  ).length;
  const closing = people.filter((employee) =>
    employedOn(employee.hireDate, employee.leaveDate, period.end),
  ).length;
  const voluntaryPeople = people.filter(
    (employee) =>
      employee.leaveType === "主动" &&
      employee.leaveDate !== null &&
      employee.leaveDate >= period.start &&
      employee.leaveDate <= period.end,
  );
  const passive = people.filter(
    (employee) =>
      employee.leaveType === "被动" &&
      employee.leaveDate !== null &&
      employee.leaveDate >= period.start &&
      employee.leaveDate <= period.end,
  ).length;
  const breakdown = emptyBreakdown();
  let hires = 0;
  let cycleSum = 0;
  let cycleCount = 0;
  for (const employee of people) {
    for (const record of employee.months) {
      if (!period.months.includes(record.month)) continue;
      breakdown.output += record.output;
      breakdown.base += record.base;
      breakdown.social += record.social;
      breakdown.bonus += record.bonus;
      breakdown.welfare += record.welfare;
      breakdown.recruit += record.recruit;
      breakdown.training += record.training;
      breakdown.outsource += record.outsource;
      breakdown.included += laborOf(record, rules.costItems);
      if (record.hired) {
        hires += 1;
        if (record.cycleDays !== null) {
          cycleSum += record.cycleDays;
          cycleCount += 1;
        }
      }
    }
  }
  const start = period.liftFrom >= 1 ? monthStats(people, period.liftFrom) : null;
  const end = monthStats(people, period.liftTo);
  const perCapitaLift =
    start && start.perCapita && end.perCapita
      ? (end.perCapita - start.perCapita) / start.perCapita
      : null;
  const tenure = rules.tenureBuckets.map((bucket) => ({
    id: bucket.id,
    label: bucket.label,
    opening: 0,
    voluntary: 0,
    rate: null as number | null,
  }));
  const tenureIndex = new Map(tenure.map((item) => [item.id, item]));
  for (const employee of people) {
    if (employedOn(employee.hireDate, employee.leaveDate, period.start)) {
      const bucket = bucketOf(tenureMonths(employee.hireDate, period.start), rules.tenureBuckets);
      const stat = bucket ? tenureIndex.get(bucket.id) : undefined;
      if (stat) stat.opening += 1;
    }
  }
  for (const employee of voluntaryPeople) {
    if (!employee.leaveDate) continue;
    const bucket = bucketOf(tenureMonths(employee.hireDate, employee.leaveDate), rules.tenureBuckets);
    const stat = bucket ? tenureIndex.get(bucket.id) : undefined;
    if (stat) stat.voluntary += 1;
  }
  for (const stat of tenure) {
    stat.rate = stat.opening > 0 ? stat.voluntary / stat.opening : null;
  }
  const monthly = period.months.map((month) => {
    const startDay = iso(ledger.year, month, 1);
    const endDay = lastDay(ledger.year, month);
    const monthOpening = people.filter((employee) =>
      employedOn(employee.hireDate, employee.leaveDate, startDay),
    ).length;
    const monthClosing = people.filter((employee) =>
      employedOn(employee.hireDate, employee.leaveDate, endDay),
    ).length;
    const monthVoluntary = people.filter(
      (employee) =>
        employee.leaveType === "主动" &&
        employee.leaveDate !== null &&
        employee.leaveDate >= startDay &&
        employee.leaveDate <= endDay,
    ).length;
    const stats = monthStats(people, month);
    let laborCost = 0;
    let monthCycleSum = 0;
    let monthCycleCount = 0;
    for (const employee of people) {
      const record = employee.months.find((item) => item.month === month);
      if (!record) continue;
      laborCost += laborOf(record, rules.costItems);
      if (record.hired && record.cycleDays !== null) {
        monthCycleSum += record.cycleDays;
        monthCycleCount += 1;
      }
    }
    return {
      month,
      output: stats.output,
      laborCost,
      headcount: stats.headcount,
      perCapita: stats.perCapita,
      voluntary: monthVoluntary,
      opening: monthOpening,
      closing: monthClosing,
      voluntaryRate: turnoverRate(monthVoluntary, monthOpening, monthClosing, rules.turnoverBasis),
      avgCycleDays: monthCycleCount > 0 ? monthCycleSum / monthCycleCount : null,
      laborCostRate: stats.output > 0 ? laborCost / stats.output : null,
    };
  });
  const tenureNow = rules.tenureBuckets.map((bucket) => ({
    id: bucket.id,
    label: bucket.label,
    count: 0,
  }));
  const tenureNowIndex = new Map(tenureNow.map((item) => [item.id, item]));
  let coreOpening = 0;
  let coreKept = 0;
  for (const employee of people) {
    const atEnd = employedOn(employee.hireDate, employee.leaveDate, period.end);
    if (atEnd) {
      const bucket = bucketOf(tenureMonths(employee.hireDate, period.end), rules.tenureBuckets);
      const stat = bucket ? tenureNowIndex.get(bucket.id) : undefined;
      if (stat) stat.count += 1;
    }
    if (employee.coreRole && employedOn(employee.hireDate, employee.leaveDate, period.start)) {
      coreOpening += 1;
      if (atEnd) coreKept += 1;
    }
  }
  const quota = staffingQuota(ledger, view.department);
  const demand = recruitDemandOf(ledger, view, period.months);
  return {
    label: period.label,
    opening,
    closing,
    voluntary: voluntaryPeople.length,
    passive,
    voluntaryRate: turnoverRate(voluntaryPeople.length, opening, closing, rules.turnoverBasis),
    hires,
    avgCycleDays: cycleCount > 0 ? cycleSum / cycleCount : null,
    output: breakdown.output,
    laborCost: breakdown.included,
    laborCostRate: breakdown.output > 0 ? breakdown.included / breakdown.output : null,
    perCapitaStart: start?.perCapita ?? null,
    perCapitaEnd: end.perCapita,
    perCapitaLift,
    liftCaption: period.liftCaption,
    tenure,
    tenureNow,
    coreOpening,
    coreKept,
    coreLeft: coreOpening - coreKept,
    staffingRate: quota > 0 ? closing / quota : null,
    staffingQuota: quota,
    recruitDemand: demand,
    monthly,
    breakdown,
  };
}

export function staffingQuota(ledger: Ledger, department: DepartmentFilter): number {
  const plan = ledger.staffing ?? {};
  if (department === "全公司") return Object.values(plan).reduce((sum, value) => sum + value, 0);
  return plan[department] ?? 0;
}

export function recruitDemandOf(ledger: Ledger, view: ViewQuery, months: number[]): number {
  const rows = ledger.recruitDemand ?? [];
  return rows
    .filter(
      (row) =>
        months.includes(row.month) && (view.department === "全公司" || row.department === view.department),
    )
    .reduce((sum, row) => sum + row.demand, 0);
}

export interface DeptRank {
  department: string;
  rate: number | null;
  light: Light | null;
  voluntary: number;
  closing: number;
  topReason: string | null;
  topReasonShare: number | null;
  peakLabel: string | null;
  peakRate: number | null;
}

export function departmentRanks(ledger: Ledger, rules: Rules, view: ViewQuery): DeptRank[] {
  const departments = view.department === "全公司" ? listDepartments(ledger) : [view.department];
  const period = resolvePeriod(ledger.year, view);
  const peaks = quarterlyTurnover(ledger, rules, view);
  return departments
    .map((department) => {
      const snapshot = computeSnapshot(ledger, rules, { ...view, department });
      const reasons = new Map<string, number>();
      for (const employee of ledger.employees) {
        if (employee.department !== department) continue;
        if (employee.leaveType !== "主动" || !employee.leaveDate) continue;
        if (employee.leaveDate < period.start || employee.leaveDate > period.end) continue;
        const reason = employee.leaveReason || "未填主因";
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
      }
      let topReason: string | null = null;
      let topCount = 0;
      for (const [reason, count] of reasons) {
        if (count > topCount) {
          topReason = reason;
          topCount = count;
        }
      }
      const peak = peaks
        .filter((cell) => cell.department === department && cell.rate !== null)
        .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
      return {
        department,
        rate: snapshot.voluntaryRate,
        light: turnoverLight(snapshot.voluntaryRate, rules),
        voluntary: snapshot.voluntary,
        closing: snapshot.closing,
        topReason: topCount > 0 ? topReason : null,
        topReasonShare: snapshot.voluntary > 0 ? topCount / snapshot.voluntary : null,
        peakLabel: peak && peak.label !== snapshot.label ? peak.label : null,
        peakRate: peak?.rate ?? null,
      };
    })
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
}

export function quarterlyTurnover(ledger: Ledger, rules: Rules, view: ViewQuery): RateCell[] {
  const departments =
    view.department === "全公司" ? listDepartments(ledger) : [view.department];
  const quarters: (1 | 2 | 3 | 4)[] =
    view.grain === "季"
      ? [view.quarter]
      : view.grain === "月"
        ? []
        : view.grain === "半年"
          ? view.half === 2
            ? [3, 4]
            : [1, 2]
          : [1, 2, 3, 4];
  const cells: RateCell[] = [];
  if (view.grain === "月") {
    for (const department of departments) {
      const snapshot = computeSnapshot(ledger, rules, { ...view, department });
      cells.push({
        department,
        quarter: view.quarter,
        label: `${view.month}月`,
        opening: snapshot.opening,
        closing: snapshot.closing,
        voluntary: snapshot.voluntary,
        rate: snapshot.voluntaryRate,
        light: turnoverLight(snapshot.voluntaryRate, rules),
      });
    }
    return cells;
  }
  for (const department of departments) {
    for (const quarter of quarters) {
      const snapshot = computeSnapshot(ledger, rules, {
        department,
        grain: "季",
        quarter,
        month: 1,
      });
      cells.push({
        department,
        quarter,
        label: QUARTER_NAME[quarter],
        opening: snapshot.opening,
        closing: snapshot.closing,
        voluntary: snapshot.voluntary,
        rate: snapshot.voluntaryRate,
        light: turnoverLight(snapshot.voluntaryRate, rules),
      });
    }
  }
  return cells;
}

export function departmentCycles(ledger: Ledger, rules: Rules, view: ViewQuery): CycleCell[] {
  const departments =
    view.department === "全公司" ? listDepartments(ledger) : [view.department];
  return departments.map((department) => {
    const snapshot = computeSnapshot(ledger, rules, { ...view, department });
    return {
      department,
      days: snapshot.avgCycleDays,
      hires: snapshot.hires,
      light: cycleLight(snapshot.avgCycleDays, rules),
    };
  });
}

export function keptRows<T>(rows: T[], visible: (row: T) => boolean): { all: T[]; visible: T[] } {
  return { all: rows, visible: rows.filter(visible) };
}

export function updateById<T extends { id: string }>(
  rows: T[],
  id: string,
  patch: (row: T) => T,
): T[] {
  let found = false;
  const next = rows.map((row) => {
    if (row.id !== id) return row;
    found = true;
    return patch(row);
  });
  if (!found) return rows;
  if (next.length !== rows.length) return rows;
  return next;
}

export function setHireCycle(employees: Employee[], id: string, cycle: number | null): Employee[] {
  return updateById(employees, id, (employee) => {
    let touched = false;
    const months = employee.months.map((record) => {
      if (!record.hired) return record;
      touched = true;
      return { ...record, cycleDays: cycle };
    });
    if (!touched) return employee;
    return { ...employee, months };
  });
}
