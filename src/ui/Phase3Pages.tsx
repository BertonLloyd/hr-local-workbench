import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { daysBetween } from "../domain/dates";
import { annualLeave, bandFor, defaultBand, medicalView, suggestRaise } from "../domain/phase3";
import { downloadBuffer } from "../domain/excel";
import { listOnJob } from "../domain/queries";
import type { MasterData } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { deptName, displaySalary, positionName, yuan } from "./labels";
import { Button, Field, SelectField } from "./widgets";

function peopleOf(master: MasterData) {
  return listOnJob(master);
}

const KIND_LABEL: Record<string, string> = {
  pregnancy: "孕期",
  maternity: "产期",
  lactation: "哺乳期",
  paternity: "陪产假",
  parental: "育儿假",
};

export function LeavePage({ master, store, asOf, run }: { master: MasterData; store: WorkspaceStore; asOf: string; run: (work: () => Promise<string | void>) => Promise<void> }) {
  const year = Number(asOf.slice(0, 4));
  const people = peopleOf(master);
  const [empId, setEmpId] = useState(people[0]?.emp_id ?? "");
  const person = people.find((item) => item.emp_id === empId);
  const annual = person ? annualLeave(person, master, year) : null;
  const medical = person ? medicalView(person, master, asOf) : null;
  const comp = master.comp_time.filter((item) => item.emp_id === empId);
  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">假勤与医疗期</h2>
        <p className="mt-1 text-sm leading-6">法定年假按累计工作满 1 年 5 天、满 10 年 10 天、满 20 年 15 天。入职当年按剩余日历天数折算，不足 1 天不享受。医疗期按实际工龄和本单位工龄分档。</p>
        <SelectField label="人员" value={empId} onChange={(event) => setEmpId(event.target.value)}>
          {people.map((item) => <option key={item.emp_id} value={item.emp_id}>{item.name} {item.emp_id}</option>)}
        </SelectField>
        {person && annual && medical ? (
          <div className="mt-3 space-y-2 text-sm leading-6">
            <p>首次参加工作 {person.first_work_date ?? "未填"}，入职 {person.hire_date ?? "未填"}。</p>
            <p>法定基数 {annual.base ?? "—"} 天，折算后 {annual.prorated ?? "—"} 天，福利年假 {annual.welfare} 天，已休 {annual.used} 天，剩余未休 {annual.remaining ?? "—"} 天。</p>
            <p className="text-[#1E3A5F]/75">{annual.note}</p>
            <p>医疗期 {medical.months ?? "—"} 个月，计算周期 {medical.cycleMonths ?? "—"} 个月，已登记病休 {medical.sickDays} 天，剩余约 {medical.remainingDays ?? "—"} 天。</p>
            <p className="text-[#1E3A5F]/75">{medical.note}</p>
            {medical.remainingDays != null && medical.remainingDays <= 30 ? <p className="text-[#D94343]">医疗期剩余不多，请人工复核。</p> : null}
          </div>
        ) : null}
        <form className="mt-3 grid gap-3 md:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "leave_account_save",
              status: "confirmed",
              source: "leave-ledger",
              emp_id: empId,
              payload: {
                emp_id: empId,
                year,
                used_annual_days: Number(data.get("used") ?? 0),
                welfare_days: Number(data.get("welfare") ?? 0),
                sick_days: Number(data.get("sick") ?? 0),
              },
            });
            return result.message;
          });
        }}>
          <Field label="已休年假天数" name="used" defaultValue={annual?.used ?? 0} />
          <Field label="福利年假天数" name="welfare" defaultValue={annual?.welfare ?? 0} />
          <Field label="本周期病休天数" name="sick" defaultValue={medical?.sickDays ?? 0} />
          <div className="md:col-span-3"><Button type="submit">保存假勤</Button></div>
        </form>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="font-semibold text-[#1E3A5F]">调休池</h3>
        <p className="mt-1 text-sm">三薪核对里选「安排调休」并确认写回后，休息日加班小时会记到这里。也可以手工补记。默认六个月到期，也可选年底清零。</p>
        {comp.length === 0 ? <p className="mt-2 text-sm text-[#1E3A5F]/70">还没有调休。</p> : (
          <ul className="mt-2 text-sm">
            {comp.map((item) => {
              const left = item.hours - item.used_hours;
              const warn = item.expires_on <= asOf;
              return <li key={item.entry_id} className={warn ? "text-[#D94343]" : ""}>{item.earned_on} 获得 {item.hours} 小时，剩余 {left} 小时，{item.expires_on} 到期{warn ? "，已到期" : ""}</li>;
            })}
          </ul>
        )}
        <form className="mt-3 grid gap-3 md:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "comp_time_grant",
              status: "confirmed",
              source: "leave-ledger",
              emp_id: empId,
              payload: { emp_id: empId, hours: Number(data.get("hours")), earned_on: String(data.get("date")), expire_mode: String(data.get("mode")) },
            });
            return result.message;
          });
        }}>
          <Field label="小时" name="hours" defaultValue="8" />
          <Field label="发生日期（年-月-日）" name="date" placeholder="年-月-日" defaultValue={asOf} />
          <SelectField label="有效期" name="mode" defaultValue="six_months">
            <option value="six_months">六个月</option>
            <option value="year_end">年底清零</option>
          </SelectField>
          <div className="md:col-span-3"><Button type="submit">记入调休</Button></div>
        </form>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="font-semibold text-[#1E3A5F]">三期与相关假期</h3>
        <p className="mt-1 text-sm">登记后会点亮花名册保护标记，离职测算能看见，但不会自动解除。</p>
        <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "protection_period_save",
              status: "confirmed",
              source: "leave-ledger",
              emp_id: empId,
              payload: {
                emp_id: empId,
                kind: String(data.get("kind")),
                start_date: String(data.get("start")),
                end_date: String(data.get("end")),
                days: String(data.get("days") ?? "").trim() || undefined,
                in_medical_period: data.get("medical") === "on",
              },
            });
            return result.message;
          });
        }}>
          <SelectField label="类型" name="kind" defaultValue="pregnancy">
            <option value="pregnancy">孕期</option>
            <option value="maternity">产期</option>
            <option value="lactation">哺乳期</option>
            <option value="paternity">陪产假</option>
            <option value="parental">育儿假</option>
          </SelectField>
          <Field label="天数（可留空，按起止日计算）" name="days" />
          <Field label="开始（年-月-日）" name="start" placeholder="年-月-日" />
          <Field label="结束（年-月-日）" name="end" placeholder="年-月-日" />
          <label className="flex items-center gap-2 text-sm"><input name="medical" type="checkbox" />同时标记正在医疗期</label>
          <div className="md:col-span-2"><Button type="submit">登记保护期</Button></div>
        </form>
        <ul className="mt-2 text-sm">
          {master.protection_records.filter((item) => item.emp_id === empId).map((item) => (
            <li key={item.record_id} className="flex flex-wrap items-center gap-2">
              <span>{KIND_LABEL[item.kind] ?? item.kind} {item.start_date} 至 {item.end_date}，{item.days} 天</span>
              <Button variant="ghost" onClick={() => void run(async () => {
                if (!window.confirm("确认删除这条保护记录？未确认不会清掉标记。")) return;
                const result = await store.commitDraft({
                  event_type: "protection_period_delete",
                  status: "confirmed",
                  source: "leave-ledger",
                  emp_id: empId,
                  payload: { record_id: item.record_id, confirmed: true },
                });
                return result.message;
              })}>确认删除</Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function MeritPage({ master, store, run }: { master: MasterData; store: WorkspaceStore; run: (work: () => Promise<string | void>) => Promise<void> }) {
  const people = peopleOf(master);
  const [effective, setEffective] = useState("2027-04-01");
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const rows = useMemo(() => people.map((person) => {
    const custom = bandFor(master, person);
    const band = custom ?? { ...defaultBand(person.job_level), position_id: "", job_level: person.job_level };
    const salary = person.monthly_salary ?? 0;
    const cr = band.p50 > 0 && person.monthly_salary != null ? salary / band.p50 : null;
    const suggested = suggestRaise(person.performance_grade, cr);
    return { person, band, cr, suggested, usingDefault: !custom };
  }), [master, people]);
  const budgets = master.merit_budgets;
  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">年度调薪预算</h2>
        <p className="mt-1 text-sm leading-6">渗透率等于月薪除以宽带中位值。高绩效且渗透率低于 0.9 建议涨 12%，低绩效且渗透率高于 1 建议冻薪。没有自建宽带时用职级示例宽带，界面会标明。</p>
        <form className="mt-3 grid gap-3 md:grid-cols-4" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "salary_band_save",
              status: "confirmed",
              source: "merit-plan",
              payload: {
                job_level: String(data.get("level")),
                position_id: String(data.get("position") ?? ""),
                p25: Number(data.get("p25")),
                p50: Number(data.get("p50")),
                p75: Number(data.get("p75")),
                p90: Number(data.get("p90")),
              },
            });
            return result.message;
          });
        }}>
          <SelectField label="岗位" name="position" defaultValue="">
            <option value="">不限岗位</option>
            {master.positions.map((item) => <option key={item.position_id} value={item.position_id}>{item.name}</option>)}
          </SelectField>
          <Field label="职级" name="level" defaultValue="P5" />
          <Field label="P25" name="p25" defaultValue="12000" />
          <Field label="P50" name="p50" defaultValue="16000" />
          <Field label="P75" name="p75" defaultValue="20000" />
          <Field label="P90" name="p90" defaultValue="24000" />
          <div className="md:col-span-2"><Button type="submit">保存宽带</Button></div>
        </form>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="生效日期（年-月-日）" value={effective} onChange={(event) => setEffective(event.target.value)} />
          <Button onClick={() => void run(async () => {
            const lines = rows.filter((row) => row.person.monthly_salary != null).map((row) => {
              const ratio = ratios[row.person.emp_id] ?? row.suggested;
              return {
                emp_id: row.person.emp_id,
                monthly_salary: Math.round((row.person.monthly_salary ?? 0) * (1 + ratio) * 100) / 100,
                suggested_ratio: row.suggested,
                approved_ratio: ratio,
              };
            });
            const result = await store.commitDraft({
              event_type: "merit_batch",
              status: "confirmed",
              source: "merit-plan",
              effective_date: effective,
              payload: { effective_date: effective, lines },
            });
            return result.message;
          })}>确认并写入调薪</Button>
        </div>
        <div className="mt-3 overflow-auto">
          <table className="min-w-[720px] w-full text-left text-sm">
            <thead className="text-[#1E3A5F]/70">
              <tr>
                <th className="py-2 pr-2">姓名</th>
                <th className="py-2 pr-2">职级</th>
                <th className="py-2 pr-2">月薪</th>
                <th className="py-2 pr-2">渗透率</th>
                <th className="py-2 pr-2">绩效</th>
                <th className="py-2 pr-2">建议涨幅</th>
                <th className="py-2">倒挂</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const ratio = ratios[row.person.emp_id] ?? row.suggested;
                const next = (row.person.monthly_salary ?? 0) * (1 + ratio);
                const peers = rows.filter((other) => other.person.position_id === row.person.position_id && other.person.job_level === row.person.job_level && other.person.emp_id !== row.person.emp_id);
                const inverted = peers.some((other) => {
                  const otherNext = (other.person.monthly_salary ?? 0) * (1 + (ratios[other.person.emp_id] ?? other.suggested));
                  const laterHire = (row.person.hire_date ?? "") > (other.person.hire_date ?? "");
                  return laterHire && next > otherNext && otherNext > 0;
                });
                return (
                  <tr key={row.person.emp_id} className="border-t border-[#1E3A5F]/10">
                    <td className="py-2 pr-2">{row.person.name} {row.person.emp_id}</td>
                    <td className="py-2 pr-2">{row.person.job_level}{row.usingDefault ? " · 示例宽带" : ""}</td>
                    <td className="py-2 pr-2">{displaySalary(row.person.monthly_salary, row.person.status)}</td>
                    <td className="py-2 pr-2">{row.cr == null ? "—" : row.cr.toFixed(2)}</td>
                    <td className="py-2 pr-2">{row.person.performance_grade ?? "未校准"} · 九宫格 {row.person.nine_box ?? "未填"}</td>
                    <td className="py-2 pr-2">
                      <input className="w-20 rounded border border-[#1E3A5F]/20 px-2 py-1" value={String(Math.round(ratio * 1000) / 10)} onChange={(event) => setRatios({ ...ratios, [row.person.emp_id]: Number(event.target.value) / 100 })} /> %
                    </td>
                    <td className={`py-2 ${inverted ? "text-[#D94343]" : ""}`}>{inverted ? "新高老低" : "未见"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3 space-y-2 text-sm">
          {master.departments.map((dept) => {
            const used = rows.filter((row) => row.person.dept_id === dept.dept_id).reduce((sum, row) => {
              const ratio = ratios[row.person.emp_id] ?? row.suggested;
              return sum + (row.person.monthly_salary ?? 0) * ratio * (row.person.pay_months || 12);
            }, 0);
            const assigned = budgets.find((item) => item.dept_id === dept.dept_id && item.year === Number(effective.slice(0, 4)));
            const over = assigned != null && used > assigned.pool;
            return <p key={dept.dept_id} className={over ? "text-[#D94343]" : ""}>{assigned ? `${dept.name} 预算 ${yuan(assigned.pool)}，已用约 ${yuan(Math.round(used))}${over ? "，超支" : ""}` : `${dept.name} 尚未分配预算，已用约 ${yuan(Math.round(used))}`}</p>;
          })}
        </div>
        <form className="mt-3 grid gap-3 md:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "merit_budget_save",
              status: "confirmed",
              source: "merit-plan",
              payload: { dept_id: String(data.get("dept")), year: Number(effective.slice(0, 4)), pool: Number(data.get("pool")) },
            });
            return result.message;
          });
        }}>
          <SelectField label="部门" name="dept" defaultValue={master.departments[0]?.dept_id}>
            {master.departments.map((item) => <option key={item.dept_id} value={item.dept_id}>{item.name}</option>)}
          </SelectField>
          <Field label="年度预算（元）" name="pool" defaultValue="200000" />
          <div className="flex items-end"><Button type="submit">保存预算</Button></div>
        </form>
      </section>
    </div>
  );
}

