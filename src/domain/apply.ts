import { isIsoDate, isPeriod, stamp } from "./dates";
import { ensureMasterShape } from "./defaults";
import { resolveOnboardSalary } from "./salary";
import { emptyProtection } from "./defaults";
import type {
  Candidate,
  DomainEvent,
  DraftInput,
  Employee,
  HistoryChangeType,
  MasterData,
  MonthlyAttendance,
  MonthlyBusiness,
  MonthlyPayroll,
  ProtectionFlags,
  SalaryHistory,
} from "./types";
import { WorkspaceRejected } from "./types";

const PROTECTION_LABELS: Array<[keyof ProtectionFlags, string]> = [
  ["pregnancy", "孕期"],
  ["maternity", "产期"],
  ["lactation", "哺乳期"],
  ["paternity", "陪产假"],
  ["parental", "育儿假"],
  ["medical_period", "医疗期"],
  ["work_injury", "工伤"],
  ["long_service_near_retire", "本单位满 15 年且距退休不足 5 年"],
];

export function protectionLabels(flags: ProtectionFlags): string[] {
  return PROTECTION_LABELS.filter(([key]) => flags[key]).map(([, label]) => label);
}

export function hasProtection(flags: ProtectionFlags): boolean {
  return protectionLabels(flags).length > 0;
}

