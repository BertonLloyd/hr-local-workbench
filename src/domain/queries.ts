import type { Employee, MasterData, MonthlyPayroll } from "./types";

export interface ListFilter {
  legal_entity_id?: string | null;
  dept_id?: string | null;
  status?: Employee["status"] | "all" | null;
  social_city_code?: string | null;
}

export function isOnJob(employee: Employee): boolean {
  return employee.status === "probation" || employee.status === "active";
}

export function employeeOccupiesHc(employee: Employee): boolean {
  return employee.status === "pending_onboard" || employee.status === "probation" || employee.status === "active";
}

function matchEntity(legalEntityId: string, filter?: ListFilter): boolean {
  return !filter?.legal_entity_id || legalEntityId === filter.legal_entity_id;
}

export function listOnJob(master: MasterData, filter?: ListFilter): Employee[] {
  return master.employees.filter((employee) => isOnJob(employee) && matchEntity(employee.legal_entity_id, filter) && matchDept(employee, filter));
}

export function listPayrollPopulation(master: MasterData, filter?: ListFilter): Employee[] {
  return listOnJob(master, filter);
}

export function listAttendancePopulation(master: MasterData, filter?: ListFilter): Employee[] {
  return listOnJob(master, filter);
}

export function listOrgHealthPopulation(master: MasterData, filter?: ListFilter): Employee[] {
  return listOnJob(master, filter);
}

function matchDept(employee: Employee, filter?: ListFilter): boolean {
  return !filter?.dept_id || employee.dept_id === filter.dept_id;
}

export function countHeadcount(master: MasterData, filter?: ListFilter): number {
  const fromEmployees = master.employees.filter(
    (employee) => employeeOccupiesHc(employee) && matchEntity(employee.legal_entity_id, filter) && matchDept(employee, filter),
  ).length;
  const fromCandidates = master.candidates.filter(
    (candidate) =>
      candidate.status === "pending_onboard" &&
      candidate.hc_occupied &&
      !candidate.emp_id &&
      matchEntity(candidate.legal_entity_id, filter) &&
      (!filter?.dept_id || candidate.dept_id === filter.dept_id),
  ).length;
  return fromEmployees + fromCandidates;
}

export function requireEmployee(master: MasterData, empId: string): Employee {
  const found = master.employees.find((employee) => employee.emp_id === empId);
  if (!found) throw new Error(`找不到工号 ${empId}`);
  return found;
}

export function findByEmpId(master: MasterData, empId: string): Employee | undefined {
  return master.employees.find((employee) => employee.emp_id === empId);
}

export function duplicateNameGroups(employees: Employee[]): Array<{ name: string; emp_ids: string[] }> {
  const grouped = new Map<string, string[]>();
  for (const employee of employees) {
    const list = grouped.get(employee.name) ?? [];
    list.push(employee.emp_id);
    grouped.set(employee.name, list);
  }
  return [...grouped.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([name, emp_ids]) => ({ name, emp_ids }));
}

export interface SeveranceBase {
  emp_id: string;
  periods: Array<{ period: string; gross_pay: number }>;
  average: number | null;
  note: string;
}

export function severanceNBase(master: MasterData, empId: string, asOf: string): SeveranceBase {
  const employee = requireEmployee(master, empId);
  const anchor = (employee.leave_date ?? asOf).slice(0, 7);
  const locked = master.monthly_payroll
    .filter((row) => row.emp_id === empId && row.status === "locked" && row.period < anchor)
    .sort((a, b) => (a.period < b.period ? 1 : -1))
    .slice(0, 12)
    .sort((a, b) => (a.period < b.period ? -1 : 1));
  const average = locked.length
    ? Math.round((locked.reduce((sum, row) => sum + row.gross_pay, 0) / locked.length) * 100) / 100
    : null;
  return {
    emp_id: empId,
    periods: locked.map((row) => ({ period: row.period, gross_pay: row.gross_pay })),
    average,
    note: "N 取离职日所在月之前、已锁定月度工资的应发，最多 12 个月。没有离职日时，以基准日所在月为界。申报基数不参与。",
  };
}

export function payrollRow(master: MasterData, period: string, empId: string): MonthlyPayroll | undefined {
  return master.monthly_payroll.find((row) => row.period === period && row.emp_id === empId);
}
