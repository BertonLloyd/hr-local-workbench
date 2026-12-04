export type BaseMode = "base" | "gross" | "net" | "custom";

export type PayMode = "cash" | "comp";

export type TagId = "missed-triple" | "over-cap" | "missing-punch";

export type DateKind = "triple" | "rest" | "makeup" | "normal";

export type DayBucket = "statutory" | "rest" | "work";

export interface DailyOt {
  date: string;
  hours: number;
}

export interface Employee {
  id: string;
  name: string;
  department: string;
  period: string;
  baseSalary: number;
  grossSalary: number;
  netSalary: number;
  customBase: number | null;
  /** 工资表已经认定的三薪小时。null 表示视同已全额认定。 */
  recognizedStatutoryHours: number | null;
  personalLeaveDays: number;
  sickLeaveDays: number;
  missingPunchCount: number;
  daily: DailyOt[];
  weekdayHours: number;
  restHours: number;
  statutoryHours: number;
}

export interface Rules {
  payDays: number;
  hoursPerDay: number;
  baseMode: BaseMode;
  customBase: number | null;
  /** 病假工资发放比例，0.8 表示发 80%。 */
  sickPayRatio: number;
  minimumWage: number;
  overtimeWarnHours: number;
  tripleDates: string[];
  publicRestDates: string[];
  makeupWorkDates: string[];
}

export interface PayRow {
  employee: Employee;
  name: string;
  department: string;
  base: number;
  hourly: number;
  dailyWage: number;
  workHours: number;
  restHours: number;
  statutoryHours: number;
  totalOtHours: number;
  recognizedStatutoryHours: number;
  missedStatutoryHours: number;
  pay150: number;
  pay200: number;
  pay300: number;
  payable: number;
  savings: number;
  sickDeduct: number;
  personalDeduct: number;
  absenceDeduct: number;
  net: number;
  sickFloorApplied: boolean;
  tags: TagId[];
}

export interface DeptBar {
  department: string;
  pay150: number;
  pay200: number;
  pay300: number;
  cashAll: number;
  cashComp: number;
}

export interface Summary {
  rows: PayRow[];
  headcount: number;
  missedCount: number;
  overCount: number;
  punchCount: number;
  anomalyCount: number;
  headline: string;
  pay150: number;
  pay200: number;
  pay300: number;
  payable: number;
  savings: number;
  absenceDeduct: number;
  net: number;
  missedNames: string[];
  overNames: string[];
  punchNames: string[];
  departments: DeptBar[];
  springWording: boolean;
}

export type RowFilter = "all" | "anomaly" | "triple";