function payloadOf(input: DraftInput): Record<string, unknown> {
  return input.payload ?? {};
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function mustDate(value: unknown, message: string): string {
  const date = text(value);
  if (!date || !isIsoDate(date)) throw new WorkspaceRejected(message);
  return date;
}

function nextSerial(existing: string[], prefix: string, width: number): string {
  let max = 0;
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  for (const value of existing) {
    const matched = pattern.exec(value);
    if (matched) max = Math.max(max, Number(matched[1]));
  }
  return `${prefix}${String(max + 1).padStart(width, "0")}`;
}

function nextEmpId(master: MasterData): string {
  return nextSerial([
    ...master.employees.map((employee) => employee.emp_id),
    ...master.salary_history.map((row) => row.emp_id),
    ...master.domain_events.map((event) => event.emp_id ?? ""),
    ...master.monthly_payroll.map((row) => row.emp_id),
    ...master.monthly_attendance.map((row) => row.emp_id),
    ...master.candidates.flatMap((candidate) => (candidate.emp_id ? [candidate.emp_id] : [])),
  ], "E", 5);
}

const GENERIC_ASSIGNMENT_REASON = "调岗、调薪或改汇报对象";

function assignmentReason(before: Employee, after: Employee, custom: string | null): string {
  const parts: string[] = [];
  if (before.monthly_salary !== after.monthly_salary) parts.push("调薪");
  if (before.dept_id !== after.dept_id) parts.push("调部门");
  if (before.position_id !== after.position_id) parts.push("调岗");
  if (before.job_level !== after.job_level) parts.push("调整职级");
  if (before.manager_emp_id !== after.manager_emp_id) parts.push("改汇报对象");
  if (before.social_city_code !== after.social_city_code) parts.push("改参保城市");
  if (before.legal_entity_id !== after.legal_entity_id) parts.push("改用工主体");
  const derived = parts.length ? parts.join("、") : "任职信息变更";
  if (custom && custom !== GENERIC_ASSIGNMENT_REASON) return custom;
  return derived;
}

function employeeOf(master: MasterData, empId: string | null | undefined): Employee {
  if (!empId) throw new WorkspaceRejected("缺少工号，不能按姓名写回。");
  const found = master.employees.find((employee) => employee.emp_id === empId);
  if (!found) throw new WorkspaceRejected(`找不到工号 ${empId}。`);
  return found;
}

function dayBefore(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function hasSalaryBefore(master: MasterData, empId: string, effective: string): boolean {
  return master.salary_history.some((row) => row.emp_id === empId && row.effective_date < effective && row.monthly_salary != null);
}

function rememberSalaryBeforeChange(master: MasterData, before: Employee, effective: string, now: string) {
  if (hasSalaryBefore(master, before.emp_id, effective)) return;
  const priorDate = before.hire_date && before.hire_date < effective ? before.hire_date : dayBefore(effective);
  appendHistory(master, before, priorDate, "hire", "入职时的月薪", now);
}

function appendHistory(master: MasterData, employee: Employee, effectiveDate: string, changeType: HistoryChangeType, reason: string, now: string) {
  const row: SalaryHistory = {
    history_id: nextSerial(master.salary_history.map((item) => item.history_id), "H", 6),
    emp_id: employee.emp_id,
    effective_date: effectiveDate,
    change_type: changeType,
    dept_id: employee.dept_id,
    position_id: employee.position_id,
    job_level: employee.job_level,
    manager_emp_id: employee.manager_emp_id,
    monthly_salary: employee.monthly_salary,
    legal_entity_id: employee.legal_entity_id,
    social_city_code: employee.social_city_code,
    reason,
    created_at: now,
  };
  master.salary_history.push(row);
}

function rejectSandboxPayrollWrite(master: MasterData, input: DraftInput, payload: Record<string, unknown>): string {
  const period = text(payload.period);
  const empId = input.emp_id ?? text(payload.emp_id);
  if (period && empId && isPeriod(period)) assertPayrollUnlocked(master, period, empId);
  throw new WorkspaceRejected("薪酬设计沙盘只记试算，不能写入月度工资。");
}

function assertPayrollUnlocked(master: MasterData, period: string, empId: string) {
  const existing = master.monthly_payroll.find((row) => row.period === period && row.emp_id === empId);
  if (existing?.status === "locked") {
    throw new WorkspaceRejected("已锁定的月度工资不能覆盖。薪酬试算也不能改写已锁定账期，纠偏只能记入次月补差。");
  }
}

function forbidSeveranceTouch(payload: Record<string, unknown>) {
  const blocked = ["severance_n_base", "n_base", "compensation_base", "average_gross_12m"];
  if (blocked.some((key) => key in payload)) {
    throw new WorkspaceRejected("调基不能改写经济补偿金 N 的基数。N 按离职前 12 个月应发均值计算。");
  }
}

function assignmentChangeType(before: Employee, after: Employee): HistoryChangeType {
  if (before.monthly_salary !== after.monthly_salary) return "salary";
  if (before.manager_emp_id !== after.manager_emp_id) return "manager";
  if (before.social_city_code !== after.social_city_code) return "city";
  if (before.dept_id !== after.dept_id) return "dept";
  if (before.job_level !== after.job_level) return "level";
  if (before.legal_entity_id !== after.legal_entity_id) return "entity";
  return "transfer";
}

export function applyConfirmed(master: MasterData, input: DraftInput, event: DomainEvent, now: string): string {
  ensureMasterShape(master);
  const payload = payloadOf(input);
  switch (input.event_type) {
    case "confirm_offer":
      return confirmOffer(master, payload, now);
    case "maintain_org":
      return maintainOrg(master, payload);
    case "withdraw_offer":
      return withdrawOffer(master, input, now);
    case "onboard":
      return onboard(master, input, payload, now);
    case "regularize":
      return regularize(master, input, payload, now);
    case "change_assignment":
      return changeAssignment(master, input, payload, now);
    case "reporting_line_change":
      return reportingLine(master, input, payload, now);
    case "resign":
      return resign(master, input, payload, now, false);
    case "terminate_employment":
    case "dismissal_writeback":
      return resign(master, input, payload, now, true);
    case "update_contract":
      return updateContract(master, input, payload, now);
    case "update_protection":
      return updateProtection(master, input, payload, now);
    case "save_rules":
      return saveRules(master, payload);
    case "clear_unfilled_salary":
      return clearUnfilledSalary(master, input, payload, now);
    case "payroll_batch_save":
      return savePayrollBatch(master, payload, now);
    case "payroll_lock_period":
      return lockPayrollPeriod(master, payload, now);
    case "payroll_import_history":
      return importPayrollHistory(master, payload, now);
    case "severance_conclusion":
      return "离职测算结论已确认保存。没有改花名册，也没有办理解除。要离职请到花名册由人工办理。";
    case "screening_conclusion":
      return applyScreening(master, input, payload, now);
    case "scorecard_conclusion":
      return applyScorecard(master, input, payload, now);
    case "efficiency_conclusion":
      return "结论已确认。试算和评估没有改写已锁定的月度工资。";
    case "payroll_sandbox_trial":
      return "结论已确认。没有写入未锁定的月度工资，也没有改写已锁定的月度工资。";
    case "planning_hc_update":
      return updateHeadcountPlan(master, payload);
    case "planning_conclusion":
      return "人力规划结论已确认。能对上部门名称的编制已更新，没有改月度工资。";
    case "leave_account_save":
      return saveLeaveAccount(master, payload);
    case "comp_time_grant":
      return grantCompTime(master, payload, now);
    case "protection_period_save":
      return saveProtectionPeriod(master, payload, now);
    case "protection_period_delete":
      return deleteProtectionPeriod(master, payload, now);
    case "profile_date_save":
      return saveProfileDate(master, payload, now);
    case "training_save":
      return saveTraining(master, payload);
    case "document_save":
      return saveDocument(master, payload, now);
    case "salary_band_save":
      return saveSalaryBand(master, payload);
    case "merit_budget_save":
      return saveMeritBudget(master, payload);
    case "merit_batch":
      return confirmMerit(master, input, payload, now);
    case "recruiting_demand_save":
      return saveDemand(master, payload);
    case "ats_advance":
      return advanceCandidate(master, payload, now);
    case "assessment_save":
      return saveAssessment(master, payload, now);
    case "talent_sync":
      return syncTalent(master, payload, now);
    case "si_base_adjust":
      return adjustBase(master, input, payload, now);
    case "performance_calibration":
      return calibrate(master, input, payload, now);
    case "org_flatten_suggestion":
      return flattenSuggestion(payload);
    case "payroll_upsert":
      return upsertPayroll(master, input, payload);
    case "payroll_sandbox_write":
      return rejectSandboxPayrollWrite(master, input, payload);
    case "attendance_upsert":
      return upsertAttendance(master, input, payload);
    case "business_upsert":
      return upsertBusiness(master, input, payload);
    case "bonus_optimization":
      return optimizeBonus(master, input, payload, event, now);
    default:
      throw new WorkspaceRejected(`本阶段不能处理「${input.event_type}」。`);
  }
}

function applyScreening(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const id = input.candidate_id ?? text(payload.candidate_id);
  const candidate = id ? master.candidates.find((item) => item.candidate_id === id) : undefined;
  if (!candidate) return "结论已确认。没有对上候选人编号，没有按姓名新建，也没有改已锁定的月度工资。";
  const light = String(payload.light ?? "");
  candidate.screening_light = light;
  const green = light === "green" || light === "绿灯";
  if (green && candidate.status !== "pending_onboard" && candidate.status !== "onboarded" && (!candidate.ats_stage || candidate.ats_stage === "screening")) {
    candidate.ats_stage = "screening_pass";
    candidate.status = "screening";
    candidate.stage_at = now;
  }
  candidate.updated_at = now;
  return green
    ? `${candidate.candidate_id} 初筛为绿灯，已记为初筛通过。此时还不能把测评当成已发，也没有生成工号。`
    : `${candidate.candidate_id} 初筛结论已记下。不是绿灯，不能发测评。没有改已锁定的月度工资。`;
}

function applyScorecard(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const id = input.candidate_id ?? text(payload.candidate_id);
  const candidate = id ? master.candidates.find((item) => item.candidate_id === id) : undefined;
  if (!candidate) return "结论已确认。试算和评估没有改写已锁定的月度工资。";
  const title = text(payload.title) ?? text(payload.note) ?? "岗位匹配";
  candidate.scorecard_note = title;
  if (candidate.ats_stage === "screening_pass" || candidate.ats_stage === "assessment_sent" || candidate.ats_stage === "interview") {
    candidate.ats_stage = "interview";
    candidate.stage_at = now;
  }
  candidate.updated_at = now;
  return `${candidate.candidate_id} 的岗位匹配已记下。没有生成工号，也没有改已锁定的月度工资。`;
}

function confirmOffer(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const existingId = text(payload.candidate_id);
  const existing = existingId ? master.candidates.find((item) => item.candidate_id === existingId) : undefined;
  if (existing) {
    existing.status = "pending_onboard";
    existing.hc_occupied = true;
    existing.ats_stage = "pending_onboard";
    existing.planned_onboard_date = text(payload.planned_onboard_date) ?? existing.planned_onboard_date;
    const offeredSalary = num(payload.expected_monthly_salary);
    if (offeredSalary != null && offeredSalary > 0) existing.expected_monthly_salary = offeredSalary;
    existing.updated_at = now;
    return `${existing.name} 已进入待入职，只占用编制，沿用候选人编号，尚未生成工号。`;
  }
  const name = text(payload.name);
  if (!name) throw new WorkspaceRejected("待入职人员需要姓名。");
  const candidate: Candidate = {
    candidate_id: text(payload.candidate_id) ?? nextSerial(master.candidates.map((item) => item.candidate_id), "C", 5),
    name,
    legal_entity_id: text(payload.legal_entity_id) ?? "",
    legal_entity_name: text(payload.legal_entity_name) ?? "",
    dept_id: text(payload.dept_id) ?? "",
    position_id: text(payload.position_id) ?? "",
    job_level: text(payload.job_level) ?? "",
    social_city_code: text(payload.social_city_code) ?? "",
    status: "pending_onboard",
    emp_id: null,
    planned_onboard_date: text(payload.planned_onboard_date),
    expected_monthly_salary: num(payload.expected_monthly_salary),
    hc_occupied: true,
    ats_stage: "pending_onboard",
    created_at: now,
    updated_at: now,
  };
  if (!candidate.legal_entity_id) throw new WorkspaceRejected("待入职需要用工主体。");
  if (master.candidates.some((item) => item.candidate_id === candidate.candidate_id)) {
    throw new WorkspaceRejected(`候选人编号 ${candidate.candidate_id} 已存在。`);
  }
  master.candidates.push(candidate);
  return `${name} 已进入待入职，只占用编制，尚未生成工号。`;
}

function withdrawOffer(master: MasterData, input: DraftInput, now: string): string {
  const empId = input.emp_id ?? text(payloadOf(input).emp_id);
  if (empId) {
    const employee = master.employees.find((item) => item.emp_id === empId);
    if (!employee || employee.status !== "pending_onboard") {
      throw new WorkspaceRejected("只能撤回仍在待入职的录用。");
    }
    master.employees = master.employees.filter((item) => item.emp_id !== empId);
    const linked = employee.candidate_id
      ? master.candidates.find((item) => item.candidate_id === employee.candidate_id)
      : undefined;
    if (linked && linked.status === "pending_onboard") {
      linked.status = "withdrawn";
      linked.hc_occupied = false;
      linked.emp_id = null;
      linked.updated_at = now;
    }
    return `${employee.name} 的录用已撤回，编制已释放。这不是离职。`;
  }
  const candidateId = input.candidate_id ?? text(payloadOf(input).candidate_id);
  const candidate = master.candidates.find((item) => item.candidate_id === candidateId);
  if (!candidate || candidate.status !== "pending_onboard") {
    throw new WorkspaceRejected("只能撤回仍在待入职的录用。");
  }
  candidate.status = "withdrawn";
  candidate.hc_occupied = false;
  candidate.updated_at = now;
  return `${candidate.name} 的录用已撤回，编制已释放。这不是离职。`;
}

function maintainOrg(master: MasterData, payload: Record<string, unknown>): string {
  const entityId = text(payload.legal_entity_id);
  const entityName = text(payload.legal_entity_name);
  if (!entityId || !entityName) throw new WorkspaceRejected("请填写用工主体编码和名称。");
  const existing = master.legal_entities.find((item) => item.legal_entity_id === entityId);
  if (existing) existing.legal_entity_name = entityName;
  else master.legal_entities.push({ legal_entity_id: entityId, legal_entity_name: entityName });
  const deptId = text(payload.dept_id);
  const deptName = text(payload.dept_name);
  if (deptId && deptName) {
    if (master.departments.some((item) => item.dept_id === deptId)) {
      throw new WorkspaceRejected(`部门编码 ${deptId} 已存在。`);
    }
    master.departments.push({
      dept_id: deptId,
      name: deptName,
      parent_dept_id: null,
      manager_emp_id: null,
      hc_plan: num(payload.hc_plan) ?? 0,
      legal_entity_id: entityId,
    });
  }
  const positionId = text(payload.position_id);
  const positionName = text(payload.position_name);
  if (positionId && positionName) {
    if (master.positions.some((item) => item.position_id === positionId)) {
      throw new WorkspaceRejected(`岗位编码 ${positionId} 已存在。`);
    }
    master.positions.push({
      position_id: positionId,
      name: positionName,
      sequence: text(payload.sequence) ?? "专业",
      job_level: text(payload.job_level) ?? "",
      dept_id: deptId,
    });
  }
  return "当前主数据里的用工主体、部门或岗位已保存。";
}

function bindCandidate(candidate: Candidate | undefined, empId: string, now: string) {
  if (!candidate) return;
  candidate.status = "onboarded";
  candidate.ats_stage = "onboarded";
  candidate.emp_id = empId;
  candidate.hc_occupied = false;
  candidate.updated_at = now;
}

function convertPendingEmployee(
  master: MasterData,
  employee: Employee,
  candidate: Candidate | undefined,
  payload: Record<string, unknown>,
  asStatus: "probation" | "active",
  hireDate: string,
  now: string,
): string {
  if (text(payload.name)) employee.name = text(payload.name)!;
  if (text(payload.legal_entity_id)) employee.legal_entity_id = text(payload.legal_entity_id)!;
  if (text(payload.legal_entity_name)) employee.legal_entity_name = text(payload.legal_entity_name)!;
  if (text(payload.dept_id)) employee.dept_id = text(payload.dept_id)!;
  if (text(payload.position_id)) employee.position_id = text(payload.position_id)!;
  if (text(payload.job_level)) employee.job_level = text(payload.job_level)!;
  if (text(payload.manager_emp_id)) employee.manager_emp_id = text(payload.manager_emp_id);
  if (text(payload.social_city_code)) employee.social_city_code = text(payload.social_city_code)!;
  employee.monthly_salary = resolveOnboardSalary(payload.monthly_salary, employee.monthly_salary, employee.status, null);
  employee.status = asStatus;
  employee.hire_date = hireDate;
  employee.hc_occupied = true;
  employee.probation_end_date = text(payload.probation_end_date);
  employee.regular_date = asStatus === "active" ? text(payload.regular_date) ?? hireDate : null;
  employee.seniority_start = employee.seniority_start ?? hireDate;
  applyFirstWork(employee, payload);
  employee.employment_type = text(payload.employment_type) ?? employee.employment_type ?? "劳动合同制";
  if (payload.contract_written_signed === true) employee.contract_written_signed = true;
  if (payload.contract_type === "open_ended" || payload.contract_type === "task" || payload.contract_type === "fixed" || payload.contract_type === "none") {
    employee.contract_type = payload.contract_type;
  }
  employee.updated_at = now;
  appendHistory(master, employee, hireDate, "hire", "办理入职", now);
  bindCandidate(candidate, employee.emp_id, now);
  const linked = !candidate && employee.candidate_id
    ? master.candidates.find((item) => item.candidate_id === employee.candidate_id)
    : undefined;
  bindCandidate(linked, employee.emp_id, now);
  const label = asStatus === "probation" ? "试用期" : "在职";
  return `${employee.name} 已办理入职，沿用原工号 ${employee.emp_id}，状态为${label}。原待入职记录已转为在册人员，没有另造工号。`;
}

function onboard(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const candidateId = input.candidate_id ?? text(payload.candidate_id);
  const candidate = candidateId ? master.candidates.find((item) => item.candidate_id === candidateId) : undefined;
  if (candidate && candidate.status !== "pending_onboard") {
    throw new WorkspaceRejected("该候选人不是待入职状态，不能办理入职。");
  }
  const asStatus = payload.as_status === "active" ? "active" : "probation";
  const requestedId = text(payload.emp_id) ?? text(input.emp_id);
  const existing = requestedId ? master.employees.find((employee) => employee.emp_id === requestedId) : undefined;
  const hireDate = mustDate(
    payload.hire_date ?? candidate?.planned_onboard_date ?? existing?.planned_onboard_date,
    "请填写入职日期，格式为年-月-日，例如 2026-12-18。",
  );
  if (existing) {
    if (existing.status !== "pending_onboard") {
      throw new WorkspaceRejected(`工号 ${existing.emp_id} 已被占用。`);
    }
    return convertPendingEmployee(master, existing, candidate, payload, asStatus, hireDate, now);
  }
  const empId = requestedId ?? nextEmpId(master);
  if (master.employees.some((employee) => employee.emp_id === empId)) {
    throw new WorkspaceRejected(`工号 ${empId} 已被占用。`);
  }
  const employee: Employee = {
    emp_id: empId,
    candidate_id: candidate?.candidate_id ?? candidateId,
    name: text(payload.name) ?? candidate?.name ?? "",
    legal_entity_id: text(payload.legal_entity_id) ?? candidate?.legal_entity_id ?? "",
    legal_entity_name: text(payload.legal_entity_name) ?? candidate?.legal_entity_name ?? "",
    dept_id: text(payload.dept_id) ?? candidate?.dept_id ?? "",
    position_id: text(payload.position_id) ?? candidate?.position_id ?? "",
    job_level: text(payload.job_level) ?? candidate?.job_level ?? "",
    manager_emp_id: text(payload.manager_emp_id),
    status: asStatus,
    employment_type: text(payload.employment_type) ?? "劳动合同制",
    hire_date: hireDate,
    planned_onboard_date: candidate?.planned_onboard_date ?? null,
    probation_end_date: text(payload.probation_end_date),
    regular_date: asStatus === "active" ? text(payload.regular_date) ?? hireDate : null,
    leave_date: null,
    leave_type: null,
    leave_risk_case_id: null,
    social_city_code: text(payload.social_city_code) ?? candidate?.social_city_code ?? "",
    declared_si_base: num(payload.declared_si_base),
    declared_hf_base: num(payload.declared_hf_base),
    monthly_salary: resolveOnboardSalary(payload.monthly_salary, null, undefined, candidate?.expected_monthly_salary ?? null),
    pay_months: num(payload.pay_months) ?? 12,
    contract_written_signed: payload.contract_written_signed === true,
    contract_sign_date: text(payload.contract_sign_date),
    contract_type: payload.contract_type === "open_ended" || payload.contract_type === "task" || payload.contract_type === "fixed" ? payload.contract_type : "none",
    contract_term_count: num(payload.contract_term_count) ?? 0,
    contract_start: text(payload.contract_start),
    contract_end: text(payload.contract_end),
    seniority_start: text(payload.seniority_start) ?? hireDate,
    hc_occupied: true,
    protection: emptyProtection(),
    performance_grade: null,
    performance_coef: null,
    nine_box: null,
    annual_bonus_planned: null,
    created_at: now,
    updated_at: now,
  };
  applyFirstWork(employee, payload);
  if (!employee.name) throw new WorkspaceRejected("办理入职需要姓名。");
  master.employees.push(employee);
  appendHistory(master, employee, hireDate, "hire", "办理入职", now);
  bindCandidate(candidate, empId, now);
  return `${employee.name} 已办理入职，工号 ${empId}，状态为${asStatus === "probation" ? "试用期" : "在职"}。`;
}

function regularize(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  if (employee.status !== "probation") throw new WorkspaceRejected("只有试用期人员可以办理转正。");
  const regularDate = mustDate(payload.regular_date ?? input.effective_date, "办理转正需要转正日期。");
  employee.status = "active";
  employee.regular_date = regularDate;
  employee.updated_at = now;
  appendHistory(master, employee, regularDate, "regularize", text(payload.reason) ?? "办理转正", now);
  return `${employee.name} 已于 ${regularDate} 转正。`;
}

function changeAssignment(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  if (employee.status === "pending_onboard" || employee.status === "resigned") {
    throw new WorkspaceRejected("待入职或已离职人员不能直接调岗调薪。待入职请先办理入职。");
  }
  const effective = mustDate(
    input.effective_date ?? payload.effective_date,
    "调岗、调薪、改职级、改部门、改参保城市或改汇报对象必须填写生效日期。",
  );
  const before = structuredClone(employee);
  rememberSalaryBeforeChange(master, before, effective, now);
  if (text(payload.dept_id)) employee.dept_id = text(payload.dept_id)!;
  if (text(payload.position_id)) employee.position_id = text(payload.position_id)!;
  if (text(payload.job_level)) employee.job_level = text(payload.job_level)!;
  if ("manager_emp_id" in payload) employee.manager_emp_id = text(payload.manager_emp_id);
  if (text(payload.social_city_code)) employee.social_city_code = text(payload.social_city_code)!;
  if (text(payload.legal_entity_id)) employee.legal_entity_id = text(payload.legal_entity_id)!;
  if (text(payload.legal_entity_name)) employee.legal_entity_name = text(payload.legal_entity_name)!;
  const salary = num(payload.monthly_salary);
  if (salary != null) employee.monthly_salary = salary;
  employee.updated_at = now;
  const changeType = assignmentChangeType(before, employee);
  appendHistory(master, employee, effective, changeType, assignmentReason(before, employee, text(payload.reason)), now);
  return `${employee.name} 的变更已写入履历，生效日期 ${effective}。历史行未覆盖，已锁定账期不会改动。`;
}

function reportingLine(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  if (payload.human_confirmed !== true) {
    throw new WorkspaceRejected("组织调整里的汇报关系尚未经人工确认，不能写回。");
  }
  return changeAssignment(master, input, { ...payload, reason: text(payload.reason) ?? "人工确认后的汇报关系变更" }, now);
}

function resign(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string, automatic: boolean): string {
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  if (employee.status === "pending_onboard") throw new WorkspaceRejected("待入职人员请撤回录用，不能按离职办理。");
  if (employee.status === "resigned") throw new WorkspaceRejected("该工号已经是离职状态。");
  if (hasProtection(employee.protection)) {
    const auto = automatic || payload.auto_execute === true || input.source !== "roster-manual" || payload.manual_hr_confirmed !== true || payload.protection_ack !== true;
    if (auto) {
      throw new WorkspaceRejected(
        `该员工带有保护标记（${protectionLabels(employee.protection).join("、")}），严禁自动执行解除写回。`,
      );
    }
  }
  const leaveDate = mustDate(payload.leave_date ?? input.effective_date, "办理离职需要离职日期。");
  const leaveType = text(payload.leave_type);
  if (!leaveType) throw new WorkspaceRejected("办理离职需要离职类型。");
  employee.status = "resigned";
  employee.leave_date = leaveDate;
  employee.leave_type = leaveType;
  employee.leave_risk_case_id = text(payload.leave_risk_case_id);
  employee.hc_occupied = false;
  employee.updated_at = now;
  appendHistory(master, employee, leaveDate, "leave", text(payload.reason) ?? leaveType, now);
  return `${employee.name} 已办理离职，编制已释放。结论编号已留下。保护标记不会因此被自动清除。`;
}

function updateContract(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  if ("contract_written_signed" in payload) employee.contract_written_signed = payload.contract_written_signed === true;
  if ("contract_sign_date" in payload) employee.contract_sign_date = text(payload.contract_sign_date);
  if (payload.contract_type === "fixed" || payload.contract_type === "open_ended" || payload.contract_type === "task" || payload.contract_type === "none") {
    employee.contract_type = payload.contract_type;
  }
  if ("contract_term_count" in payload) employee.contract_term_count = num(payload.contract_term_count) ?? employee.contract_term_count;
  if ("contract_start" in payload) employee.contract_start = text(payload.contract_start);
  if ("contract_end" in payload) employee.contract_end = text(payload.contract_end);
  if ("seniority_start" in payload) employee.seniority_start = text(payload.seniority_start);
  employee.updated_at = now;
  return `${employee.name} 的合同信息已更新。`;
}

function updateProtection(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  const next = { ...employee.protection };
  for (const [key] of PROTECTION_LABELS) {
    if (key in payload) next[key] = payload[key] === true;
  }
  employee.protection = next;
  employee.updated_at = now;
  return `${employee.name} 的保护标记已更新。`;
}

function clearUnfilledSalary(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  if (employee.monthly_salary !== 0) {
    throw new WorkspaceRejected("只有被写成 0 的月薪可以改回未填。已经填写的月薪请走调薪，并填写生效日期。");
  }
  employee.monthly_salary = null;
  employee.updated_at = now;
  appendHistory(master, employee, text(payload.effective_date) ?? now.slice(0, 10), "salary", "清除误写成的 0 元", now);
  return `${employee.name} 的月薪已改为未填，不再按 0 元计。`;
}

function savePayrollBatch(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  let saved = 0;
  let skipped = 0;
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const period = text(row.period);
    const empId = text(row.emp_id);
    if (!period || !empId || !isPeriod(period)) continue;
    const existing = master.monthly_payroll.find((payroll) => payroll.period === period && payroll.emp_id === empId);
    if (existing?.status === "locked") {
      skipped += 1;
      continue;
    }
    const employee = master.employees.find((person) => person.emp_id === empId);
    const next = {
      period,
      emp_id: empId,
      legal_entity_id: text(row.legal_entity_id) ?? employee?.legal_entity_id ?? "",
      status: "draft" as const,
      social_city_code: text(row.social_city_code) ?? employee?.social_city_code ?? "",
      gross_pay: num(row.gross_pay) ?? 0,
      net_pay: num(row.net_pay) ?? 0,
      si_base: num(row.si_base) ?? 0,
      hf_base: num(row.hf_base) ?? 0,
      employer_cost: num(row.employer_cost) ?? 0,
      locked_at: null,
      overtime_pay: num(row.overtime_pay) ?? 0,
      attendance_deduction: num(row.attendance_deduction) ?? 0,
      deferred_bonus_payout: num(row.deferred_bonus_payout) ?? 0,
      base_pay: num(row.base_pay) ?? 0,
      ee_si_hf: num(row.ee_si_hf) ?? 0,
      tax_withheld: num(row.tax_withheld) ?? 0,
      ytd_taxable_income: num(row.ytd_taxable_income) ?? 0,
      ytd_tax_withheld: num(row.ytd_tax_withheld) ?? 0,
      special_additional: num(row.special_additional) ?? 0,
      personal_pension: num(row.personal_pension) ?? 0,
      fluctuation_flag: row.fluctuation_flag === true,
    };
    if (existing) Object.assign(existing, next);
    else master.monthly_payroll.push(next);
    saved += 1;
  }
  void now;
  return skipped
    ? `已保存 ${saved} 行草稿。已锁定的 ${skipped} 行没有改。`
    : `已保存 ${saved} 行草稿。`;
}

function lockPayrollPeriod(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const period = text(payload.period);
  if (!period || !isPeriod(period)) throw new WorkspaceRejected("请填写要锁定的账期，格式为年-月，例如 2026-12。");
  const entity = text(payload.legal_entity_id);
  let count = 0;
  for (const row of master.monthly_payroll) {
    if (row.period !== period || row.status !== "draft") continue;
    if (entity && row.legal_entity_id !== entity) continue;
    row.status = "locked";
    row.locked_at = now;
    count += 1;
  }
  if (!count) throw new WorkspaceRejected("这个账期没有可锁定的草稿。已锁定的月份不会重复改写。");
  return `${period} 已锁定 ${count} 行。之后只能把差额记到以后的月份。`;
}

function importPayrollHistory(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  const periods = new Set<string>();
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const period = text((item as Record<string, unknown>).period);
    if (period && isPeriod(period)) periods.add(period);
  }
  if (periods.size < 1 || periods.size > 12) {
    throw new WorkspaceRejected("一次只能导入 1 到 12 个账期的历史工资表。");
  }
  let saved = 0;
  let skipped = 0;
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const period = text(row.period);
    const empId = text(row.emp_id);
    if (!period || !empId || !isPeriod(period)) continue;
    const existing = master.monthly_payroll.find((payroll) => payroll.period === period && payroll.emp_id === empId);
    if (existing?.status === "locked") {
      skipped += 1;
      continue;
    }
    const employee = master.employees.find((person) => person.emp_id === empId);
    const next: MonthlyPayroll = {
      period,
      emp_id: empId,
      legal_entity_id: text(row.legal_entity_id) ?? employee?.legal_entity_id ?? "",
      status: "locked",
      social_city_code: text(row.social_city_code) ?? employee?.social_city_code ?? "",
      gross_pay: num(row.gross_pay) ?? 0,
      net_pay: num(row.net_pay) ?? 0,
      si_base: num(row.si_base) ?? 0,
      hf_base: num(row.hf_base) ?? 0,
      employer_cost: num(row.employer_cost) ?? 0,
      locked_at: now,
      ee_si_hf: num(row.ee_si_hf) ?? 0,
      tax_withheld: num(row.tax_withheld) ?? 0,
      special_additional: num(row.special_additional) ?? 0,
      personal_pension: num(row.personal_pension) ?? 0,
    };
    if (existing) Object.assign(existing, next);
    else master.monthly_payroll.push(next);
    saved += 1;
  }
  if (!saved && !skipped) throw new WorkspaceRejected("没有可导入的工资行。请包含账期、工号、应发和实发。");
  return skipped
    ? `已把 ${saved} 行历史工资锁定。已锁定的 ${skipped} 行没有覆盖。`
    : `已把 ${saved} 行历史工资直接锁定。`;
}

