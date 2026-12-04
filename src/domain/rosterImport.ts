import { applyConfirmed, makeEvent } from "./apply";
import { isIsoDate } from "./dates";
import type { EmployeeStatus, MasterData } from "./types";
import { WorkspaceRejected } from "./types";

export interface RosterRow {
  emp_id?: string | null;
  candidate_id?: string | null;
  name?: string | null;
  legal_entity_id?: string | null;
  legal_entity_name?: string | null;
  dept_id?: string | null;
  position_id?: string | null;
  job_level?: string | null;
  manager_emp_id?: string | null;
  status?: string | null;
  social_city_code?: string | null;
  hire_date?: string | null;
  planned_onboard_date?: string | null;
  probation_end_date?: string | null;
  monthly_salary?: number | null;
  effective_date?: string | null;
  contract_written_signed?: boolean | null;
  contract_type?: string | null;
  contract_term_count?: number | null;
  contract_end?: string | null;
  seniority_start?: string | null;
  leave_date?: string | null;
  leave_type?: string | null;
}

export interface RosterPreview {
  added: Array<{ key: string; name: string; detail: string }>;
  changed: Array<{ key: string; name: string; detail: string }>;
  unchanged: number;
  errors: string[];
}

const STATUS_ALIASES: Record<string, EmployeeStatus> = {
  待入职: "pending_onboard",
  pending_onboard: "pending_onboard",
  试用期: "probation",
  probation: "probation",
  在职: "active",
  active: "active",
  离职: "resigned",
  resigned: "resigned",
};

export const ROSTER_COLUMNS: Array<{ field: keyof RosterRow; headers: string[] }> = [
  { field: "emp_id", headers: ["工号", "人员ID", "员工编号", "emp_id"] },
  { field: "candidate_id", headers: ["候选人编号", "candidate_id"] },
  { field: "name", headers: ["姓名", "name"] },
  { field: "status", headers: ["状态", "status"] },
  { field: "legal_entity_id", headers: ["用工主体编码", "主体编码", "legal_entity_id"] },
  { field: "legal_entity_name", headers: ["用工主体", "用工主体名称", "legal_entity_name"] },
  { field: "dept_id", headers: ["部门编码", "部门", "dept_id"] },
  { field: "position_id", headers: ["岗位编码", "岗位", "position_id"] },
  { field: "job_level", headers: ["职级", "job_level"] },
  { field: "manager_emp_id", headers: ["汇报对象工号", "汇报对象", "manager_emp_id"] },
  { field: "social_city_code", headers: ["参保城市编码", "参保城市", "social_city_code"] },
  { field: "hire_date", headers: ["入职日期", "hire_date"] },
  { field: "planned_onboard_date", headers: ["计划报到日期", "计划报到日"] },
  { field: "probation_end_date", headers: ["试用期到期日"] },
  { field: "monthly_salary", headers: ["月薪", "monthly_salary"] },
  { field: "effective_date", headers: ["薪资生效日期", "生效日期", "effective_date"] },
  { field: "contract_written_signed", headers: ["已签书面合同", "是否已签书面合同"] },
  { field: "contract_type", headers: ["合同类型", "contract_type"] },
  { field: "contract_term_count", headers: ["固定期限已签次数", "合同次数"] },
  { field: "contract_end", headers: ["合同结束", "合同到期日"] },
  { field: "seniority_start", headers: ["连续工龄起算日", "工龄起算日"] },
  { field: "leave_date", headers: ["离职日期", "leave_date"] },
  { field: "leave_type", headers: ["离职类型", "leave_type"] },
];

export function suggestMapping(headers: string[]): Record<keyof RosterRow, string | null> {
  const mapping = {} as Record<keyof RosterRow, string | null>;
  for (const column of ROSTER_COLUMNS) {
    const hit = headers.find((header) => column.headers.some((alias) => alias.toLowerCase() === header.trim().toLowerCase()));
    mapping[column.field] = hit ?? null;
  }
  return mapping;
}

function cellText(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

function cellBool(value: unknown): boolean | null {
  const text = cellText(value);
  if (!text) return null;
  if (["是", "已签", "true", "1", "Y", "y"].includes(text)) return true;
  if (["否", "未签", "false", "0", "N", "n"].includes(text)) return false;
  return null;
}

function cellNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = cellText(value);
  if (!text) return null;
  const number = Number(text.replace(/,/g, ""));
  return Number.isFinite(number) ? number : null;
}

