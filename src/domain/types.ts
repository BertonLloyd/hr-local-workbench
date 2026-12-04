export const SCHEMA_VERSION = "1.0.0";
export const PRODUCT_NAME = "hr-local-workbench";

export type EmployeeStatus = "pending_onboard" | "probation" | "active" | "resigned";
export type ContractType = "fixed" | "open_ended" | "task" | "none";
export type LockState = "draft" | "locked";
export type EventStatus = "draft" | "confirmed" | "rejected";
export type CandidateStatus =
  | "screening"
  | "pending_onboard"
  | "onboarded"
  | "withdrawn"
  | "rejected";
export type HistoryChangeType =
  | "hire"
  | "regularize"
  | "transfer"
  | "salary"
  | "manager"
  | "level"
  | "dept"
  | "city"
  | "entity"
  | "leave";
export type HolidayKind = "triple" | "rest" | "makeup";

export interface ProtectionFlags {
  pregnancy: boolean;
  maternity: boolean;
  lactation: boolean;
  medical_period: boolean;
  work_injury: boolean;
  long_service_near_retire: boolean;
  /** 陪产假。旧数据可缺，按未标记处理。 */
  paternity?: boolean;
  /** 育儿假。旧数据可缺，按未标记处理。 */
  parental?: boolean;
}

export interface CityConfig {
  city_code: string;
  city_name: string;
  example_only: true;
  disclaimer: string;
  min_wage_monthly: number;
  si_base_floor: number;
  si_base_cap: number;
  hf_base_floor: number;
  hf_base_cap: number;
  average_wage_monthly: number;
  triple_average_cap: number;
  pension_er: number;
  pension_ee: number;
  medical_er: number;
  medical_ee: number;
  unemployment_er: number;
  unemployment_ee: number;
  injury_er: number;
  maternity_er: number;
  hf_er: number;
  hf_ee: number;
}

export interface HolidayMark {
  date: string;
  name: string;
  kind: HolidayKind;
}

export interface TaxBracket {
  level: number;
  amount_from: number;
  amount_to: number | null;
  rate: number;
  quick_deduction: number;
}

export interface BonusBlindZone {
  from_exclusive: number;
  to_inclusive: number;
  note: string;
}

export interface TaxTables {
  valid_through: "2027-12-31";
  standard_deduction_annual: number;
  comprehensive_annual: TaxBracket[];
  bonus_separate: TaxBracket[];
  bonus_blind_zones: BonusBlindZone[];
  policy_note: string;
}

export interface RulesGlobal {
  pay_days: number;
  work_hours_per_day: number;
  overtime_warn_hours: number;
  city_configs: CityConfig[];
  holiday_calendar: HolidayMark[];
  holiday_calendar_note: string;
  tax_brackets: TaxTables;
}

export interface LegalEntity {
  legal_entity_id: string;
  legal_entity_name: string;
}

export interface Department {
  dept_id: string;
  name: string;
  parent_dept_id: string | null;
  manager_emp_id: string | null;
  hc_plan: number;
  legal_entity_id: string;
}

export interface Position {
  position_id: string;
  name: string;
  sequence: string;
  job_level: string;
  dept_id: string | null;
}