function updateHeadcountPlan(master: MasterData, payload: Record<string, unknown>): string {
  const deptId = text(payload.dept_id);
  const plan = num(payload.hc_plan);
  const dept = master.departments.find((item) => item.dept_id === deptId);
  if (!dept || plan == null) throw new WorkspaceRejected("请选择部门并填写编制数。");
  dept.hc_plan = plan;
  return `${dept.name} 的编制已更新为 ${plan}。汇报关系没有改。`;
}

function accountOf(master: MasterData, empId: string, year: number) {
  let row = master.leave_accounts.find((item) => item.emp_id === empId && item.year === year);
  if (!row) {
    row = { emp_id: empId, year, welfare_days: 0, used_annual_days: 0, sick_days: 0 };
    master.leave_accounts.push(row);
  }
  return row;
}

function saveLeaveAccount(master: MasterData, payload: Record<string, unknown>): string {
  const empId = text(payload.emp_id);
  const year = num(payload.year);
  if (!empId || year == null) throw new WorkspaceRejected("请选择人员和年份。");
  employeeOf(master, empId);
  const row = accountOf(master, empId, year);
  if (num(payload.welfare_days) != null) row.welfare_days = num(payload.welfare_days)!;
  if (num(payload.used_annual_days) != null) row.used_annual_days = num(payload.used_annual_days)!;
  if (num(payload.sick_days) != null) row.sick_days = num(payload.sick_days)!;
  return "假勤台账已保存。";
}

