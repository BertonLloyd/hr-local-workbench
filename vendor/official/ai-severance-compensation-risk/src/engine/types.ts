export type ScenarioId =
  | "probation"
  | "misconduct"
  | "incompetent"
  | "medical"
  | "objective"
  | "layoff"
  | "mutual"
  | "resign"
  | "non_renewal";

export interface EmployeeInput {
  name: string;
  cityId: string;
  hireDate: string;
  leaveDate: string;
  avgWage: number;
  lastMonthPay: number;
  monthlySalary: number;
  unusedLeaveDays: number;
  contractSigned: boolean;
}

export interface ProtectedFlags {
  pregnancy: boolean;
  medicalPeriod: boolean;
  workInjury: boolean;
  nearRetirement: boolean;
  occupational: boolean;
}

export type WageScope = "city" | "province" | "inapplicable";

export interface CityRule {
  id: string;
  name: string;
  province: string;
  year: number;
  monthlyAverage: number;
  basis: string;
  sourceNote: string;
  /** city：该市或直辖市自己的公布数；province：暂用本省社平；inapplicable：港澳台，不用内地封顶。 */
  wageScope: WageScope;
}

export interface Rules {
  version: 1;
  payDays: number;
  unionIsRedLine: boolean;
  negotiateLowExtra: number;
  negotiateHighExtra: number;
  cities: CityRule[];
}

export type SocialPayMode = "actual" | "minimum" | "unpaid";
export type WorkTimeSystem = "standard" | "comprehensive" | "irregular";

/** 默认是合规缴纳、无加班、无私发、足额个税。空着的金额表示「没填」，不是 0 元差额。 */
export interface ExposureFacts {
  socialMode: SocialPayMode;
  socialGap: number | null;
  housingGap: number | null;
  weekdayHours: number | null;
  weekdayAmount: number | null;
  restdayHours: number | null;
  restdayAmount: number | null;
  restdayCompensated: boolean;
  holidayHours: number | null;
  holidayAmount: number | null;
  includeOvertimeInBase: boolean;
  privatePayTotal: number | null;
  taxShortfall: number | null;
  wageArrears: number | null;
  workTime: WorkTimeSystem;
  unilateralPayCut: boolean;
  nonCompete: boolean;
  nonCompeteAgreedMonthly: number | null;
  nonCompetePaidMonthly: number | null;
  nonCompeteShortMonths: number | null;
  depositAmount: number | null;
  documentWithheld: boolean;
}

export interface CalcInput {
  employee: EmployeeInput;
  scenarioId: ScenarioId;
  evidence: Record<string, boolean>;
  protectedFlags: ProtectedFlags;
  exposure: ExposureFacts;
  city: CityRule;
  payDays: number;
  unionIsRedLine: boolean;
  negotiateLowExtra: number;
  negotiateHighExtra: number;
}

export type Tone = "crimson" | "emerald" | "amber" | "navy";

export interface CostLine {
  id: string;
  label: string;
  amount: number;
  tone: Tone;
  note: string;
}

export interface CostParts {
  compensation: number;
  compensationLabel: string;
  plusOne: number;
  leave: number;
  doubleWage: number;
  backPay: number;
  total: number;
}

export interface MissingItem {
  id: string;
  label: string;
  level: "red" | "amber";
  remedy: string;
}

export interface NegotiationRange {
  lowExtra: number;
  highExtra: number;
  low: number;
  high: number;
  label: string;
}

export interface TenureView {
  years: number;
  months: number;
  days: number;
  n: number;
  completedMonths: number;
  text: string;
}

export interface CalcSuccess {
  ok: true;
  tenure: TenureView;
  capped: boolean;
  capLine: number;
  wageBase: number;
  payableMonths: number;
  nAmount: number;
  illegal: boolean;
  protectedBlocked: boolean;
  plusOneApplies: boolean;
  noticeGiven: boolean;
  doubleWageMonths: number;
  verdictTitle: string;
  verdictDetail: string;
  tone: Tone;
  risk: CostParts;
  compliant: CostParts;
  saved: number;
  riskLines: CostLine[];
  compliantLines: CostLine[];
  missing: MissingItem[];
  remedies: string[];
  negotiation: NegotiationRange;
  warnings: string[];
  formula: string;
  backPay: number;
  strategyNotes: string[];
}

export interface CalcFailure {
  ok: false;
  message: string;
}

export type CalcResult = CalcSuccess | CalcFailure;

export function emptyProtection(): ProtectedFlags {
  return {
    pregnancy: false,
    medicalPeriod: false,
    workInjury: false,
    nearRetirement: false,
    occupational: false,
  };
}

export function anyProtection(flags: ProtectedFlags): boolean {
  return flags.pregnancy || flags.medicalPeriod || flags.workInjury || flags.nearRetirement || flags.occupational;
}