export function mapRecords(records: Record<string, unknown>[], mapping: Record<keyof RosterRow, string | null>): RosterRow[] {
  return records.map((record) => {
    const row: RosterRow = {};
    for (const column of ROSTER_COLUMNS) {
      const header = mapping[column.field];
      const raw = header ? record[header] : null;
      if (column.field === "monthly_salary" || column.field === "contract_term_count") {
        row[column.field] = cellNumber(raw);
      } else if (column.field === "contract_written_signed") {
        row[column.field] = cellBool(raw);
      } else {
        row[column.field] = cellText(raw);
      }
    }
    return row;
  });
}

const CONTRACT_ALIASES: Record<string, string> = {
  固定期限: "fixed",
  无固定期限: "open_ended",
  任务期限: "task",
  未签: "none",
  fixed: "fixed",
  open_ended: "open_ended",
  task: "task",
  none: "none",
};

function normalizeRow(row: RosterRow): RosterRow {
  const contract = row.contract_type?.trim();
  return {
    ...row,
    status: row.status?.trim() ?? null,
    contract_type: contract ? CONTRACT_ALIASES[contract] ?? contract : contract,
  };
}

function statusOf(value: string | null | undefined, errors: string[], name: string): EmployeeStatus | null {
  if (!value) {
    errors.push(`${name} 缺少状态。`);
    return null;
  }
  const status = STATUS_ALIASES[value.trim()];
  if (!status) errors.push(`${name} 的状态「${value}」无法识别。`);
  return status ?? null;
}

export function previewRosterRows(master: MasterData, rows: RosterRow[]): RosterPreview {
  const added: RosterPreview["added"] = [];
  const changed: RosterPreview["changed"] = [];
  const errors: string[] = [];
  let unchanged = 0;
  rows.map(normalizeRow).forEach((row, index) => {
    const name = row.name?.trim() || `第 ${index + 1} 行`;
    const status = statusOf(row.status, errors, name);
    if (!status) return;
    if (!row.legal_entity_id) errors.push(`${name} 缺少用工主体编码。`);
    const empId = row.emp_id?.trim() || "";
    if (!empId && status !== "pending_onboard") errors.push(`${name} 不是待入职，却没有工号。`);
    if (!empId && status === "pending_onboard") {
      added.push({ key: row.candidate_id || `新待入职-${index + 1}`, name, detail: "待入职，只占编制，不生成工号" });
      return;
    }
    const existing = empId ? master.employees.find((employee) => employee.emp_id === empId) : undefined;
    if (!existing) {
      added.push({ key: empId, name, detail: status === "pending_onboard" ? "导入为待入职" : "新员工" });
      return;
    }
    const salaryChanged = row.monthly_salary != null && row.monthly_salary !== existing.monthly_salary;
    const deptChanged = Boolean(row.dept_id && row.dept_id !== existing.dept_id);
    const managerChanged = row.manager_emp_id != null && row.manager_emp_id !== (existing.manager_emp_id ?? "");
    const levelChanged = Boolean(row.job_level && row.job_level !== existing.job_level);
    const cityChanged = Boolean(row.social_city_code && row.social_city_code !== existing.social_city_code);
    if ((salaryChanged || deptChanged || managerChanged || levelChanged || cityChanged) && !isIsoDate(row.effective_date ?? "")) {
      errors.push(`${name}（${empId}）改了薪资、部门、职级、参保城市或汇报对象，但没有生效日期。`);
    }
    if (row.status && STATUS_ALIASES[row.status] !== existing.status) {
      errors.push(`${name}（${empId}）的状态与现有主数据不同。导入不直接改状态，请在花名册里办理转正或离职。`);
    }
    if (salaryChanged || deptChanged || managerChanged || levelChanged || cityChanged) {
      changed.push({ key: empId, name, detail: "将在确认后更新，并追加履历，不覆盖旧轨迹" });
    } else unchanged += 1;
  });
  return { added, changed, unchanged, errors };
}