function grantCompTime(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const empId = text(payload.emp_id);
  const hours = num(payload.hours);
  const earned = mustDate(payload.earned_on, "请填写调休发生日期。");
  if (!empId || hours == null || hours <= 0) throw new WorkspaceRejected("请填写工号和调休小时。");
  employeeOf(master, empId);
  const mode = text(payload.expire_mode) ?? "six_months";
  const expires = mode === "year_end"
    ? `${earned.slice(0, 4)}-12-31`
    : (() => {
      const date = new Date(`${earned}T00:00:00Z`);
      date.setUTCMonth(date.getUTCMonth() + 6);
      return date.toISOString().slice(0, 10);
    })();
  master.comp_time.push({
    entry_id: nextSerial(master.comp_time.map((item) => item.entry_id), "CT", 5),
    emp_id: empId,
    hours,
    earned_on: earned,
    expires_on: expires,
    used_hours: 0,
  });
  void now;
  return `已记入 ${hours} 小时调休，${mode === "year_end" ? "年底清零" : "六个月"}后到期。`;
}

function saveProtectionPeriod(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const empId = text(payload.emp_id);
  const kind = text(payload.kind);
  const start = mustDate(payload.start_date, "请填写开始日期。");
  const end = mustDate(payload.end_date, "请填写结束日期。");
  if (!empId || !kind) throw new WorkspaceRejected("请选择人员和保护期类型。");
  const employee = employeeOf(master, empId);
  const days = num(payload.days) ?? Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1);
  master.protection_records.push({
    record_id: nextSerial(master.protection_records.map((item) => item.record_id), "PR", 4),
    emp_id: empId,
    kind: kind as "pregnancy" | "maternity" | "lactation" | "paternity" | "parental",
    start_date: start,
    end_date: end,
    days,
  });
  if (kind === "pregnancy") employee.protection.pregnancy = true;
  if (kind === "maternity") employee.protection.maternity = true;
  if (kind === "lactation") employee.protection.lactation = true;
  if (kind === "paternity") employee.protection.paternity = true;
  if (kind === "parental") employee.protection.parental = true;
  if (payload.in_medical_period === true) employee.protection.medical_period = true;
  employee.updated_at = now;
  return "保护期已登记。不会自动办理解除。";
}

