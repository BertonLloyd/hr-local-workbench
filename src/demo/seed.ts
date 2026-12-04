import { createEmptyMaster, emptyProtection } from "../domain/defaults";
import type { Employee, MasterData, SalaryHistory } from "../domain/types";

const AT = "2026-12-01T00:00:00.000Z";

function employee(partial: Pick<Employee, "emp_id" | "name" | "legal_entity_id" | "legal_entity_name" | "dept_id" | "position_id" | "job_level" | "manager_emp_id" | "status" | "hire_date" | "social_city_code" | "monthly_salary"> & Partial<Employee>): Employee {
  const hire = partial.hire_date;
  return {
    candidate_id: null,
    planned_onboard_date: null,
    probation_end_date: null,
    regular_date: partial.status === "active" ? hire : null,
    leave_date: null,
    leave_type: null,
    leave_risk_case_id: null,
    employment_type: "劳动合同制",
    declared_si_base: partial.monthly_salary,
    declared_hf_base: partial.monthly_salary,
    pay_months: 12,
    contract_written_signed: true,
    contract_sign_date: hire,
    contract_type: "fixed",
    contract_term_count: 1,
    contract_start: hire,
    contract_end: "2027-12-31",
    seniority_start: hire,
    hc_occupied: partial.status !== "resigned",
    first_work_date: hire,
    protection: emptyProtection(),
    performance_grade: null,
    performance_coef: null,
    nine_box: null,
    annual_bonus_planned: null,
    created_at: AT,
    updated_at: AT,
    ...partial,
  };
}

function history(partial: Omit<SalaryHistory, "history_id" | "created_at" | "position_id" | "legal_entity_id"> & { history_id: string; position_id?: string; legal_entity_id?: string }, employeeRow: Employee): SalaryHistory {
  return {
    position_id: employeeRow.position_id,
    legal_entity_id: employeeRow.legal_entity_id,
    created_at: AT,
    ...partial,
  };
}