export function AtsPage({ master, store, asOf, run }: { master: MasterData; store: WorkspaceStore; asOf: string; run: (work: () => Promise<string | void>) => Promise<void> }) {
  const stages = ["screening_pass", "assessment_sent", "interview", "offer", "pending_onboard", "onboarded", "rejected"] as const;
  const labels: Record<string, string> = {
    screening: "初筛",
    screening_pass: "初筛通过",
    assessment_sent: "已发测评",
    interview: "面试评分",
    offer: "谈薪",
    pending_onboard: "待入职",
    onboarded: "已报到",
    rejected: "淘汰",
    withdrawn: "已撤回",
  };
  const hired = master.candidates.filter((item) => item.ats_stage === "onboarded" || item.status === "onboarded");
  const byChannel = new Map<string, { cost: number; hires: number }>();
  for (const demand of master.recruiting_demands) {
    const current = byChannel.get(demand.channel) ?? { cost: 0, hires: 0 };
    current.cost += demand.channel_cost;
    byChannel.set(demand.channel, current);
  }
  for (const person of hired) {
    const channel = person.channel || "未填渠道";
    const current = byChannel.get(channel) ?? { cost: 0, hires: 0 };
    current.hires += 1;
    byChannel.set(channel, current);
  }
  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">招聘流程</h2>
        <p className="mt-1 text-sm leading-6">候选人只用候选人编号。初筛通过之后才能发测评。待入职只占编制，不进发薪。报到走花名册入职，已有工号沿用，未填月薪保持空着。</p>
        <form className="mt-3 grid gap-3 md:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "ats_advance",
              status: "confirmed",
              source: "ats",
              payload: {
                ats_stage: "screening_pass",
                name: String(data.get("name")),
                channel: String(data.get("channel")),
                dept_id: String(data.get("dept")),
                position_id: String(data.get("position")),
              },
            });
            return result.message;
          });
        }}>
          <Field label="姓名" name="name" />
          <SelectField label="渠道" name="channel" defaultValue="内推">
            <option>内推</option>
            <option>猎聘</option>
            <option>Boss直聘</option>
          </SelectField>
          <SelectField label="部门" name="dept" defaultValue={master.departments[0]?.dept_id}>
            {master.departments.map((item) => <option key={item.dept_id} value={item.dept_id}>{item.name}</option>)}
          </SelectField>
          <SelectField label="岗位" name="position" defaultValue={master.positions[0]?.position_id}>
            {master.positions.map((item) => <option key={item.position_id} value={item.position_id}>{item.name}</option>)}
          </SelectField>
          <div className="md:col-span-3"><Button type="submit">记为初筛通过</Button></div>
        </form>
        <ul className="mt-3 space-y-2 text-sm">
          {master.candidates.map((item) => (
            <li key={item.candidate_id} className="flex flex-wrap items-center gap-2">
              <span>{item.name} · {item.candidate_id} · {labels[item.ats_stage ?? item.status] ?? "阶段未填"} · {item.channel ?? "渠道未填"}{item.screening_light ? ` · 初筛${item.screening_light === "green" || item.screening_light === "绿灯" ? "绿灯" : item.screening_light}` : ""}{item.scorecard_note ? ` · 评分 ${item.scorecard_note}` : ""}</span>
              {stages.filter((stage) => stage !== "screening_pass").map((stage) => (
                <Button key={stage} variant="ghost" onClick={() => void run(async () => {
                  if (stage === "pending_onboard") {
                    const result = await store.commitDraft({
                      event_type: "confirm_offer",
                      status: "confirmed",
                      source: "ats",
                      candidate_id: item.candidate_id,
                      payload: {
                        candidate_id: item.candidate_id,
                        name: item.name,
                        legal_entity_id: item.legal_entity_id || master.legal_entities[0]?.legal_entity_id,
                        legal_entity_name: item.legal_entity_name || master.legal_entities[0]?.legal_entity_name,
                        dept_id: item.dept_id,
                        position_id: item.position_id,
                        social_city_code: item.social_city_code,
                        planned_onboard_date: asOf,
                        expected_monthly_salary: item.expected_monthly_salary,
                      },
                    });
                    return result.message;
                  }
                  if (stage === "onboarded") {
                    const pending = master.employees.find((employee) => employee.candidate_id === item.candidate_id && employee.status === "pending_onboard");
                    const result = await store.commitDraft({
                      event_type: "onboard",
                      status: "confirmed",
                      source: "ats",
                      emp_id: pending?.emp_id,
                      candidate_id: item.candidate_id,
                      payload: { candidate_id: item.candidate_id, emp_id: pending?.emp_id, hire_date: asOf, as_status: "probation" },
                    });
                    return result.message;
                  }
                  const result = await store.commitDraft({
                    event_type: "ats_advance",
                    status: "confirmed",
                    source: "ats",
                    candidate_id: item.candidate_id,
                    payload: { candidate_id: item.candidate_id, ats_stage: stage },
                  });
                  return result.message;
                })}>{labels[stage]}</Button>
              ))}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl bg-white p-4 text-sm shadow-card">
        <h3 className="font-semibold text-[#1E3A5F]">漏斗与渠道成本</h3>
        <p className="mt-1">初筛通过 {master.candidates.filter((item) => item.ats_stage).length} 人，已报到 {hired.length} 人。</p>
        <p className="mt-1">编制缺口按部门编制减去在职、试用和待入职占用：{master.departments.map((dept) => {
          const occupied = master.employees.filter((item) => item.dept_id === dept.dept_id && item.hc_occupied && item.status !== "resigned").length
            + master.candidates.filter((item) => item.dept_id === dept.dept_id && item.status === "pending_onboard" && item.hc_occupied && !item.emp_id).length;
          return `${dept.name} 编制 ${dept.hc_plan}，占用 ${occupied}，缺口 ${dept.hc_plan - occupied}`;
        }).join("；")}</p>
        <p className="mt-1">平均到岗周期（需求开启或进入流程之日起至报到）：{(() => {
          const buckets = new Map<string, number[]>();
          for (const item of hired) {
            const person = master.employees.find((employee) => employee.emp_id === item.emp_id || employee.candidate_id === item.candidate_id);
            if (!person?.hire_date) continue;
            const demand = master.recruiting_demands.find((row) => row.dept_id === person.dept_id && row.position_id === person.position_id);
            const start = demand?.opened_on ?? item.created_at.slice(0, 10);
            const days = daysBetween(start, person.hire_date);
            if (!Number.isFinite(days) || days < 0) continue;
            const name = deptName(master, person.dept_id);
            const list = buckets.get(name) ?? [];
            list.push(days);
            buckets.set(name, list);
          }
          if (!buckets.size) return "还没有已报到人员";
          return [...buckets.entries()].map(([name, days]) => `${name} ${Math.round(days.reduce((sum, value) => sum + value, 0) / days.length)} 天`).join("；");
        })()}</p>
        <ul className="mt-2">
          {[...byChannel.entries()].map(([channel, row]) => (
            <li key={channel}>{channel}：费用 {yuan(row.cost)}，到岗 {row.hires} 人，单人成本 {row.hires ? yuan(row.cost / row.hires) : "尚无到岗"}</li>
          ))}
        </ul>
        <p className="mt-2">各部门需求：{master.recruiting_demands.map((item) => `${deptName(master, item.dept_id)} ${positionName(master, item.position_id)} 缺口 ${item.hc_gap}`).join("；") || "还没有"}</p>
        <form className="mt-3 grid gap-3 md:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "recruiting_demand_save",
              status: "confirmed",
              source: "ats",
              payload: {
                dept_id: String(data.get("dept")),
                position_id: String(data.get("position")),
                opened_on: String(data.get("opened")),
                hc_gap: Number(data.get("gap")),
                channel: String(data.get("channel")),
                channel_cost: Number(data.get("cost")),
              },
            });
            return result.message;
          });
        }}>
          <SelectField label="部门" name="dept" defaultValue={master.departments[0]?.dept_id}>
            {master.departments.map((item) => <option key={item.dept_id} value={item.dept_id}>{item.name}</option>)}
          </SelectField>
          <SelectField label="岗位" name="position" defaultValue={master.positions[0]?.position_id}>
            {master.positions.map((item) => <option key={item.position_id} value={item.position_id}>{item.name}</option>)}
          </SelectField>
          <Field label="开启日（年-月-日）" name="opened" defaultValue={asOf} />
          <Field label="缺口人数" name="gap" defaultValue="1" />
          <SelectField label="渠道" name="channel" defaultValue="内推">
            <option>内推</option>
            <option>猎聘</option>
            <option>Boss直聘</option>
          </SelectField>
          <Field label="渠道费用" name="cost" defaultValue="0" />
          <div className="md:col-span-3"><Button type="submit">记下需求</Button></div>
        </form>
      </section>
    </div>
  );
}