function applyFirstWork(employee: Employee, payload: Record<string, unknown>) {
  if (!("first_work_date" in payload)) return;
  const value = text(payload.first_work_date);
  employee.first_work_date = value ? mustDate(value, "首次参加工作日期请按年-月-日填写。") : null;
}

function saveProfileDate(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const employee = employeeOf(master, text(payload.emp_id));
  if (employee.status === "pending_onboard") throw new WorkspaceRejected("待入职人员还没报到，不在花名册里维护首次参加工作日期。");
  applyFirstWork(employee, { ...payload, first_work_date: payload.first_work_date ?? "" });
  employee.updated_at = now;
  return employee.first_work_date
    ? `${employee.name} 的首次参加工作日期已记为 ${employee.first_work_date}。`
    : `${employee.name} 的首次参加工作日期保持未填，年假不按 0 天估算。`;
}

function deleteProtectionPeriod(master: MasterData, payload: Record<string, unknown>, now: string): string {
  if (payload.confirmed !== true) throw new WorkspaceRejected("删除保护记录需要确认。未确认时不会清掉标记。");
  const recordId = text(payload.record_id);
  const row = master.protection_records.find((item) => item.record_id === recordId);
  if (!row) throw new WorkspaceRejected("找不到这条保护记录。");
  const employee = employeeOf(master, row.emp_id);
  master.protection_records = master.protection_records.filter((item) => item.record_id !== recordId);
  const still = master.protection_records.some((item) => item.emp_id === row.emp_id && item.kind === row.kind);
  if (!still) {
    if (row.kind === "pregnancy") employee.protection.pregnancy = false;
    if (row.kind === "maternity") employee.protection.maternity = false;
    if (row.kind === "lactation") employee.protection.lactation = false;
    if (row.kind === "paternity") employee.protection.paternity = false;
    if (row.kind === "parental") employee.protection.parental = false;
  }
  employee.updated_at = now;
  return "已删除这条保护记录。没有其他同类记录时，才清掉对应标记。不会办理解除。";
}

