/** 未填月薪是空值。待入职上遗留的 0 只是占位，不是 0 元工资。 */
export function isSalaryFilled(salary: number | null | undefined, status?: string): boolean {
  if (salary == null || !Number.isFinite(salary)) return false;
  if (status === "pending_onboard" && salary === 0) return false;
  return true;
}

export function normalizeSalary(salary: number | null | undefined, status?: string): number | null {
  return isSalaryFilled(salary, status) ? salary! : null;
}

export function formatSalary(salary: number | null | undefined, status?: string): string {
  const value = normalizeSalary(salary, status);
  if (value == null) return "—";
  return `${value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元`;
}

/** 表单没填返回 null；字段根本没出现返回 undefined。 */
export function salaryFromPayload(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

export function resolveOnboardSalary(
  provided: unknown,
  current: number | null | undefined,
  currentStatus: string | undefined,
  fallback: number | null | undefined,
): number | null {
  const parsed = salaryFromPayload(provided);
  if (typeof parsed === "number") return parsed;
  if (parsed === undefined && isSalaryFilled(current, currentStatus)) return current!;
  if (isSalaryFilled(fallback)) return fallback!;
  return null;
}
