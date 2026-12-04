import { daysBetween, reachedAnniversary } from "./dates";
import type { Employee } from "./types";

export type LightLevel = "green" | "yellow" | "red";

export interface ComplianceLight {
  code: "contract_unsigned" | "contract_renewal" | "open_ended_required" | "probation_due" | "clear";
  level: LightLevel;
  message: string;
}

export function complianceLights(employee: Employee, asOf: string): ComplianceLight[] {
  if (employee.status === "pending_onboard" || employee.status === "resigned") return [];
  const lights: ComplianceLight[] = [];

  if (!employee.contract_written_signed && employee.hire_date) {
    const days = daysBetween(employee.hire_date, asOf);
    if (days >= 30) {
      lights.push({
        code: "contract_unsigned",
        level: "red",
        message: `入职已满 ${days} 天仍未签订书面劳动合同，存在双倍工资差额风险`,
      });
    } else if (days > 15) {
      lights.push({
        code: "contract_unsigned",
        level: "yellow",
        message: `入职已超过 15 天（第 ${days} 天），尚未签订书面劳动合同`,
      });
    }
  }

  if (employee.contract_type === "fixed" && employee.contract_end) {
    const days = daysBetween(asOf, employee.contract_end);
    if (days < 0) {
      lights.push({
        code: "contract_renewal",
        level: "red",
        message: `固定期限劳动合同已于 ${employee.contract_end} 到期`,
      });
    } else if (days <= 45) {
      lights.push({
        code: "contract_renewal",
        level: "yellow",
        message: `劳动合同将于 ${employee.contract_end} 到期，还有 ${days} 天`,
      });
    }
    const seniorityStart = employee.seniority_start || employee.hire_date;
    const longService = seniorityStart ? reachedAnniversary(seniorityStart, asOf, 10) : false;
    if (employee.contract_term_count >= 2 || longService) {
      const reason = employee.contract_term_count >= 2 ? "固定期限已签满 2 次" : "连续工龄已满 10 年";
      lights.push({
        code: "open_ended_required",
        level: "red",
        message: `${reason}，本次续签须签无固定期限合同`,
      });
    }
  }

  if (employee.status === "probation" && employee.probation_end_date) {
    const days = daysBetween(asOf, employee.probation_end_date);
    if (days < 0) {
      lights.push({
        code: "probation_due",
        level: "yellow",
        message: `试用期已于 ${employee.probation_end_date} 到期，请核对本机转正记录`,
      });
    } else if (days <= 15) {
      lights.push({
        code: "probation_due",
        level: "yellow",
        message: `距转正日期 ${employee.probation_end_date} 还有 ${days} 天。这是本机提醒，不替代多账号评审`,
      });
    }
  }

  if (!lights.length) {
    lights.push({ code: "clear", level: "green", message: "暂无合同或试用期预警" });
  }
  return lights;
}

export function worstLevel(lights: ComplianceLight[]): LightLevel {
  if (lights.some((light) => light.level === "red")) return "red";
  if (lights.some((light) => light.level === "yellow")) return "yellow";
  return "green";
}