function saveTraining(master: MasterData, payload: Record<string, unknown>): string {
  const empId = text(payload.emp_id);
  const employee = employeeOf(master, empId);
  if (employee.status === "pending_onboard") throw new WorkspaceRejected("待入职人员还没报到，不能写入在职培训台账。");
  if (employee.status === "resigned") throw new WorkspaceRejected("已离职人员不在这里新登记专项培训。");
  const title = text(payload.title);
  const fee = num(payload.fee);
  if (!title) throw new WorkspaceRejected("请填写培训名称。");
  if (fee == null || fee < 0) throw new WorkspaceRejected("请填写用人单位实际支付的专项培训费用。");
  if (payload.kind != null && payload.kind !== "special") {
    throw new WorkspaceRejected("普通入职培训和岗前培训不记入专项服务期。这里只登记出资的专项培训。");
  }
  master.training_records.push({
    training_id: nextSerial(master.training_records.map((item) => item.training_id), "TR", 4),
    emp_id: employee.emp_id,
    title,
    signed_on: mustDate(payload.signed_on, "请填写签订日期。"),
    train_start: mustDate(payload.train_start, "请填写培训开始日期。"),
    train_end: mustDate(payload.train_end, "请填写培训结束日期。"),
    service_start: mustDate(payload.service_start, "请填写服务期开始日期。"),
    service_end: mustDate(payload.service_end, "请填写服务期结束日期。"),
    fee,
    kind: "special",
  });
  return `${employee.name} 的专项培训已登记。违约金只按尚未履行部分分摊，不会自动扣款或解除。`;
}

function saveDocument(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const empId = text(payload.emp_id);
  const employee = employeeOf(master, empId);
  if (employee.status === "pending_onboard") throw new WorkspaceRejected("待入职人员不能按在职员工套打文书。");
  const kind = text(payload.doc_kind);
  if (kind !== "offer_terms" && kind !== "pip" && kind !== "warning" && kind !== "mutual") {
    throw new WorkspaceRejected("请选择文书类型。");
  }
  const fields = payload.fields;
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) throw new WorkspaceRejected("套打需要带上字段快照。");
  const missing = Array.isArray(payload.missing_evidence) ? payload.missing_evidence.map((item) => String(item)) : [];
  master.generated_documents.push({
    document_id: nextSerial(master.generated_documents.map((item) => item.document_id), "WD", 4),
    emp_id: employee.emp_id,
    doc_kind: kind,
    title: text(payload.title) ?? "文书",
    generated_at: now,
    fields: Object.fromEntries(Object.entries(fields as Record<string, unknown>).map(([key, value]) => [key, String(value ?? "未填")])),
    missing_evidence: missing,
  });
  return `${employee.name} 的文书稿已归档。没有办理解除，保护标记也没有清掉。`;
}

function saveSalaryBand(master: MasterData, payload: Record<string, unknown>): string {
  const level = text(payload.job_level);
  if (!level) throw new WorkspaceRejected("请填写职级。");
  const band = {
    band_id: text(payload.band_id) ?? nextSerial(master.salary_bands.map((item) => item.band_id), "B", 4),
    position_id: text(payload.position_id) ?? "",
    job_level: level,
    p25: num(payload.p25) ?? 0,
    p50: num(payload.p50) ?? 0,
    p75: num(payload.p75) ?? 0,
    p90: num(payload.p90) ?? 0,
  };
  const index = master.salary_bands.findIndex((item) => item.position_id === band.position_id && item.job_level === band.job_level);
  if (index >= 0) master.salary_bands[index] = band;
  else master.salary_bands.push(band);
  return "岗位宽带已保存。这是本阶段可维护的示例宽带，不是已写死的市场价。";
}

function saveMeritBudget(master: MasterData, payload: Record<string, unknown>): string {
  const deptId = text(payload.dept_id);
  const year = num(payload.year);
  const pool = num(payload.pool);
  if (!deptId || year == null || pool == null) throw new WorkspaceRejected("请填写部门、年份和预算。");
  const existing = master.merit_budgets.find((item) => item.dept_id === deptId && item.year === year);
  if (existing) existing.pool = pool;
  else master.merit_budgets.push({ dept_id: deptId, year, pool });
  return "部门调薪预算已保存。";
}

function confirmMerit(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  const effective = mustDate(input.effective_date ?? payload.effective_date, "请指定调薪生效日期。");
  const lines = Array.isArray(payload.lines) ? payload.lines : [];
  let count = 0;
  for (const item of lines) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const empId = text(row.emp_id);
    const salary = num(row.monthly_salary);
    if (!empId || salary == null) continue;
    changeAssignment(master, {
      event_type: "change_assignment",
      status: "confirmed",
      source: "merit-plan",
      emp_id: empId,
      effective_date: effective,
    }, { monthly_salary: salary, reason: "年度调薪", effective_date: effective }, now);
    master.merit_lines.push({
      line_id: nextSerial(master.merit_lines.map((line) => line.line_id), "ML", 5),
      emp_id: empId,
      effective_date: effective,
      suggested_ratio: num(row.suggested_ratio) ?? 0,
      approved_ratio: num(row.approved_ratio) ?? 0,
      status: "confirmed",
    });
    count += 1;
  }
  if (!count) throw new WorkspaceRejected("没有可生效的调薪行。");
  return `已按花名册调薪路径写入 ${count} 人，生效日 ${effective}。已锁定账期不会改。九宫格没有改。`;
}