export function mergeRoster(master: MasterData, rows: RosterRow[], now: string): MasterData {
  const preview = previewRosterRows(master, rows);
  if (preview.errors.length) throw new WorkspaceRejected(preview.errors[0]);
  const next = structuredClone(master);
  for (const raw of rows) {
    const row = normalizeRow(raw);
    const status = STATUS_ALIASES[row.status!.trim()];
    const empId = row.emp_id?.trim() || "";
    if (!empId && status === "pending_onboard") {
      const event = makeEvent(next, {
        event_type: "confirm_offer",
        status: "confirmed",
        source: "roster-import",
        payload: { ...row },
      }, now, true, "");
      applyConfirmed(next, { event_type: "confirm_offer", status: "confirmed", source: "roster-import", payload: { ...row } }, event, now);
      next.domain_events.push(event);
      continue;
    }
    const existing = next.employees.find((employee) => employee.emp_id === empId);
    if (!existing) {
      const event = makeEvent(next, {
        event_type: "onboard",
        status: "confirmed",
        source: "roster-import",
        payload: {
          ...row,
          emp_id: empId,
          as_status: status === "probation" ? "probation" : "active",
          hire_date: row.hire_date,
          name: row.name,
        },
      }, now, true, "");
      if (status === "pending_onboard") {
        next.employees.push({
          emp_id: empId,
          candidate_id: row.candidate_id ?? null,
          name: row.name ?? "",
          legal_entity_id: row.legal_entity_id ?? "",
          legal_entity_name: row.legal_entity_name ?? "",
          dept_id: row.dept_id ?? "",
          position_id: row.position_id ?? "",
          job_level: row.job_level ?? "",
          manager_emp_id: row.manager_emp_id ?? null,
          status: "pending_onboard",
          employment_type: "劳动合同制",
          hire_date: null,
          planned_onboard_date: row.planned_onboard_date ?? null,
          probation_end_date: null,
          regular_date: null,
          leave_date: null,
          leave_type: null,
          leave_risk_case_id: null,
          social_city_code: row.social_city_code ?? "",
          declared_si_base: null,
          declared_hf_base: null,
          monthly_salary: row.monthly_salary ?? null,
          pay_months: 12,
          contract_written_signed: false,
          contract_sign_date: null,
          contract_type: "none",
          contract_term_count: 0,
          contract_start: null,
          contract_end: null,
          seniority_start: null,
          hc_occupied: true,
          protection: {
            pregnancy: false,
            maternity: false,
            lactation: false,
            medical_period: false,
            work_injury: false,
            long_service_near_retire: false,
          },
          performance_grade: null,
          performance_coef: null,
          nine_box: null,
          annual_bonus_planned: null,
          created_at: now,
          updated_at: now,
        });
      } else if (status === "resigned") {
        applyConfirmed(next, {
          event_type: "onboard",
          status: "confirmed",
          source: "roster-import",
          payload: { ...row, emp_id: empId, as_status: "active", hire_date: row.hire_date },
        }, event, now);
        const hired = next.employees.find((employee) => employee.emp_id === empId)!;
        hired.status = "resigned";
        hired.leave_date = row.leave_date ?? null;
        hired.leave_type = row.leave_type ?? "导入离职";
        hired.hc_occupied = false;
      } else {
        applyConfirmed(next, {
          event_type: "onboard",
          status: "confirmed",
          source: "roster-import",
          payload: {
            ...row,
            emp_id: empId,
            as_status: status,
            hire_date: row.hire_date,
          },
        }, event, now);
      }
      next.domain_events.push(event);
      continue;
    }
    const payload: Record<string, unknown> = {};
    if (row.dept_id && row.dept_id !== existing.dept_id) payload.dept_id = row.dept_id;
    if (row.position_id && row.position_id !== existing.position_id) payload.position_id = row.position_id;
    if (row.job_level && row.job_level !== existing.job_level) payload.job_level = row.job_level;
    if (row.manager_emp_id != null && row.manager_emp_id !== (existing.manager_emp_id ?? "")) payload.manager_emp_id = row.manager_emp_id;
    if (row.social_city_code && row.social_city_code !== existing.social_city_code) payload.social_city_code = row.social_city_code;
    if (row.monthly_salary != null && row.monthly_salary !== existing.monthly_salary) payload.monthly_salary = row.monthly_salary;
    if (Object.keys(payload).length) {
      payload.effective_date = row.effective_date;
      payload.reason = "花名册导入";
      const event = makeEvent(next, {
        event_type: "change_assignment",
        status: "confirmed",
        source: "roster-import",
        emp_id: existing.emp_id,
        effective_date: row.effective_date,
        payload,
      }, now, true, "");
      applyConfirmed(next, {
        event_type: "change_assignment",
        status: "confirmed",
        source: "roster-import",
        emp_id: existing.emp_id,
        effective_date: row.effective_date,
        payload,
      }, event, now);
      next.domain_events.push(event);
    }
  }
  return next;
}
