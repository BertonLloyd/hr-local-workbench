export const DEMO_DEPARTMENTS = ["销售部", "研发部", "交付部", "市场部", "职能部"] as const;

export type LeaveType = "主动" | "被动";
export type LedgerSource = "demo" | "import";
export type TurnoverBasis = "期末在职人数法" | "期初期末平均人数法";
export type Grain = "年" | "半年" | "季" | "月";
export type Light = "健康" | "关注" | "预警";
export type DepartmentFilter = "全公司" | string;

export interface PersonMonth {
  month: number;
  base: number;
  social: number;
  bonus: number;
  welfare: number;
  recruit: number;
  training: number;
  outsource: number;
  output: number;
  hired: boolean;
  cycleDays: number | null;
}

export interface Employee {
  id: string;
  name: string;
  department: string;
  role: string;
  hireDate: string;
  leaveDate: string | null;
  leaveType: LeaveType | null;
  leaveReason: string | null;
  core: boolean;
  coreRole: boolean;
  months: PersonMonth[];
}

export interface RecruitDemand {
  department: string;
  month: number;
  demand: number;
}

export interface Ledger {
  year: number;
  source: LedgerSource;
  employees: Employee[];
  staffing: Record<string, number>;
  recruitDemand: RecruitDemand[];
}

export interface TenureBucket {
  id: string;
  label: string;
  startMonth: number;
  endMonth: number | null;
}

export interface CostItems {
  base: boolean;
  social: boolean;
  bonus: boolean;
  welfare: boolean;
  recruit: boolean;
  training: boolean;
  outsource: boolean;
}

export interface Thresholds {
  turnoverWarning: number;
  turnoverRed: number;
  laborCostRed: number;
  cycleWarning: number;
  cycleRed: number;
  productivityTarget: number;
}

export interface Brand {
  companyName: string;
  reportTitle: string;
  subtitle: string;
  presenter: string;
  footerNote: string;
}

export interface Rules {
  thresholds: Thresholds;
  turnoverBasis: TurnoverBasis;
  costItems: CostItems;
  tenureBuckets: TenureBucket[];
  brand: Brand;
}

export interface ViewQuery {
  department: DepartmentFilter;
  grain: Grain;
  quarter: 1 | 2 | 3 | 4;
  month: number;
  half?: 1 | 2;
}

export interface BucketForm {
  id: string;
  label: string;
  startText: string;
  endText: string;
}

export interface RulesForm {
  thresholds: Record<keyof Thresholds, string>;
  turnoverBasis: TurnoverBasis;
  costItems: CostItems;
  tenureBuckets: BucketForm[];
  brand: Brand;
}

export const DEFAULT_VIEW: ViewQuery = {
  department: "全公司",
  grain: "年",
  quarter: 3,
  month: 1,
  half: 1,
};

export const COST_ITEM_LABELS: { key: keyof CostItems; label: string }[] = [
  { key: "base", label: "基本工资" },
  { key: "social", label: "企业五险一金" },
  { key: "bonus", label: "奖金" },
  { key: "welfare", label: "福利" },
  { key: "outsource", label: "外包/劳务费" },
];

export const RECRUIT_TRAIN_LABEL = "招聘培训费";

export const THRESHOLD_FIELDS: {
  key: keyof Thresholds;
  label: string;
  kind: "rate" | "days" | "target";
  hint: string;
}[] = [
  { key: "turnoverWarning", label: "主动离职率关注线", kind: "rate", hint: "达到后亮琥珀，单位是百分数" },
  { key: "turnoverRed", label: "部门主动离职率红线", kind: "rate", hint: "达到后亮朱红，单位是百分数" },
  { key: "laborCostRed", label: "人工成本率健康红线", kind: "rate", hint: "低于这条线视为健康，单位是百分数" },
  { key: "cycleWarning", label: "招聘周期关注线", kind: "days", hint: "单位是天，可大于 100" },
  { key: "cycleRed", label: "招聘周期红线", kind: "days", hint: "单位是天，可大于 100" },
  { key: "productivityTarget", label: "人均产值提升目标", kind: "target", hint: "单位是百分数，12.4 表示提升 12.4%" },
];