function saveDemand(master: MasterData, payload: Record<string, unknown>): string {
  const deptId = text(payload.dept_id);
  const positionId = text(payload.position_id);
  const opened = mustDate(payload.opened_on, "请填写需求开启日期。");
  if (!deptId || !positionId) throw new WorkspaceRejected("请选择部门和岗位。");
  master.recruiting_demands.push({
    demand_id: nextSerial(master.recruiting_demands.map((item) => item.demand_id), "RQ", 4),
    dept_id: deptId,
    position_id: positionId,
    opened_on: opened,
    hc_gap: num(payload.hc_gap) ?? 1,
    channel: text(payload.channel) ?? "内推",
    channel_cost: num(payload.channel_cost) ?? 0,
  });
  return "招聘需求已记下。";
}

function advanceCandidate(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const stage = text(payload.ats_stage);
  if (!stage) throw new WorkspaceRejected("请选择阶段。");
  if (stage === "assessment_sent" && text(payload.from_stage) === "screening") {
    throw new WorkspaceRejected("初筛通过之前不能发测评。");
  }
  const id = text(payload.candidate_id);
  let candidate = id ? master.candidates.find((item) => item.candidate_id === id) : undefined;
  if (!candidate && stage === "screening_pass") {
    const name = text(payload.name);
    if (!name) throw new WorkspaceRejected("初筛通过需要姓名。");
    candidate = {
      candidate_id: nextSerial(master.candidates.map((item) => item.candidate_id), "C", 5),
      name,
      legal_entity_id: text(payload.legal_entity_id) ?? master.legal_entities[0]?.legal_entity_id ?? "",
      legal_entity_name: text(payload.legal_entity_name) ?? master.legal_entities[0]?.legal_entity_name ?? "",
      dept_id: text(payload.dept_id) ?? "",
      position_id: text(payload.position_id) ?? "",
      job_level: text(payload.job_level) ?? "",
      social_city_code: text(payload.social_city_code) ?? "",
      status: "screening",
      emp_id: null,
      planned_onboard_date: null,
      expected_monthly_salary: num(payload.expected_monthly_salary),
      hc_occupied: false,
      ats_stage: "screening_pass",
      channel: text(payload.channel) ?? "内推",
      stage_at: now,
      created_at: now,
      updated_at: now,
    };
    master.candidates.push(candidate);
    return `${name} 已记为初筛通过，编号 ${candidate.candidate_id}。初筛通过之后才能发测评。`;
  }
  if (!candidate) throw new WorkspaceRejected("找不到候选人编号。");
  if (stage === "assessment_sent" && candidate.ats_stage !== "screening_pass" && candidate.ats_stage !== "interview" && candidate.ats_stage !== "assessment_sent") {
    throw new WorkspaceRejected("初筛通过之前不能发测评。");
  }
  candidate.ats_stage = stage;
  candidate.stage_at = now;
  candidate.updated_at = now;
  if (text(payload.channel)) candidate.channel = text(payload.channel);
  return `${candidate.name} 已流转到当前阶段。关联只用候选人编号。`;
}

function saveAssessment(master: MasterData, payload: Record<string, unknown>, now: string): string {
  const candidateId = text(payload.candidate_id);
  if (!candidateId) throw new WorkspaceRejected("测评结果必须带候选人编号。");
  const candidate = master.candidates.find((item) => item.candidate_id === candidateId);
  if (!candidate) throw new WorkspaceRejected("找不到这个候选人编号。");
  if (!candidate.ats_stage || candidate.ats_stage === "screening") {
    throw new WorkspaceRejected("初筛通过之前不能发测评，也不能保存测评结果。");
  }
  const status = payload.status === "confirmed" ? "confirmed" : "draft";
  master.assessments.push({
    result_id: nextSerial(master.assessments.map((item) => item.result_id), "AS", 4),
    candidate_id: candidateId,
    assessed_at: text(payload.assessed_at) ?? now.slice(0, 10),
    status,
    instrument: text(payload.instrument) ?? "大五人格",
    openness: num(payload.openness) ?? 0,
    conscientiousness: num(payload.conscientiousness) ?? 0,
    extraversion: num(payload.extraversion) ?? 0,
    agreeableness: num(payload.agreeableness) ?? 0,
    neuroticism: num(payload.neuroticism) ?? 0,
    summary: text(payload.summary) ?? "",
  });
  if (status === "confirmed" && candidate.ats_stage === "screening_pass") candidate.ats_stage = "assessment_sent";
  return "测评结果已保存，并带上候选人编号。";
}

function syncTalent(master: MasterData, payload: Record<string, unknown>, now: string): string {
  if (payload.overwrite_nine_box_from_grade === true) {
    throw new WorkspaceRejected("绩效校准档位不得自动覆盖人才盘点九宫格。");
  }
  const rows = Array.isArray(payload.rows) ? payload.rows : [payload];
  let count = 0;
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const empId = text(row.emp_id);
    const box = text(row.nine_box);
    if (!empId || !box) continue;
    const employee = employeeOf(master, empId);
    const status = row.status === "draft" ? "draft" : "confirmed";
    master.talent_syncs.push({
      sync_id: nextSerial(master.talent_syncs.map((sync) => sync.sync_id), "TS", 4),
      emp_id: empId,
      nine_box: box,
      performance_ref: text(row.performance_ref),
      status,
      synced_at: now,
    });
    if (status === "confirmed") {
      employee.nine_box = box;
      employee.updated_at = now;
    }
    count += 1;
  }
  if (!count) throw new WorkspaceRejected("人才盘点同步需要工号和九宫格，不能按姓名匹配。");
  return `已按工号同步 ${count} 人。绩效档位没有覆盖九宫格。`;
}

function saveRules(master: MasterData, payload: Record<string, unknown>): string {
  const rules = payload.rules_global;
  if (!rules || typeof rules !== "object") throw new WorkspaceRejected("保存规则时缺少规则内容。");
  const next = rules as MasterData["rules_global"];
  if (!(Number(next.pay_days) > 0)) throw new WorkspaceRejected("计薪天数要大于 0。");
  if (!(Number(next.work_hours_per_day) > 0)) throw new WorkspaceRejected("每日工时要大于 0。");
  if (!(Number(next.overtime_warn_hours) >= 0)) throw new WorkspaceRejected("加班预警小时不能是负数。");
  if (!Array.isArray(next.city_configs) || next.city_configs.some((city) => city.example_only !== true)) {
    throw new WorkspaceRejected("城市费率必须保留示例标记，不能写成已核对的官方数字。");
  }
  master.rules_global = structuredClone(next);
  return "全局规则已保存，工作台各处都会读这一份。";
}

function adjustBase(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  forbidSeveranceTouch(payload);
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  const si = num(payload.si_base);
  const hf = num(payload.hf_base);
  if (si == null && hf == null) throw new WorkspaceRejected("调基至少要填写社保基数或公积金基数。");
  if (si != null) employee.declared_si_base = si;
  if (hf != null) employee.declared_hf_base = hf;
  employee.updated_at = now;
  return `${employee.name} 的申报基数已更新。经济补偿金 N 的基数未改，已锁定账期未改。`;
}