export function createDemoMaster(): MasterData {
  const master = createEmptyMaster();
  master.legal_entities = [
    { legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司" },
    { legal_entity_id: "LE-LJ", legal_entity_name: "临江澄湾顾问中心" },
    { legal_entity_id: "LE-BA", legal_entity_name: "北岸共享服务中心" },
  ];
  master.departments = [
    { dept_id: "D01", name: "咨询一部", parent_dept_id: null, manager_emp_id: "E00002", hc_plan: 8, legal_entity_id: "LE-CW" },
    { dept_id: "D02", name: "人事行政", parent_dept_id: null, manager_emp_id: "E00003", hc_plan: 4, legal_entity_id: "LE-CW" },
    { dept_id: "D03", name: "临江项目", parent_dept_id: "D01", manager_emp_id: "E00004", hc_plan: 5, legal_entity_id: "LE-LJ" },
    { dept_id: "D04", name: "北岸交付", parent_dept_id: "D01", manager_emp_id: "E00011", hc_plan: 4, legal_entity_id: "LE-BA" },
  ];
  master.positions = [
    { position_id: "POS-DIR", name: "咨询总监", sequence: "专业", job_level: "P8", dept_id: "D01" },
    { position_id: "POS-CON", name: "咨询顾问", sequence: "专业", job_level: "P6", dept_id: "D01" },
    { position_id: "POS-HR", name: "人事主管", sequence: "专业", job_level: "P5", dept_id: "D02" },
    { position_id: "POS-AN", name: "分析师", sequence: "专业", job_level: "P4", dept_id: "D03" },
    { position_id: "POS-REC", name: "招聘专员", sequence: "专业", job_level: "P3", dept_id: "D04" },
    { position_id: "POS-AS", name: "顾问助理", sequence: "专业", job_level: "P3", dept_id: "D01" },
  ];
  const rows: Employee[] = [
    employee({
      emp_id: "E00001", name: "苏晚晴", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01", position_id: "POS-CON", job_level: "P6", manager_emp_id: "E00002", status: "active",
      hire_date: "2022-03-01", first_work_date: "2014-03-01", social_city_code: "EX-CW", monthly_salary: 21600,
      nine_box: "中坚", performance_grade: "乙", performance_coef: 1,
    }),
    employee({
      emp_id: "E00002", name: "何清越", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01", position_id: "POS-DIR", job_level: "P8", manager_emp_id: null, status: "active",
      hire_date: "2019-07-01", social_city_code: "EX-CW", monthly_salary: 32800,
      contract_type: "open_ended", contract_end: null, contract_term_count: 1,
    }),
    employee({
      emp_id: "E00003", name: "林知夏", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D02", position_id: "POS-HR", job_level: "P5", manager_emp_id: "E00002", status: "active",
      hire_date: "2024-03-01", social_city_code: "EX-CW", monthly_salary: 14880, contract_end: "2027-03-01",
    }),
    employee({
      emp_id: "E00004", name: "陈予安", legal_entity_id: "LE-LJ", legal_entity_name: "临江澄湾顾问中心",
      dept_id: "D03", position_id: "POS-AN", job_level: "P4", manager_emp_id: "E00002", status: "active",
      hire_date: "2023-05-08", social_city_code: "EX-LJ", monthly_salary: 12100,
    }),
    employee({
      emp_id: "E00005", name: "赵小满", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01", position_id: "POS-AS", job_level: "P3", manager_emp_id: "E00001", status: "probation",
      hire_date: "2026-09-01", social_city_code: "EX-CW", monthly_salary: 8600,
      probation_end_date: "2026-12-15", regular_date: null, contract_end: "2029-08-31",
    }),
    employee({
      emp_id: "E00006", name: "吴寄南", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D02", position_id: "POS-AS", job_level: "P3", manager_emp_id: "E00003", status: "active",
      hire_date: "2026-11-13", social_city_code: "EX-CW", monthly_salary: 7800,
      contract_written_signed: false, contract_sign_date: null, contract_type: "none", contract_term_count: 0,
      contract_start: null, contract_end: null,
    }),
    employee({
      emp_id: "E00007", name: "郑书衡", legal_entity_id: "LE-BA", legal_entity_name: "北岸共享服务中心",
      dept_id: "D04", position_id: "POS-CON", job_level: "P5", manager_emp_id: "E00011", status: "active",
      hire_date: "2026-10-20", social_city_code: "EX-BA", monthly_salary: 13200,
      contract_written_signed: false, contract_sign_date: null, contract_type: "none", contract_term_count: 0,
      contract_start: null, contract_end: null,
    }),
    employee({
      emp_id: "E00008", name: "马兰舟", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01", position_id: "POS-CON", job_level: "P6", manager_emp_id: "E00002", status: "active",
      hire_date: "2021-01-04", social_city_code: "EX-CW", monthly_salary: 19800,
      contract_term_count: 2, contract_end: "2027-01-05",
    }),
    employee({
      emp_id: "E00009", name: "蒋怀山", legal_entity_id: "LE-LJ", legal_entity_name: "临江澄湾顾问中心",
      dept_id: "D03", position_id: "POS-AN", job_level: "P5", manager_emp_id: "E00004", status: "active",
      hire_date: "2014-08-01", social_city_code: "EX-LJ", monthly_salary: 15400,
      seniority_start: "2016-06-01", contract_term_count: 1, contract_end: "2027-01-10",
    }),
    employee({
      emp_id: "E00010", name: "沈照野", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01", position_id: "POS-AN", job_level: "P4", manager_emp_id: "E00002", status: "resigned",
      hire_date: "2020-01-06", social_city_code: "EX-CW", monthly_salary: 11000,
      leave_date: "2026-10-31", leave_type: "主动离职", hc_occupied: false,
    }),
    employee({
      emp_id: "E00011", name: "陈予安", legal_entity_id: "LE-BA", legal_entity_name: "北岸共享服务中心",
      dept_id: "D04", position_id: "POS-REC", job_level: "P3", manager_emp_id: "E00002", status: "active",
      hire_date: "2025-02-17", social_city_code: "EX-BA", monthly_salary: 9300,
    }),
    employee({
      emp_id: "E00012", name: "冯见鹿", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D02", position_id: "POS-HR", job_level: "P4", manager_emp_id: "E00003", status: "active",
      hire_date: "2023-11-01", social_city_code: "EX-CW", monthly_salary: 10500,
      protection: { ...emptyProtection(), pregnancy: true },
    }),
    employee({
      emp_id: "E00013", name: "梁候舟", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01", position_id: "POS-AS", job_level: "P3", manager_emp_id: "E00001", status: "pending_onboard",
      hire_date: null, social_city_code: "EX-CW", monthly_salary: null,
      planned_onboard_date: "2026-12-20", hc_occupied: true, contract_written_signed: false,
      contract_type: "none", contract_term_count: 0, contract_sign_date: null, contract_start: null,
      contract_end: null, seniority_start: null, declared_si_base: null, declared_hf_base: null, regular_date: null,
    }),
  ];
  master.employees = rows;
  master.salary_history = [
    history({ history_id: "H000001", emp_id: "E00003", effective_date: "2024-03-01", change_type: "hire", dept_id: "D02", job_level: "P5", manager_emp_id: "E00002", monthly_salary: 14000, social_city_code: "EX-CW", reason: "入职" }, rows[2]),
    history({ history_id: "H000002", emp_id: "E00003", effective_date: "2025-04-01", change_type: "salary", dept_id: "D02", job_level: "P5", manager_emp_id: "E00002", monthly_salary: 14880, social_city_code: "EX-CW", reason: "年度调薪" }, rows[2]),
  ];
  let historySerial = master.salary_history.length;
  for (const person of master.employees) {
    if (person.monthly_salary == null || !person.hire_date) continue;
    if (master.salary_history.some((row) => row.emp_id === person.emp_id)) continue;
    historySerial += 1;
    master.salary_history.push(history({
      history_id: `H${String(historySerial).padStart(6, "0")}`,
      emp_id: person.emp_id,
      effective_date: person.hire_date,
      change_type: "hire",
      dept_id: person.dept_id,
      job_level: person.job_level,
      manager_emp_id: person.manager_emp_id,
      monthly_salary: person.monthly_salary,
      social_city_code: person.social_city_code,
      reason: "入职",
    }, person));
  }
  master.monthly_payroll = [
    {
      period: "2026-10", emp_id: "E00003", legal_entity_id: "LE-CW", status: "locked",
      social_city_code: "EX-CW", gross_pay: 14200, net_pay: 11120, si_base: 14200, hf_base: 14200,
      employer_cost: 4800, locked_at: "2026-11-05T02:00:00.000Z",
    },
    {
      period: "2026-11", emp_id: "E00003", legal_entity_id: "LE-CW", status: "locked",
      social_city_code: "EX-CW", gross_pay: 14880, net_pay: 11640, si_base: 14880, hf_base: 14880,
      employer_cost: 5100, locked_at: "2026-12-02T02:00:00.000Z",
    },
    {
      period: "2026-12", emp_id: "E00001", legal_entity_id: "LE-CW", status: "draft",
      social_city_code: "EX-CW", gross_pay: 21600, net_pay: 16800, si_base: 21600, hf_base: 21600,
      employer_cost: 7400, locked_at: null,
    },
  ];
  master.monthly_attendance = [
    {
      period: "2026-11", emp_id: "E00003", legal_entity_id: "LE-CW", status: "locked",
      work_days: 21, overtime_hours: 4, absence_days: 0, holiday_triple_hours: 0,
      locked_at: "2026-12-02T02:00:00.000Z",
    },
  ];
  master.monthly_business = [
    {
      period: "2026-11", emp_id: "E00003", legal_entity_id: "LE-CW", status: "draft",
      output_value: 46000, note: "虚构项目产值", locked_at: null,
    },
  ];
  master.merit_budgets = [{ dept_id: "D01", year: 2027, pool: 10000 }];
  master.training_records = [{
    training_id: "TR0001",
    emp_id: "E00008",
    title: "咨询方法专项培训",
    signed_on: "2026-01-15",
    train_start: "2026-02-01",
    train_end: "2026-02-28",
    service_start: "2026-01-01",
    service_end: "2027-12-31",
    fee: 24000,
    kind: "special",
  }];
  master.candidates = [
    {
      candidate_id: "C00021",
      name: "许南星",
      legal_entity_id: "LE-CW",
      legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01",
      position_id: "POS-AS",
      job_level: "P3",
      social_city_code: "EX-CW",
      status: "pending_onboard",
      emp_id: null,
      planned_onboard_date: "2026-12-18",
      expected_monthly_salary: 8000,
      hc_occupied: true,
      created_at: AT,
      updated_at: AT,
    },
  ];
  return master;
}

export const DEMO_AS_OF = "2026-12-03";
export const LOCKED_PAYROLL_EMP = "E00003";
export const LOCKED_PAYROLL_PERIOD = "2026-11";
export const DUPLICATE_NAME = "陈予安";
