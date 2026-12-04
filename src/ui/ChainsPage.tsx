import { unusedLeavePay } from "../domain/chains";
import { annualLeave } from "../domain/phase3";
import { countHeadcount, findByEmpId, listOnJob, listOrgHealthPopulation, listPayrollPopulation, severanceNBase } from "../domain/queries";
import type { MasterData } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { Button } from "./widgets";

export function ChainsPage({
  master,
  store,
  asOf,
  run,
}: {
  master: MasterData;
  store: WorkspaceStore;
  asOf: string;
  run: (work: () => Promise<string | void>) => Promise<void>;
}) {
  const su = findByEmpId(master, "E00001");
  const feng = findByEmpId(master, "E00012");
  const ma = findByEmpId(master, "E00008");
  const locked = master.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11" && row.status === "locked");
  const budget = master.merit_budgets.find((row) => row.dept_id === "D01" && row.year === 2027);
  const suLeave = su ? annualLeave(su, master, 2026).remaining : null;
  const fengLeave = feng ? annualLeave(feng, master, 2026).remaining : null;
  const qiao = master.candidates.find((item) => item.name === "乔南枝");
  const qiaoEmp = qiao?.emp_id ? findByEmpId(master, qiao.emp_id) : undefined;
  return (
    <div className="space-y-4 text-sm leading-6 text-[#1E3A5F]">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold">四条链路</h2>
        <p className="mt-1">下面用已有的主数据事件把模块串起来。必核种子不在这里改：林知夏已锁应发 {locked?.gross_pay ?? "—"}、实发 {locked?.net_pay ?? "—"}；苏晚晴未休年假 {suLeave ?? "—"} 天；马兰舟月薪 {ma?.monthly_salary ?? "—"}；咨询一部 2027 年预算 {budget?.pool ?? "—"}。演示沙盒刷新后回到样例。</p>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="font-semibold">链路 A · 招录入职</h3>
        <p>规划缺口在招聘流程里按部门编制显示。简历初筛确认绿灯后，按候选人编号记为初筛通过，初筛前不能发测评。评分卡和定薪页要先选候选人编号，确认后才写回，不用姓名配对。待入职只占编制。报到走花名册同一条入职。</p>
        <p className="mt-1">当前占用编制 {countHeadcount(master)}，在职发薪 {listPayrollPopulation(master).length} 人，组织体检 {listOrgHealthPopulation(master).length} 人。</p>
        {qiao ? <p>乔南枝 {qiao.candidate_id}{qiaoEmp ? ` 已报到 ${qiaoEmp.emp_id}，月薪 ${qiaoEmp.monthly_salary ?? "—"}` : qiao.status === "pending_onboard" ? " 待入职，尚未进入发薪" : ` 阶段 ${qiao.ats_stage ?? qiao.status}`}。</p> : null}
        <Button className="mt-2" onClick={() => void run(async () => {
          const demand = await store.commitDraft({
            event_type: "recruiting_demand_save",
            status: "confirmed",
            source: "chain-a",
            payload: { dept_id: "D01", position_id: "POS-AS", opened_on: "2026-11-01", hc_gap: 1, channel: "内推", channel_cost: 3000 },
          });
          const passed = await store.commitDraft({
            event_type: "ats_advance",
            status: "confirmed",
            source: "chain-a",
            payload: { ats_stage: "screening_pass", name: "乔南枝", channel: "内推", dept_id: "D01", position_id: "POS-AS", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司", job_level: "P3", social_city_code: "EX-CW" },
          });
          const created = (await store.loadMaster()).candidates.find((item) => item.name === "乔南枝" && item.ats_stage === "screening_pass");
          if (!created) return passed.message;
          await store.commitDraft({
            event_type: "assessment_save",
            status: "confirmed",
            source: "chain-a",
            candidate_id: created.candidate_id,
            payload: { candidate_id: created.candidate_id, status: "confirmed", summary: "初筛通过后的测评", openness: 4 },
          });
          await store.commitDraft({
            event_type: "scorecard_conclusion",
            status: "confirmed",
            source: "chain-a",
            candidate_id: created.candidate_id,
            payload: { candidate_id: created.candidate_id, title: "顾问助理匹配" },
          });
          const offered = await store.commitDraft({
            event_type: "confirm_offer",
            status: "confirmed",
            source: "chain-a",
            candidate_id: created.candidate_id,
            payload: {
              candidate_id: created.candidate_id,
              name: "乔南枝",
              legal_entity_id: "LE-CW",
              legal_entity_name: "澄湾咨询服务有限公司",
              dept_id: "D01",
              position_id: "POS-AS",
              job_level: "P3",
              social_city_code: "EX-CW",
              planned_onboard_date: asOf,
              expected_monthly_salary: 9000,
            },
          });
          const onboarded = await store.commitDraft({
            event_type: "onboard",
            status: "confirmed",
            source: "chain-a",
            candidate_id: created.candidate_id,
            payload: { candidate_id: created.candidate_id, hire_date: asOf, as_status: "probation", monthly_salary: 9000 },
          });
          return `${demand.message} ${passed.message} ${offered.message} ${onboarded.message}`;
        })}>用乔南枝走完招录入职</Button>
        <p className="mt-2 text-[#1E3A5F]/75">预期月薪 9000 会在报到后进入发薪。若录用时月薪留空，报到后仍显示「—」，不按 0 元算薪。这一步不改许南星和梁候舟。</p>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="font-semibold">链路 B · 月度算薪与多城调基</h3>
        <p>社保调基页已带入花名册里的示意澄湾、示意临江、示意北岸，确认后只改申报基数。三薪核对确认后，加班费写入当月考勤。算薪页点归集就会带上，不必再导入。锁账请用还没有锁定的月份，不要锁林知夏的 2026-11。春节默认仍是除夕至初四共 5 天。</p>
        <p>赵小满 E00005 的补偿月均现在按已锁定应发计算：{severanceNBase(master, "E00005", asOf).average ?? "还没有已锁定应发，不改用申报基数代替"}。当年新入职的吴寄南在调基页按起薪带入月均，不把申报基数当成补偿基数。</p>
        <Button className="mt-2" onClick={() => void run(async () => {
          const before = severanceNBase(await store.loadMaster(), "E00005", asOf).average;
          await store.commitDraft({
            event_type: "si_base_adjust",
            status: "confirmed",
            source: "chain-b",
            emp_id: "E00005",
            payload: { emp_id: "E00005", si_base: 8000, hf_base: 8000 },
          });
          const after = severanceNBase(await store.loadMaster(), "E00005", asOf).average;
          const attendance = await store.commitDraft({
            event_type: "attendance_upsert",
            status: "confirmed",
            source: "chain-b",
            emp_id: "E00005",
            payload: { emp_id: "E00005", period: "2026-09", overtime_pay: 800, deduction_pay: 0, holiday_triple_hours: 0, status: "draft" },
          });
          return `调基前补偿月均 ${before ?? "空"}，调基后仍是 ${after ?? "空"}。${attendance.message} 到算薪账期打开 2026-09 点归集，赵小满的应发会自动加上 800 元加班费。不要锁定 2026-11。`;
        })}>为赵小满记调基和 9 月加班</Button>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="font-semibold">链路 C · 年终考评、避坑与调薪</h3>
        <p>绩效确认只写档位。年终奖页读取已锁定月份的累计应纳税所得额；压低年终奖时，差额写入次月待发，归集时自动进入应发。调薪仍走花名册生效日，不改已锁账期。咨询一部预算保持 {budget?.pool ?? "—"} 元。人效页重新打开就会载入这些变化，公式不变。</p>
        <Button className="mt-2" onClick={() => void run(async () => {
          const before = findByEmpId(await store.loadMaster(), "E00005");
          await store.commitDraft({
            event_type: "performance_calibration",
            status: "confirmed",
            source: "chain-c",
            emp_id: "E00005",
            payload: { emp_id: "E00005", grade: "甲", coef: 1.1 },
          });
          const bonus = await store.commitDraft({
            event_type: "bonus_optimization",
            status: "confirmed",
            source: "chain-c",
            emp_id: "E00005",
            payload: {
              emp_id: "E00005",
              original_bonus: 12000,
              suggested_bonus: 8000,
              pending_payout: { amount: 4000, target_period: "2027-01", reason: "年终奖避坑差额" },
            },
          });
          const after = findByEmpId(await store.loadMaster(), "E00005");
          return `${bonus.message} 赵小满绩效已记为甲，九宫格仍是 ${after?.nine_box ?? "未填"}（原来 ${before?.nine_box ?? "未填"}）。差额在 2027-01 待发。`;
        })}>为赵小满记绩效和年终奖差额</Button>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="font-semibold">链路 D · 合规风控</h3>
        <p>到离职补偿测算，测算对象选冯见鹿 E00012。他种子里已有孕期保护，未休年假 {fengLeave ?? "—"} 天，折算额 {unusedLeavePay(feng?.monthly_salary ?? null, fengLeave ?? 0).toFixed(2)} 元，载入后出现禁止解除红线。不要改苏晚晴的种子：她未休年假仍是 {suLeave ?? "—"} 天，风险仍由缺失录用条件确认书引起。生成文书不会办理解除，也不会清掉保护标记。马兰舟的培训上限不进入补偿基数。</p>
        <p>在职人数 {listOnJob(master).length}。组织树与发薪、考勤使用同一批在职和试用期人员，待入职不在里面。</p>
      </section>
    </div>
  );
}
