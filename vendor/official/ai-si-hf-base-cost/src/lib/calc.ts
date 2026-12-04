import { activeCity, DEPARTMENT_ORDER } from "./cities.ts";
import type {
  Badge,
  Calculation,
  CityParams,
  DepartmentCost,
  Employee,
  EmployeeResult,
  LineItem,
  LineKey,
  LineTotal,
  Rules,
  SideKind,
  Summary,
} from "../types.ts";

export function yuanCents(yuan: number): number {
  return Math.round(yuan * 100);
}

/** percent 为百分数，16 表示 16%。结果为分，四舍五入。 */
export function percentCents(baseYuan: number, percent: number): number {
  return Math.round(baseYuan * percent);
}

export function clampBase(wage: number, lower: number, upper: number): number {
  if (wage > upper) return upper;
  if (wage < lower) return lower;
  return wage;
}

export function sideKind(wage: number, oldBase: number, lower: number, upper: number): SideKind {
  if (wage > upper) return "cap";
  if (wage < lower) return "floor";
  const next = yuanCents(clampBase(wage, lower, upper));
  const old = yuanCents(oldBase);
  if (next > old) return "actual-up";
  if (next < old) return "actual-down";
  return "unchanged";
}

export function combineKind(si: SideKind, hf: SideKind): SideKind {
  if (si === "floor" || hf === "floor") return "floor";
  if (si === "cap" || hf === "cap") return "cap";
  if (si === "actual-up" || si === "actual-down") return si;
  if (hf === "actual-up" || hf === "actual-down") return hf;
  return "unchanged";
}

export function badgeOf(kind: SideKind): Badge {
  if (kind === "cap") return "触顶";
  if (kind === "floor") return "托底";
  if (kind === "unchanged") return "未变";
  return "据实";
}

export function kindLabel(kind: SideKind): string {
  if (kind === "cap") return "触顶封顶";
  if (kind === "floor") return "托底上调";
  if (kind === "actual-up") return "据实上调";
  if (kind === "actual-down") return "据实下调";
  return "基数未变";
}

export function explainKind(kind: SideKind): string {
  if (kind === "cap") return "上年度月均工资高于上限，核定基数按新上限封顶。";
  if (kind === "floor") return "上年度月均工资低于下限，核定基数按下限托底，属于强制增本。";
  if (kind === "actual-up") return "上年度月均工资落在上下限之间，按月均工资据实缴纳，相对原基数上调。";
  if (kind === "actual-down") return "上年度月均工资落在上下限之间，按月均工资据实缴纳，相对原基数下调。";
  return "核定基数与原基数相同，本次没有产生基数差额。";
}

