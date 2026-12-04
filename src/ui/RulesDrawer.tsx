import { useEffect, useState } from "react";
import type { HolidayKind, MasterData, RulesGlobal } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { Banner, Button, Field } from "./widgets";

export function RulesDrawer({
  master,
  store,
  open,
  onClose,
  run,
}: {
  master: MasterData;
  store: WorkspaceStore;
  open: boolean;
  onClose: () => void;
  run: (work: () => Promise<string | void>) => Promise<void>;
}) {
  const [draft, setDraft] = useState<RulesGlobal>(master.rules_global);
  const [year, setYear] = useState("2026");
  useEffect(() => setDraft(master.rules_global), [master]);
  if (!open) return null;
  const marks = draft.holiday_calendar.filter((item) => item.date.startsWith(year));
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#1E3A5F]/40" onClick={onClose}>
      <aside className="h-full w-full overflow-auto bg-[#F8F6F1] p-4 shadow-card sm:max-w-xl sm:p-6" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#1E3A5F]">全局规则</h2>
            <p className="mt-1 text-sm leading-6 text-[#1E3A5F]/80">改一处，整份工作台都读这一份。城市费率是示例，不是已核对的官方数字。</p>
          </div>
          <Button variant="ghost" onClick={onClose}>关闭</Button>
        </div>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="计薪天数" type="number" step="0.01" value={draft.pay_days} onChange={(event) => setDraft({ ...draft, pay_days: Number(event.target.value) })} />
            <Field label="每日工时" type="number" step="0.5" value={draft.work_hours_per_day} onChange={(event) => setDraft({ ...draft, work_hours_per_day: Number(event.target.value) })} />
            <Field label="加班预警小时" type="number" step="1" value={draft.overtime_warn_hours} onChange={(event) => setDraft({ ...draft, overtime_warn_hours: Number(event.target.value) })} />
          </div>
          {draft.city_configs.map((city, index) => (
            <section key={city.city_code} className="rounded-2xl bg-white p-3 shadow-card">
              <h3 className="font-medium text-[#1E3A5F]">{city.city_name}</h3>
              <Banner tone="bad">{city.disclaimer}</Banner>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="月最低工资" type="number" value={city.min_wage_monthly} onChange={(event) => updateCity(setDraft, index, { min_wage_monthly: Number(event.target.value) })} />
                <Field label="社平工资（月）" type="number" value={city.average_wage_monthly} onChange={(event) => updateCity(setDraft, index, { average_wage_monthly: Number(event.target.value), triple_average_cap: Number(event.target.value) * 3 })} />
                <Field label="三倍社平封顶" type="number" value={city.triple_average_cap} onChange={(event) => updateCity(setDraft, index, { triple_average_cap: Number(event.target.value) })} />
                <Field label="社保下限" type="number" value={city.si_base_floor} onChange={(event) => updateCity(setDraft, index, { si_base_floor: Number(event.target.value) })} />
                <Field label="社保上限" type="number" value={city.si_base_cap} onChange={(event) => updateCity(setDraft, index, { si_base_cap: Number(event.target.value) })} />
                <Field label="公积金下限" type="number" value={city.hf_base_floor} onChange={(event) => updateCity(setDraft, index, { hf_base_floor: Number(event.target.value) })} />
                <Field label="公积金上限" type="number" value={city.hf_base_cap} onChange={(event) => updateCity(setDraft, index, { hf_base_cap: Number(event.target.value) })} />
                <Field label="养老单位比例" type="number" step="0.001" value={city.pension_er} onChange={(event) => updateCity(setDraft, index, { pension_er: Number(event.target.value) })} />
                <Field label="养老个人比例" type="number" step="0.001" value={city.pension_ee} onChange={(event) => updateCity(setDraft, index, { pension_ee: Number(event.target.value) })} />
                <Field label="公积金单位比例" type="number" step="0.001" value={city.hf_er} onChange={(event) => updateCity(setDraft, index, { hf_er: Number(event.target.value) })} />
                <Field label="公积金个人比例" type="number" step="0.001" value={city.hf_ee} onChange={(event) => updateCity(setDraft, index, { hf_ee: Number(event.target.value) })} />
                <Field label="医疗单位比例" type="number" step="0.001" value={city.medical_er} onChange={(event) => updateCity(setDraft, index, { medical_er: Number(event.target.value) })} />
                <Field label="医疗个人比例" type="number" step="0.001" value={city.medical_ee} onChange={(event) => updateCity(setDraft, index, { medical_ee: Number(event.target.value) })} />
                <Field label="失业单位比例" type="number" step="0.001" value={city.unemployment_er} onChange={(event) => updateCity(setDraft, index, { unemployment_er: Number(event.target.value) })} />
                <Field label="失业个人比例" type="number" step="0.001" value={city.unemployment_ee} onChange={(event) => updateCity(setDraft, index, { unemployment_ee: Number(event.target.value) })} />
                <Field label="工伤单位比例" type="number" step="0.001" value={city.injury_er} onChange={(event) => updateCity(setDraft, index, { injury_er: Number(event.target.value) })} />
                <Field label="生育单位比例" type="number" step="0.001" value={city.maternity_er} onChange={(event) => updateCity(setDraft, index, { maternity_er: Number(event.target.value) })} />
              </div>
            </section>
          ))}
          <section className="rounded-2xl bg-white p-3 text-sm leading-6 shadow-card">
            <h3 className="font-medium text-[#1E3A5F]">节假日</h3>
            <p className="mt-1 text-[#1E3A5F]/80">{draft.holiday_calendar_note}</p>
            <div className="mt-2 flex gap-2">
              {["2026", "2027"].map((item) => (
                <Button key={item} type="button" variant={year === item ? "primary" : "ghost"} onClick={() => setYear(item)}>{item} 年</Button>
              ))}
            </div>
            <ul className="mt-3 max-h-52 space-y-1 overflow-auto">
              {marks.map((mark) => (
                <li key={mark.date} className="flex items-center justify-between gap-2">
                  <span>{mark.date} {mark.name}</span>
                  <select
                    className="rounded-md border border-[#1E3A5F]/20 bg-white px-2 py-1"
                    value={mark.kind}
                    onChange={(event) => {
                      const kind = event.target.value as HolidayKind;
                      setDraft({
                        ...draft,
                        holiday_calendar: draft.holiday_calendar.map((item) => item.date === mark.date ? { ...item, kind } : item),
                      });
                    }}
                  >
                    <option value="triple">三薪</option>
                    <option value="rest">休息</option>
                    <option value="makeup">调休上班</option>
                  </select>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl bg-white p-3 text-sm leading-6 shadow-card">
            <h3 className="font-medium text-[#1E3A5F]">个税税率与年终奖盲区</h3>
            <p className="mt-1 text-[#1E3A5F]/80">{draft.tax_brackets.policy_note}</p>
            <p className="mt-2">执行至 {draft.tax_brackets.valid_through}。基本减除费用每年 {draft.tax_brackets.standard_deduction_annual} 元。</p>
            <ul className="mt-2 space-y-1">
              {draft.tax_brackets.comprehensive_annual.map((row) => (
                <li key={row.level}>综合所得第 {row.level} 级：超过 {row.amount_from} 至 {row.amount_to ?? "以上"}，税率 {Math.round(row.rate * 100)}%</li>
              ))}
            </ul>
            <ul className="mt-2 space-y-1">
              {draft.tax_brackets.bonus_blind_zones.map((zone) => (
                <li key={zone.from_exclusive}>{zone.note}：{zone.from_exclusive} 至 {zone.to_inclusive}</li>
              ))}
            </ul>
          </section>
          <Button onClick={() => void run(async () => {
            const result = await store.commitDraft({
              event_type: "save_rules",
              status: "confirmed",
              source: "rules-drawer",
              payload: { rules_global: draft },
            });
            return result.message;
          })}>保存规则</Button>
        </div>
      </aside>
    </div>
  );
}

function updateCity(setDraft: (value: RulesGlobal | ((current: RulesGlobal) => RulesGlobal)) => void, index: number, patch: Partial<RulesGlobal["city_configs"][number]>) {
  setDraft((current) => ({
    ...current,
    city_configs: current.city_configs.map((city, cityIndex) => cityIndex === index ? { ...city, ...patch, example_only: true } : city),
  }));
}
