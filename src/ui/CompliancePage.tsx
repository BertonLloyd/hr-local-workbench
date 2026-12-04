import { complianceLights, worstLevel } from "../domain/compliance";
import type { MasterData } from "../domain/types";
import { cityName, deptName } from "./labels";

export function CompliancePage({ master, asOf }: { master: MasterData; asOf: string }) {
  const rows = master.employees
    .map((employee) => ({ employee, lights: complianceLights(employee, asOf) }))
    .filter((row) => row.lights.some((light) => light.level !== "green"));
  return (
    <section className="rounded-2xl bg-white p-4 shadow-card">
      <h2 className="text-base font-semibold text-[#1E3A5F]">劳动合规红绿灯</h2>
      <p className="mt-1 text-sm leading-6 text-[#1E3A5F]/80">
        基准日 {asOf}。未签书面合同：入职超过 15 天为黄灯，满 30 天为红灯，并提示双倍工资差额风险。固定期限合同到期前 45 天提醒。已签满 2 次或连续工龄满 10 年，标红「本次续签须签无固定期限合同」。试用期距转正不超过 15 天提醒，只记在本机，不替代多账号评审。待入职和离职不参与。
      </p>
      {rows.length === 0 ? <p className="mt-6 text-sm text-[#1E3A5F]/70">当前没有需要处理的预警。</p> : (
        <ul className="mt-4 space-y-3">
          {rows.map(({ employee, lights }) => (
            <li key={employee.emp_id} className="rounded-xl bg-[#F8F6F1] p-3 text-sm">
              <p className="font-medium text-[#1E3A5F]">{employee.name} · {employee.emp_id} · {deptName(master, employee.dept_id)} · {cityName(master, employee.social_city_code)}</p>
              <ul className="mt-1 space-y-1">
                {lights.filter((light) => light.level !== "green").map((light) => (
                  <li key={light.code} className={light.level === "red" ? "text-[#D94343]" : "text-[#D9822B]"}>
                    {worstLevel([light]) === "red" ? "红灯" : "黄灯"} · {light.message}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