export function BridgePage({ master, store, asOf, run }: { master: MasterData; store: WorkspaceStore; asOf: string; run: (work: () => Promise<string | void>) => Promise<void> }) {
  const ready = master.candidates.filter((item) => item.ats_stage && item.ats_stage !== "screening");
  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">性格测评结果</h2>
        <p className="mt-1 text-sm leading-6">只对接已自建部署的测评系统，用标准表格交换。结果必须带候选人编号。初筛通过之前不能保存。默认量表是大五人格，五项分数由对方系统给出。</p>
        <form className="mt-3 grid gap-3 md:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "assessment_save",
              status: "confirmed",
              source: "assessment",
              candidate_id: String(data.get("candidate")),
              payload: {
                candidate_id: String(data.get("candidate")),
                status: "confirmed",
                instrument: "大五人格",
                assessed_at: asOf,
                openness: Number(data.get("o")),
                conscientiousness: Number(data.get("c")),
                extraversion: Number(data.get("e")),
                agreeableness: Number(data.get("a")),
                neuroticism: Number(data.get("n")),
                summary: String(data.get("summary") ?? ""),
              },
            });
            return result.message;
          });
        }}>
          <SelectField label="候选人编号" name="candidate" defaultValue={ready[0]?.candidate_id ?? ""}>
            <option value="">请选择</option>
            {ready.map((item) => <option key={item.candidate_id} value={item.candidate_id}>{item.candidate_id} {item.name}</option>)}
          </SelectField>
          <Field label="开放性" name="o" defaultValue="3" />
          <Field label="尽责性" name="c" defaultValue="3" />
          <Field label="外向性" name="e" defaultValue="3" />
          <Field label="宜人性" name="a" defaultValue="3" />
          <Field label="情绪性" name="n" defaultValue="3" />
          <Field label="摘要" name="summary" />
          <div className="md:col-span-3"><Button type="submit">确认测评结果</Button></div>
        </form>
        <Button className="mt-3" variant="ghost" onClick={() => {
          const book = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(master.assessments.map((item) => ({
            候选人编号: item.candidate_id,
            测评日期: item.assessed_at,
            状态: item.status === "confirmed" ? "已确认" : "草稿",
            量表: item.instrument,
            开放性: item.openness,
            尽责性: item.conscientiousness,
            外向性: item.extraversion,
            宜人性: item.agreeableness,
            情绪性: item.neuroticism,
            摘要: item.summary,
          }))), "测评结果");
          const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
          downloadBuffer("测评结果.xlsx", bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        }}>导出测评表</Button>
        <Button className="ml-2 mt-3" variant="ghost" onClick={() => {
          const payload = master.assessments.map((item) => ({
            candidate_id: item.candidate_id,
            assessed_at: item.assessed_at,
            status: item.status,
            instrument: item.instrument,
            openness: item.openness,
            conscientiousness: item.conscientiousness,
            extraversion: item.extraversion,
            agreeableness: item.agreeableness,
            neuroticism: item.neuroticism,
            summary: item.summary,
          }));
          downloadBuffer("测评结果.json", new TextEncoder().encode(JSON.stringify(payload, null, 2)).buffer, "application/json");
        }}>导出测评数据</Button>
        <label className="mt-3 inline-flex cursor-pointer rounded-lg border border-[#1E3A5F]/20 bg-white px-3 py-2 text-sm text-[#1E3A5F]">
          导入测评表
          <input className="sr-only" type="file" accept=".xlsx,.xls,.json" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void file.arrayBuffer().then(async (buffer) => {
            const rows = file.name.toLowerCase().endsWith(".json")
              ? JSON.parse(new TextDecoder().decode(buffer)) as Array<Record<string, unknown>>
              : (() => {
                const book = XLSX.read(buffer, { type: "array" });
                return XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[book.SheetNames[0]], { defval: "" });
              })();
            await run(async () => {
              let last = "";
              for (const row of rows) {
                const result = await store.commitDraft({
                  event_type: "assessment_save",
                  status: "confirmed",
                  source: "assessment",
                  candidate_id: String(row.candidate_id ?? row["候选人编号"] ?? ""),
                  payload: {
                    candidate_id: String(row.candidate_id ?? row["候选人编号"] ?? ""),
                    status: row.status === "draft" || row["状态"] === "草稿" ? "draft" : "confirmed",
                    instrument: String(row.instrument ?? row["量表"] ?? "大五人格"),
                    assessed_at: String(row.assessed_at ?? row["测评日期"] ?? asOf),
                    openness: Number(row.openness ?? row["开放性"] ?? 0),
                    conscientiousness: Number(row.conscientiousness ?? row["尽责性"] ?? 0),
                    extraversion: Number(row.extraversion ?? row["外向性"] ?? 0),
                    agreeableness: Number(row.agreeableness ?? row["宜人性"] ?? 0),
                    neuroticism: Number(row.neuroticism ?? row["情绪性"] ?? 0),
                    summary: String(row.summary ?? row["摘要"] ?? ""),
                  },
                });
                last = result.message;
              }
              return last || "没有可导入的测评行。";
            });
            });
          }} />
        </label>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">人才盘点同步</h2>
        <p className="mt-1 text-sm leading-6">按工号导入九宫格。绩效档位只作参考列，确认时不会拿它覆盖九宫格。只有已确认的行会写回花名册。</p>
        <Button variant="ghost" onClick={() => {
          const book = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(listOnJob(master).map((item) => ({
            工号: item.emp_id,
            姓名: item.name,
            九宫格: item.nine_box ?? "",
            绩效参考: item.performance_grade ?? "",
            状态: "已确认",
          }))), "人才盘点");
          const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
          downloadBuffer("人才盘点.xlsx", bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        }}>导出盘点表</Button>
        <Button className="ml-2" variant="ghost" onClick={() => {
          const payload = listOnJob(master).map((item) => ({
            emp_id: item.emp_id,
            name: item.name,
            nine_box: item.nine_box ?? "",
            performance_ref: item.performance_grade ?? "",
            status: "confirmed",
          }));
          downloadBuffer("人才盘点.json", new TextEncoder().encode(JSON.stringify(payload, null, 2)).buffer, "application/json");
        }}>导出盘点数据</Button>
        <label className="mt-3 inline-flex cursor-pointer rounded-lg border border-[#1E3A5F]/20 bg-white px-3 py-2 text-sm text-[#1E3A5F]">
          导入盘点表
          <input className="sr-only" type="file" accept=".xlsx,.xls,.json" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void file.arrayBuffer().then((buffer) => {
            const rows = file.name.toLowerCase().endsWith(".json")
              ? JSON.parse(new TextDecoder().decode(buffer)) as Array<Record<string, unknown>>
              : (() => {
                const book = XLSX.read(buffer, { type: "array" });
                return XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[book.SheetNames[0]], { defval: "" });
              })();
            void run(async () => {
              const result = await store.commitDraft({
                event_type: "talent_sync",
                status: "confirmed",
                source: "talent-review",
                payload: {
                  rows: rows.map((row) => ({
                    emp_id: String(row.emp_id ?? row["工号"] ?? ""),
                    nine_box: String(row.nine_box ?? row["九宫格"] ?? ""),
                    performance_ref: String(row.performance_ref ?? row["绩效参考"] ?? ""),
                    status: row.status === "draft" || String(row["状态"] ?? "") === "草稿" ? "draft" : "confirmed",
                  })),
                },
              });
              return result.message;
            });
            });
          }} />
        </label>
      </section>
    </div>
  );
}
