export type RetroMonths = 0 | 1 | 2 | 3;

export type CityParams = {
  id: string;
  name: string;
  sourceNote: string;
  siOldLower: number;
  siOldUpper: number;
  siNewLower: number;
  siNewUpper: number;
  hfOldLower: number;
  hfOldUpper: number;
  hfNewLower: number;
  hfNewUpper: number;
  pensionEr: number;
  pensionEe: number;
  medicalEr: number;
  medicalEe: number;
  criticalEr: number;
  criticalEe: number;
  unempEr: number;
  unempEe: number;
  injuryEr: number;
  hfEr: number;
  hfEe: number;
};

export type Rules = {
  version: 1;
  activeCityId: string;
  retroMonths: RetroMonths;
  cities: CityParams[];
};

export type Employee = {
  id: string;
  name: string;
  department: string;
  oldSiBase: number;
  oldHfBase: number;
  avgWage: number;
  /** 接入工作台后按工号带入的参保城市。缺省时仍用当前城市预设，不改变原测算。 */
  cityId?: string;
};

export type SideKind = "cap" | "floor" | "actual-up" | "actual-down" | "unchanged";

export type Badge = "触顶" | "托底" | "据实" | "未变";

export type LineKey = "pension" | "medical" | "unemployment" | "injury" | "housing";

export type LineItem = {
  key: LineKey;
  label: string;
  oldBase: number;
  newBase: number;
  erRate: number;
  eeRate: number;
  oldErCents: number;
  newErCents: number;
  oldEeCents: number;
  newEeCents: number;
};

export type EmployeeResult = {
  employee: Employee;
  newSiBase: number;
  newHfBase: number;
  siKind: SideKind;
  hfKind: SideKind;
  chartKind: SideKind;
  badge: Badge;
  baseChanged: boolean;
  lines: LineItem[];
  oldErCents: number;
  newErCents: number;
  oldEeCents: number;
  newEeCents: number;
  erDeltaCents: number;
  eeDeltaCents: number;
  netPayDeltaCents: number;
  retroErCents: number;
  retroEeCents: number;
};

export type Summary = {
  total: number;
  changed: number;
  cap: number;
  floor: number;
  actualUp: number;
  actualDown: number;
  unchanged: number;
  erDeltaCents: number;
  annualErDeltaCents: number;
  eeDeltaCents: number;
  retroMonths: RetroMonths;
  retroErCents: number;
  retroEeCents: number;
  retroTotalCents: number;
};

export type DepartmentCost = {
  department: string;
  headcount: number;
  oldErCents: number;
  newErCents: number;
  erDeltaCents: number;
  annualErCents: number;
  retroErCents: number;
  retroEeCents: number;
};

export type LineTotal = {
  key: LineKey;
  label: string;
  oldErCents: number;
  newErCents: number;
  erDeltaCents: number;
  oldEeCents: number;
  newEeCents: number;
  eeDeltaCents: number;
};

export type Calculation = {
  rows: EmployeeResult[];
  summary: Summary;
  departments: DepartmentCost[];
  lines: LineTotal[];
};