function calibrate(master: MasterData, input: DraftInput, payload: Record<string, unknown>, now: string): string {
  if ("nine_box" in payload || payload.overwrite_nine_box === true) {
    throw new WorkspaceRejected("绩效校准档位不能自动覆盖人才盘点九宫格。");
  }
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  const grade = text(payload.grade);
  if (!grade) throw new WorkspaceRejected("绩效校准需要档位。");
  employee.performance_grade = grade;
  const coef = num(payload.coef);
  if (coef != null) employee.performance_coef = coef;
  employee.updated_at = now;
  return `${employee.name} 的绩效档位已记为 ${grade}。九宫格保持原样。`;
}

function flattenSuggestion(payload: Record<string, unknown>): string {
  if (payload.manager_emp_id || payload.new_manager_emp_id || payload.apply_reporting_line === true) {
    throw new WorkspaceRejected("组织体检的压平建议在人工确认前不能修改汇报关系。");
  }
  return "压平建议只作记录，没有修改任何人的汇报关系。";
}

function upsertPayroll(master: MasterData, input: DraftInput, payload: Record<string, unknown>): string {
  const empId = input.emp_id ?? text(payload.emp_id);
  const period = text(payload.period);
  if (!empId || !period || !isPeriod(period)) throw new WorkspaceRejected("月度工资需要账期（年-月）和工号。");
  assertPayrollUnlocked(master, period, empId);
  const employee = employeeOf(master, empId);
  const row: MonthlyPayroll = {
    period,
    emp_id: empId,
    legal_entity_id: text(payload.legal_entity_id) ?? employee.legal_entity_id,
    status: payload.status === "locked" ? "locked" : "draft",
    social_city_code: text(payload.social_city_code) ?? employee.social_city_code,
    gross_pay: num(payload.gross_pay) ?? 0,
    net_pay: num(payload.net_pay) ?? 0,
    si_base: num(payload.si_base) ?? 0,
    hf_base: num(payload.hf_base) ?? 0,
    employer_cost: num(payload.employer_cost) ?? 0,
    locked_at: payload.status === "locked" ? stamp() : null,
  };
  const index = master.monthly_payroll.findIndex((item) => item.period === period && item.emp_id === empId);
  if (index < 0) master.monthly_payroll.push(row);
  else master.monthly_payroll[index] = row;
  return row.status === "locked" ? `${period} 的工资已锁定。` : `${period} 的工资草稿已保存。`;
}

function upsertAttendance(master: MasterData, input: DraftInput, payload: Record<string, unknown>): string {
  const empId = input.emp_id ?? text(payload.emp_id);
  const period = text(payload.period);
  if (!empId || !period || !isPeriod(period)) throw new WorkspaceRejected("月度考勤需要账期和工号。");
  const existing = master.monthly_attendance.find((row) => row.period === period && row.emp_id === empId);
  if (existing?.status === "locked") throw new WorkspaceRejected("已锁定的月度考勤不能覆盖，纠偏请记入后续账期。");
  const employee = employeeOf(master, empId);
  const row: MonthlyAttendance = {
    period,
    emp_id: empId,
    legal_entity_id: text(payload.legal_entity_id) ?? employee.legal_entity_id,
    status: payload.status === "locked" ? "locked" : "draft",
    work_days: num(payload.work_days) ?? 0,
    overtime_hours: num(payload.overtime_hours) ?? 0,
    absence_days: num(payload.absence_days) ?? 0,
    holiday_triple_hours: num(payload.holiday_triple_hours) ?? 0,
    locked_at: payload.status === "locked" ? stamp() : null,
    overtime_pay: num(payload.overtime_pay) ?? 0,
    deduction_pay: num(payload.deduction_pay) ?? 0,
  };
  const index = master.monthly_attendance.findIndex((item) => item.period === period && item.emp_id === empId);
  if (index < 0) master.monthly_attendance.push(row);
  else master.monthly_attendance[index] = row;
  return "月度考勤已保存。";
}

function upsertBusiness(master: MasterData, input: DraftInput, payload: Record<string, unknown>): string {
  const empId = input.emp_id ?? text(payload.emp_id);
  const period = text(payload.period);
  if (!empId || !period || !isPeriod(period)) throw new WorkspaceRejected("月度业务需要账期和工号。");
  const existing = master.monthly_business.find((row) => row.period === period && row.emp_id === empId);
  if (existing?.status === "locked") throw new WorkspaceRejected("已锁定的月度业务数据不能覆盖。");
  const employee = employeeOf(master, empId);
  const row: MonthlyBusiness = {
    period,
    emp_id: empId,
    legal_entity_id: text(payload.legal_entity_id) ?? employee.legal_entity_id,
    status: payload.status === "locked" ? "locked" : "draft",
    output_value: num(payload.output_value) ?? 0,
    note: text(payload.note) ?? "",
    locked_at: payload.status === "locked" ? stamp() : null,
  };
  const index = master.monthly_business.findIndex((item) => item.period === period && item.emp_id === empId);
  if (index < 0) master.monthly_business.push(row);
  else master.monthly_business[index] = row;
  return "月度业务数据已保存。";
}

function optimizeBonus(master: MasterData, input: DraftInput, payload: Record<string, unknown>, event: DomainEvent, now: string): string {
  const employee = employeeOf(master, input.emp_id ?? text(payload.emp_id));
  const original = num(payload.original_bonus);
  const suggested = num(payload.suggested_bonus);
  if (original == null || suggested == null) throw new WorkspaceRejected("年终奖避坑需要原拟发金额和建议金额。");
  const diff = Math.round((original - suggested) * 100) / 100;
  if (diff > 0) {
    const payout = payload.pending_payout;
    const record = payout && typeof payout === "object" ? (payout as Record<string, unknown>) : null;
    const amount = record ? num(record.amount) : null;
    const target = record ? text(record.target_period) : null;
    if (amount !== diff || !target) {
      throw new WorkspaceRejected("年终奖避坑压降的差额必须写入次月或季度待发项，不能只扣年终奖而把差额弄丢。");
    }
    master.pending_payouts.push({
      payout_id: nextSerial(master.pending_payouts.map((item) => item.payout_id), "PP", 6),
      emp_id: employee.emp_id,
      legal_entity_id: employee.legal_entity_id,
      amount: diff,
      target_period: target,
      reason: text(record?.reason) ?? "年终奖避坑压降差额",
      source_event_id: event.event_id,
      status: "pending",
      created_at: now,
    });
  }
  if (payload.period && payload.overwrite_locked_payroll === true) {
    assertPayrollUnlocked(master, String(payload.period), employee.emp_id);
  }
  employee.annual_bonus_planned = suggested;
  employee.updated_at = now;
  return diff > 0 ? `年终奖已按建议金额登记，差额 ${diff} 已进入待发项。` : "年终奖建议金额已登记。";
}

export function makeEvent(master: MasterData, input: DraftInput, now: string, applied: boolean, message: string): DomainEvent {
  return {
    event_id: input.event_id ?? nextSerial(master.domain_events.map((item) => item.event_id), "EV", 6),
    event_type: input.event_type,
    status: input.status,
    source: input.source,
    emp_id: input.emp_id ?? null,
    candidate_id: input.candidate_id ?? null,
    effective_date: input.effective_date ?? text(payloadOf(input).effective_date),
    payload: structuredClone(payloadOf(input)),
    created_at: now,
    confirmed_at: applied ? now : null,
    reject_reason: applied ? null : input.status === "draft" ? null : message,
  };
}