export interface Employee {
  emp_id: string;
  candidate_id: string | null;
  name: string;
  legal_entity_id: string;
  legal_entity_name: string;
  dept_id: string;
  position_id: string;
  job_level: string;
  manager_emp_id: string | null;
  status: EmployeeStatus;
  employment_type: string;
  hire_date: string | null;
  planned_onboard_date: string | null;
  probation_end_date: string | null;
  regular_date: string | null;
  leave_date: string | null;
  leave_type: string | null;
  leave_risk_case_id: string | null;
  social_city_code: string;
  declared_si_base: number | null;
  declared_hf_base: number | null;
  monthly_salary: number | null;
  pay_months: number;
  contract_written_signed: boolean;
  contract_sign_date: string | null;
  contract_type: ContractType;
  contract_term_count: number;
  contract_start: string | null;
  contract_end: string | null;
  seniority_start: string | null;
  hc_occupied: boolean;
  protection: ProtectionFlags;
  performance_grade: string | null;
  performance_coef: number | null;
  nine_box: string | null;
  annual_bonus_planned: number | null;
  /** 首次参加工作日期。未填时年假不按 0 天估算。 */
  first_work_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalaryHistory {
  history_id: string;
  emp_id: string;
  effective_date: string;
  change_type: HistoryChangeType;
  dept_id: string;
  position_id: string;
  job_level: string;
  manager_emp_id: string | null;
  monthly_salary: number | null;
  legal_entity_id: string;
  social_city_code: string;
  reason: string;
  created_at: string;
}

export interface MonthlyAttendance {
  period: string;
  emp_id: string;
  legal_entity_id: string;
  status: LockState;
  work_days: number;
  overtime_hours: number;
  absence_days: number;
  holiday_triple_hours: number;
  locked_at: string | null;
  overtime_pay?: number;
  deduction_pay?: number;
}

export interface MonthlyPayroll {
  period: string;
  emp_id: string;
  legal_entity_id: string;
  status: LockState;
  social_city_code: string;
  gross_pay: number;
  net_pay: number;
  si_base: number;
  hf_base: number;
  employer_cost: number;
  locked_at: string | null;
  overtime_pay?: number;
  attendance_deduction?: number;
  deferred_bonus_payout?: number;
  base_pay?: number;
  ee_si_hf?: number;
  tax_withheld?: number;
  ytd_taxable_income?: number;
  ytd_tax_withheld?: number;
  special_additional?: number;
  personal_pension?: number;
  special_children?: number;
  special_education?: number;
  special_illness?: number;
  special_mortgage?: number;
  special_rent?: number;
  special_elder?: number;
  fluctuation_flag?: boolean;
}

export interface MonthlyBusiness {
  period: string;
  emp_id: string;
  legal_entity_id: string;
  status: LockState;
  output_value: number;
  note: string;
  locked_at: string | null;
}

export interface PendingPayout {
  payout_id: string;
  emp_id: string;
  legal_entity_id: string;
  amount: number;
  target_period: string;
  reason: string;
  source_event_id: string;
  status: "pending" | "applied";
  created_at: string;
}

export interface Candidate {
  candidate_id: string;
  name: string;
  legal_entity_id: string;
  legal_entity_name: string;
  dept_id: string;
  position_id: string;
  job_level: string;
  social_city_code: string;
  status: CandidateStatus;
  emp_id: string | null;
  planned_onboard_date: string | null;
  expected_monthly_salary: number | null;
  hc_occupied: boolean;
  ats_stage?: string | null;
  channel?: string | null;
  stage_at?: string | null;
  /** 简历初筛结论。绿灯才会把阶段记成初筛通过。 */
  screening_light?: string | null;
  /** 岗位评分卡写回的匹配说明，按候选人编号，不生成工号。 */
  scorecard_note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DomainEvent {
  event_id: string;
  event_type: string;
  status: EventStatus;
  source: string;
  emp_id: string | null;
  candidate_id: string | null;
  effective_date: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  confirmed_at: string | null;
  reject_reason: string | null;
}

export interface MasterData {
  rules_global: RulesGlobal;
  legal_entities: LegalEntity[];
  employees: Employee[];
  departments: Department[];
  positions: Position[];
  salary_history: SalaryHistory[];
  monthly_attendance: MonthlyAttendance[];
  monthly_payroll: MonthlyPayroll[];
  monthly_business: MonthlyBusiness[];
  pending_payouts: PendingPayout[];
  candidates: Candidate[];
  domain_events: DomainEvent[];
  leave_accounts: LeaveAccount[];
  comp_time: CompTimeEntry[];
  protection_records: ProtectionRecord[];
  salary_bands: SalaryBand[];
  merit_lines: MeritLine[];
  merit_budgets: MeritBudget[];
  recruiting_demands: RecruitingDemand[];
  assessments: AssessmentResult[];
  talent_syncs: TalentSync[];
  generated_documents: GeneratedDocument[];
  training_records: TrainingRecord[];
}

export interface LeaveAccount {
  emp_id: string;
  year: number;
  welfare_days: number;
  used_annual_days: number;
  sick_days: number;
}

export interface CompTimeEntry {
  entry_id: string;
  emp_id: string;
  hours: number;
  earned_on: string;
  expires_on: string;
  used_hours: number;
}

export interface ProtectionRecord {
  record_id: string;
  emp_id: string;
  kind: "pregnancy" | "maternity" | "lactation" | "paternity" | "parental";
  start_date: string;
  end_date: string;
  days: number;
}

export interface SalaryBand {
  band_id: string;
  position_id: string;
  job_level: string;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export interface MeritLine {
  line_id: string;
  emp_id: string;
  effective_date: string;
  suggested_ratio: number;
  approved_ratio: number;
  status: "draft" | "confirmed";
}

export interface MeritBudget {
  dept_id: string;
  year: number;
  pool: number;
}

export interface RecruitingDemand {
  demand_id: string;
  dept_id: string;
  position_id: string;
  opened_on: string;
  hc_gap: number;
  channel: string;
  channel_cost: number;
}

export interface AssessmentResult {
  result_id: string;
  candidate_id: string;
  assessed_at: string;
  status: "draft" | "confirmed";
  instrument: string;
  openness: number;
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  neuroticism: number;
  summary: string;
}

export interface TalentSync {
  sync_id: string;
  emp_id: string;
  nine_box: string;
  performance_ref: string | null;
  status: "draft" | "confirmed";
  synced_at: string;
}

export type DocumentKind = "offer_terms" | "pip" | "warning" | "mutual";

export interface GeneratedDocument {
  document_id: string;
  emp_id: string;
  doc_kind: DocumentKind;
  title: string;
  generated_at: string;
  fields: Record<string, string>;
  missing_evidence: string[];
}

export interface TrainingRecord {
  training_id: string;
  emp_id: string;
  title: string;
  signed_on: string;
  train_start: string;
  train_end: string;
  service_start: string;
  service_end: string;
  fee: number;
  kind: "special";
}

export interface MigrationPack {
  schema_version: string;
  product: typeof PRODUCT_NAME;
  exported_at: string;
  checksum: string;
  layers: MasterData;
}

export interface DraftInput {
  event_id?: string;
  event_type: string;
  status: EventStatus;
  source: string;
  emp_id?: string | null;
  candidate_id?: string | null;
  effective_date?: string | null;
  payload?: Record<string, unknown>;
}

export interface CommitResult {
  applied: boolean;
  event: DomainEvent;
  master: MasterData;
  message: string;
}

export interface SnapshotMeta {
  snapshot_id: string;
  label: string;
  created_at: string;
}

export interface SnapshotRecord extends SnapshotMeta {
  layers: MasterData;
}

export class WorkspaceRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceRejected";
  }
}

export const LAYER_KEYS = [
  "rules_global",
  "legal_entities",
  "employees",
  "departments",
  "positions",
  "salary_history",
  "monthly_attendance",
  "monthly_payroll",
  "monthly_business",
  "pending_payouts",
  "candidates",
  "domain_events",
  "leave_accounts",
  "comp_time",
  "protection_records",
  "salary_bands",
  "merit_lines",
  "merit_budgets",
  "recruiting_demands",
  "assessments",
  "talent_syncs",
  "generated_documents",
  "training_records",
] as const;

export const PHASE3_LAYER_KEYS = [
  "leave_accounts",
  "comp_time",
  "protection_records",
  "salary_bands",
  "merit_lines",
  "merit_budgets",
  "recruiting_demands",
  "assessments",
  "talent_syncs",
  "generated_documents",
  "training_records",
] as const;

export type LayerKey = (typeof LAYER_KEYS)[number];