function line(args: {
  key: LineKey;
  label: string;
  oldBase: number;
  newBase: number;
  erRate: number;
  eeRate: number;
  fixedEr: number;
  fixedEe: number;
}): LineItem {
  return {
    key: args.key,
    label: args.label,
    oldBase: args.oldBase,
    newBase: args.newBase,
    erRate: args.erRate,
    eeRate: args.eeRate,
    oldErCents: percentCents(args.oldBase, args.erRate) + yuanCents(args.fixedEr),
    newErCents: percentCents(args.newBase, args.erRate) + yuanCents(args.fixedEr),
    oldEeCents: percentCents(args.oldBase, args.eeRate) + yuanCents(args.fixedEe),
    newEeCents: percentCents(args.newBase, args.eeRate) + yuanCents(args.fixedEe),
  };
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function evaluateEmployee(employee: Employee, city: CityParams, retroMonths: Rules["retroMonths"]): EmployeeResult {
  const newSiBase = clampBase(employee.avgWage, city.siNewLower, city.siNewUpper);
  const newHfBase = clampBase(employee.avgWage, city.hfNewLower, city.hfNewUpper);
  const siKind = sideKind(employee.avgWage, employee.oldSiBase, city.siNewLower, city.siNewUpper);
  const hfKind = sideKind(employee.avgWage, employee.oldHfBase, city.hfNewLower, city.hfNewUpper);
  const chartKind = combineKind(siKind, hfKind);
  const lines: LineItem[] = [
    line({
      key: "pension",
      label: "养老保险",
      oldBase: employee.oldSiBase,
      newBase: newSiBase,
      erRate: city.pensionEr,
      eeRate: city.pensionEe,
      fixedEr: 0,
      fixedEe: 0,
    }),
    line({
      key: "medical",
      label: "医疗保险（含大病/生育）",
      oldBase: employee.oldSiBase,
      newBase: newSiBase,
      erRate: city.medicalEr,
      eeRate: city.medicalEe,
      fixedEr: city.criticalEr,
      fixedEe: city.criticalEe,
    }),
    line({
      key: "unemployment",
      label: "失业保险",
      oldBase: employee.oldSiBase,
      newBase: newSiBase,
      erRate: city.unempEr,
      eeRate: city.unempEe,
      fixedEr: 0,
      fixedEe: 0,
    }),
    line({
      key: "injury",
      label: "工伤保险",
      oldBase: employee.oldSiBase,
      newBase: newSiBase,
      erRate: city.injuryEr,
      eeRate: 0,
      fixedEr: 0,
      fixedEe: 0,
    }),
    line({
      key: "housing",
      label: "住房公积金",
      oldBase: employee.oldHfBase,
      newBase: newHfBase,
      erRate: city.hfEr,
      eeRate: city.hfEe,
      fixedEr: 0,
      fixedEe: 0,
    }),
  ];
  const oldErCents = sum(lines.map((item) => item.oldErCents));
  const newErCents = sum(lines.map((item) => item.newErCents));
  const oldEeCents = sum(lines.map((item) => item.oldEeCents));
  const newEeCents = sum(lines.map((item) => item.newEeCents));
  const erDeltaCents = newErCents - oldErCents;
  const eeDeltaCents = newEeCents - oldEeCents;
  return {
    employee,
    newSiBase,
    newHfBase,
    siKind,
    hfKind,
    chartKind,
    badge: badgeOf(chartKind),
    baseChanged: yuanCents(newSiBase) !== yuanCents(employee.oldSiBase) || yuanCents(newHfBase) !== yuanCents(employee.oldHfBase),
    lines,
    oldErCents,
    newErCents,
    oldEeCents,
    newEeCents,
    erDeltaCents,
    eeDeltaCents,
    netPayDeltaCents: -eeDeltaCents,
    retroErCents: erDeltaCents * retroMonths,
    retroEeCents: eeDeltaCents * retroMonths,
  };
}

function emptySummary(retroMonths: Rules["retroMonths"]): Summary {
  return {
    total: 0,
    changed: 0,
    cap: 0,
    floor: 0,
    actualUp: 0,
    actualDown: 0,
    unchanged: 0,
    erDeltaCents: 0,
    annualErDeltaCents: 0,
    eeDeltaCents: 0,
    retroMonths,
    retroErCents: 0,
    retroEeCents: 0,
    retroTotalCents: 0,
  };
}

export function calculateAll(employees: Employee[], rules: Rules): Calculation {
  const city = activeCity(rules);
  const rows = employees.map((employee) => {
    const chosen = employee.cityId ? rules.cities.find((item) => item.id === employee.cityId) ?? city : city;
    return evaluateEmployee(employee, chosen, rules.retroMonths);
  });
  const summary = rows.reduce<Summary>((total, row) => {
    total.total += 1;
    if (row.baseChanged) total.changed += 1;
    if (row.chartKind === "cap") total.cap += 1;
    else if (row.chartKind === "floor") total.floor += 1;
    else if (row.chartKind === "actual-up") total.actualUp += 1;
    else if (row.chartKind === "actual-down") total.actualDown += 1;
    else total.unchanged += 1;
    total.erDeltaCents += row.erDeltaCents;
    total.eeDeltaCents += row.eeDeltaCents;
    total.retroErCents += row.retroErCents;
    total.retroEeCents += row.retroEeCents;
    return total;
  }, emptySummary(rules.retroMonths));
  summary.annualErDeltaCents = summary.erDeltaCents * 12;
  summary.retroTotalCents = summary.retroErCents + summary.retroEeCents;

  const deptMap = new Map<string, DepartmentCost>();
  for (const row of rows) {
    const name = row.employee.department || "未填部门";
    const current = deptMap.get(name) ?? {
      department: name,
      headcount: 0,
      oldErCents: 0,
      newErCents: 0,
      erDeltaCents: 0,
      annualErCents: 0,
      retroErCents: 0,
      retroEeCents: 0,
    };
    current.headcount += 1;
    current.oldErCents += row.oldErCents;
    current.newErCents += row.newErCents;
    current.erDeltaCents += row.erDeltaCents;
    current.retroErCents += row.retroErCents;
    current.retroEeCents += row.retroEeCents;
    deptMap.set(name, current);
  }
  const departments = [...deptMap.values()]
    .map((item) => ({ ...item, annualErCents: item.erDeltaCents * 12 }))
    .sort((a, b) => {
      const ai = DEPARTMENT_ORDER.indexOf(a.department);
      const bi = DEPARTMENT_ORDER.indexOf(b.department);
      const ao = ai === -1 ? 99 : ai;
      const bo = bi === -1 ? 99 : bi;
      if (ao !== bo) return ao - bo;
      return a.department.localeCompare(b.department, "zh-CN");
    });

  const lineSeed: LineTotal[] = [
    { key: "pension", label: "养老保险", oldErCents: 0, newErCents: 0, erDeltaCents: 0, oldEeCents: 0, newEeCents: 0, eeDeltaCents: 0 },
    { key: "medical", label: "医疗保险（含大病/生育）", oldErCents: 0, newErCents: 0, erDeltaCents: 0, oldEeCents: 0, newEeCents: 0, eeDeltaCents: 0 },
    { key: "unemployment", label: "失业保险", oldErCents: 0, newErCents: 0, erDeltaCents: 0, oldEeCents: 0, newEeCents: 0, eeDeltaCents: 0 },
    { key: "injury", label: "工伤保险", oldErCents: 0, newErCents: 0, erDeltaCents: 0, oldEeCents: 0, newEeCents: 0, eeDeltaCents: 0 },
    { key: "housing", label: "住房公积金", oldErCents: 0, newErCents: 0, erDeltaCents: 0, oldEeCents: 0, newEeCents: 0, eeDeltaCents: 0 },
  ];
  for (const row of rows) {
    row.lines.forEach((item, index) => {
      const bucket = lineSeed[index]!;
      bucket.oldErCents += item.oldErCents;
      bucket.newErCents += item.newErCents;
      bucket.oldEeCents += item.oldEeCents;
      bucket.newEeCents += item.newEeCents;
    });
  }
  for (const item of lineSeed) {
    item.erDeltaCents = item.newErCents - item.oldErCents;
    item.eeDeltaCents = item.newEeCents - item.oldEeCents;
  }

  return { rows, summary, departments, lines: lineSeed };
}

export function adjustmentSentence(summary: Summary): string {
  return `${summary.total} 人中 ${summary.changed} 人基数变动｜${summary.cap} 人触顶、${summary.floor} 人被迫托底`;
}

export function passesDropFilter(netPayDeltaCents: number): boolean {
  return netPayDeltaCents < -20000;
}
