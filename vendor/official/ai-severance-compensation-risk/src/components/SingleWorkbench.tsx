import { CAP_LABEL, MEDICAL_AID_NOTE, MISCONDUCT_PROTECTED_NOTE, PROTECTED_BAN_DETAIL, PROTECTED_BAN_HEADLINE, settlementAdvice } from "../engine/copy";
import { formatYuan, savedPhrase } from "../engine/money";
import { SCENARIO_MAP, SCENARIOS } from "../engine/scenarios";
import type { EvidenceDef } from "../engine/scenarios";
import type { CalcResult, EmployeeInput, ExposureFacts, ProtectedFlags, Rules, ScenarioId } from "../engine/types";
import { ExposurePanel } from "./ExposurePanel";
import { anyProtection } from "../engine/types";
import { downloadReport } from "../export/files";
import { CostChart } from "./CostChart";
import { NumericField } from "./NumericField";
import { CityPicker } from "./CityPicker";
import { Button, Input, Label, Switch } from "./ui";

const PROTECTED_FIELDS: { key: keyof ProtectedFlags; label: string; hint?: string }[] = [
  { key: "pregnancy", label: "孕期 / 产期 / 哺乳期（三期女职工）" },
  { key: "medicalPeriod", label: "法定医疗期内" },
  { key: "workInjury", label: "工伤停工留薪期或 1–4 级伤残", hint: "职业病或医学观察期可以并入本项，也可以用下面的附加开关单独标记。" },
  { key: "nearRetirement", label: "在本单位连续工作满 15 年且距法定退休年龄不足 5 年" },
  { key: "occupational", label: "疑似职业病诊断或医学观察期（附加开关）", hint: "附加开关，不能代替上一项「在本单位连续工作满 15 年且距法定退休年龄不足 5 年」。" },
];

function attention(item: EvidenceDef, scenarioId: ScenarioId, evidence: Record<string, boolean>, unionIsRedLine: boolean) {
  const scenario = SCENARIO_MAP[scenarioId];
  const checked = evidence[item.id] === true;
  if (item.role === "plus") return checked ? "ok" : "plus";
  if (item.role === "one_of") {
    const group = scenario.evidence.filter((entry) => entry.group === item.group);
    const ready = group.some((entry) => evidence[entry.id] === true);
    if (!ready) return "red";
    return checked ? "ok" : "idle";
  }
  if (item.role === "union") {
    if (!scenario.union || checked) return "ok";
    return unionIsRedLine ? "red" : "amber";
  }
  return checked ? "ok" : "red";
}

const boxTone: Record<string, string> = {
  red: "border-[#D94343] bg-[#D94343]/5",
  amber: "border-[#D9822B] bg-[#D9822B]/5",
  plus: "border-[#D9822B]/50 bg-white",
  ok: "border-[#1F8A5B]/40 bg-[#1F8A5B]/5",
  idle: "border-[#e4dccf] bg-white",
};

export function SingleWorkbench({
  employee,
  scenarioId,
  evidence,
  protectedFlags,
  exposure,
  rules,
  result,
  onEmployee,
  onScenario,
  onEvidence,
  onProtected,
  onExposure,
}: {
  employee: EmployeeInput;
  scenarioId: ScenarioId;
  evidence: Record<string, boolean>;
  protectedFlags: ProtectedFlags;
  exposure: ExposureFacts;
  rules: Rules;
  result: CalcResult;
  onEmployee: (employee: EmployeeInput) => void;
  onScenario: (scenarioId: ScenarioId) => void;
  onEvidence: (evidence: Record<string, boolean>) => void;
  onProtected: (flags: ProtectedFlags) => void;
  onExposure: (next: ExposureFacts) => void;
}) {
  const scenario = SCENARIO_MAP[scenarioId];
  const tone = result.ok ? result.tone : "amber";
  const toneText = tone === "crimson" ? "text-[#D94343]" : tone === "emerald" ? "text-[#1F8A5B]" : tone === "navy" ? "text-[#1E3A5F]" : "text-[#D9822B]";
  const toneBorder = tone === "crimson" ? "border-[#D94343]" : tone === "emerald" ? "border-[#1F8A5B]" : tone === "navy" ? "border-[#1E3A5F]" : "border-[#D9822B]";

  return (
    <div className="space-y-4">
      {result.ok && result.protectedBlocked ? (
        <div className="rounded-2xl border-2 border-[#D94343] bg-[#D94343] px-4 py-3 text-white" data-testid="protected-banner">
          <p className="text-base font-semibold leading-7">{PROTECTED_BAN_HEADLINE}</p>
          <p className="mt-2 text-sm leading-6">{PROTECTED_BAN_DETAIL}</p>
        </div>
      ) : null}
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <article className={`rounded-2xl border-2 bg-white p-4 shadow-card ${toneBorder} ${result.ok && result.illegal ? "flash-risk" : ""}`} data-testid="kpi-verdict">
          <p className="text-xs text-[#6d6256]">风险判定</p>
          <p className={`mt-2 text-lg font-semibold leading-7 ${toneText}`}>{result.ok ? result.verdictTitle : "无法测算"}</p>
          <p className="mt-2 text-xs leading-5 text-[#5c6b7e]">{result.ok ? result.verdictDetail : result.message}</p>
        </article>
        <article className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card" data-testid="kpi-risk">
          <p className="text-xs text-[#6d6256]">仲裁敞口（精确到元）</p>
          <p className={`tabular mt-2 text-2xl font-semibold ${result.ok && result.illegal ? "text-[#D94343]" : "text-[#1E3A5F]"}`}>
            {result.ok ? formatYuan(result.risk.total) : "—"}
          </p>
          <p className="mt-2 text-xs leading-5 text-[#5c6b7e]">按现在这套事实发出解除时的已量化金额。</p>
        </article>
        <article className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card" data-testid="kpi-compliant">
          <p className="text-xs text-[#6d6256]">合规补救成本</p>
          <p className="tabular mt-2 text-2xl font-semibold text-[#1F8A5B]">{result.ok ? formatYuan(result.compliant.total) : "—"}</p>
          <p className="mt-2 text-xs leading-5 text-[#5c6b7e]">把必备材料补齐后，依法应当准备的金额。</p>
        </article>
        <article className="rounded-2xl border border-[#1F8A5B]/30 bg-white p-4 shadow-card" data-testid="kpi-saved">
          <p className="text-xs text-[#6d6256]">可止损金额</p>
          <p className="tabular mt-2 text-2xl font-semibold text-[#1F8A5B]">{result.ok ? savedPhrase(result.saved) : "—"}</p>
          <p className="mt-2 text-xs leading-5 text-[#5c6b7e]">仲裁敞口减去合规补救成本。年假和合同差额两边都还在。</p>
        </article>
      </section>

      {scenarioId === "medical" ? (
        <p className="rounded-xl border border-[#D9822B] bg-[#D9822B]/10 px-4 py-3 text-sm font-medium leading-6 text-[#9a5a12]" data-testid="medical-aid-note">
          {MEDICAL_AID_NOTE}。本工具不自动计算这项补助金额。
        </p>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
            <h2 className="text-base font-semibold text-[#1E3A5F]">人员与工资</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label>
                <Label>员工代号</Label>
                <Input value={employee.name} onChange={(event) => onEmployee({ ...employee, name: event.target.value })} />
              </label>
              <div>
                <Label>城市</Label>
                <CityPicker cities={rules.cities} value={employee.cityId} onChange={(cityId) => onEmployee({ ...employee, cityId })} />
                {rules.cities.find((city) => city.id === employee.cityId)?.wageScope === "province" ? (
                  <p className="mt-1 text-xs leading-5 text-[#D9822B]">暂用本省社平，请在规则里改成当地人社局最新数字。这不是该市单独公布的数。</p>
                ) : null}
              </div>
              <label>
                <Label>入职日期</Label>
                <Input type="date" value={employee.hireDate} onChange={(event) => onEmployee({ ...employee, hireDate: event.target.value })} />
              </label>
              <label>
                <Label>计划离职日期</Label>
                <Input type="date" value={employee.leaveDate} onChange={(event) => onEmployee({ ...employee, leaveDate: event.target.value })} />
              </label>
              <NumericField label="近12个月平均工资" suffix="元" value={employee.avgWage} onCommit={(avgWage) => onEmployee({ ...employee, avgWage })} />
              <NumericField label="上月实发工资" suffix="元，代通知金用这个数" value={employee.lastMonthPay} onCommit={(lastMonthPay) => onEmployee({ ...employee, lastMonthPay })} />
              <NumericField label="月薪" suffix="元，只用于年假" value={employee.monthlySalary} onCommit={(monthlySalary) => onEmployee({ ...employee, monthlySalary })} />
              <NumericField label="未休年假天数" value={employee.unusedLeaveDays} onCommit={(unusedLeaveDays) => onEmployee({ ...employee, unusedLeaveDays })} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[#F8F6F1] px-3 py-2">
              <span className="text-sm text-[#1E3A5F]">已订立书面劳动合同</span>
              <Switch checked={employee.contractSigned} onCheckedChange={(contractSigned) => onEmployee({ ...employee, contractSigned })} aria-label="已订立书面劳动合同" />
            </div>
            {result.ok ? (
              <p className="mt-3 text-sm leading-6 text-[#1E3A5F]">
                工龄：{result.tenure.text}
                {result.capped ? <span className="ml-2 inline-block whitespace-nowrap rounded bg-[#D94343]/10 px-2 py-0.5 text-[#D94343]">{CAP_LABEL}</span> : null}
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
            <h2 className="text-base font-semibold text-[#1E3A5F]">1. 选择解除或终止情形</h2>
            <p className="mt-1 text-xs leading-5 text-[#6d6256]">只能选一项。员工主动辞职是 0，劳动合同到期公司不续签是 N，这两项分开，不要并在一起。</p>
            <fieldset className="mt-3 space-y-2">
              {SCENARIOS.map((item) => (
                <label key={item.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${item.id === scenarioId ? "border-[#1E3A5F] bg-[#1E3A5F]/5" : "border-[#e4dccf]"}`}>
                  <input
                    type="radio"
                    className="mt-1"
                    name="scenario"
                    checked={item.id === scenarioId}
                    onChange={() => onScenario(item.id)}
                  />
                  <span>
                    <span className="block text-sm font-medium text-[#1E3A5F]">{item.label}</span>
                    <span className="mt-1 block text-xs leading-5 text-[#6d6256]">{item.law}。{item.summary}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </section>

          <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
            <h2 className="text-base font-semibold text-[#1E3A5F]">2. 核对证据链</h2>
            <p className="mt-1 text-xs leading-5 text-[#6d6256]">红色「必备」缺一项，就按违法解除 2N。琥珀色的「已提前 30 日书面通知」只决定要不要加代通知金。</p>
            <div className="mt-3 space-y-2">
              {scenario.evidence.map((item) => {
                const state = attention(item, scenarioId, evidence, rules.unionIsRedLine);
                return (
                  <label key={item.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${boxTone[state]}`}>
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4"
                      checked={evidence[item.id] === true}
                      onChange={(event) => onEvidence({ ...evidence, [item.id]: event.target.checked })}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 text-sm text-[#1E3A5F]">
                        {item.label}
                        {state === "red" ? <em className="not-italic rounded bg-[#D94343] px-1.5 py-0.5 text-xs text-white">必备</em> : null}
                        {state === "amber" ? <em className="not-italic rounded bg-[#D9822B] px-1.5 py-0.5 text-xs text-white">程序提醒</em> : null}
                        {item.role === "plus" ? <em className="not-italic rounded bg-[#D9822B]/15 px-1.5 py-0.5 text-xs text-[#9a5a12]">决定代通知金</em> : null}
                      </span>
                      {item.groupLabel && state === "red" ? <span className="mt-1 block text-xs leading-5 text-[#D94343]">{item.groupLabel}</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
            <h2 className="text-base font-semibold text-[#1E3A5F]">3. 特殊保护人员</h2>
            <p className="mt-1 text-xs leading-5 text-[#6d6256]">默认全部关闭。前四项是法定保护人员。除严重违纪外，打开任意一项，顶部立刻出现红色禁令，并按 2N 评估。</p>
            <div className="mt-3 space-y-2">
              {PROTECTED_FIELDS.map((field) => (
                <div key={field.key} className="flex items-center justify-between gap-3 rounded-xl border border-[#e4dccf] px-3 py-2">
                  <span className="min-w-0">
                    <span className="block text-sm text-[#1E3A5F]">{field.label}</span>
                    {field.hint ? <span className="mt-1 block text-xs leading-5 text-[#6d6256]">{field.hint}</span> : null}
                  </span>
                  <Switch
                    checked={protectedFlags[field.key]}
                    aria-label={field.label}
                    onCheckedChange={(checked) => onProtected({ ...protectedFlags, [field.key]: checked })}
                  />
                </div>
              ))}
            </div>
            {scenarioId === "misconduct" && anyProtection(protectedFlags) ? (
              <p className="mt-3 rounded-xl border border-[#D9822B] bg-[#D9822B]/5 p-3 text-sm leading-6 text-[#9a5a12]">{MISCONDUCT_PROTECTED_NOTE}</p>
            ) : null}
          </section>
          <ExposurePanel value={exposure} onChange={onExposure} />
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
            <h2 className="text-base font-semibold text-[#1E3A5F]">当前解除风险成本 与 合规补救成本</h2>
            <p className="mt-1 text-xs leading-5 text-[#6d6256]">柱顶金额与上方卡片一致。分段依次是经济补偿或赔偿金、代通知金、未休年假、未签合同差额。鼠标移上去不另弹遮挡柱子的浮层。</p>
            {result.ok ? <CostChart risk={result.risk} compliant={result.compliant} /> : <p className="py-16 text-center text-sm text-[#D9822B]">{result.message}</p>}
            {result.ok ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <LineList title="当前解除" lines={result.riskLines} total={result.risk.total} />
                <LineList title="合规补救" lines={result.compliantLines} total={result.compliant.total} />
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
            <h2 className="text-base font-semibold text-[#1E3A5F]">缺失材料与补救清单</h2>
            {result.ok ? (
              <>
                <ul className="mt-3 space-y-2">
                  {result.missing.length === 0 ? <li className="text-sm text-[#1F8A5B]">必备材料已经勾齐。</li> : null}
                  {result.missing.map((item) => (
                    <li key={item.id} className={`rounded-lg px-3 py-2 text-sm ${item.level === "red" ? "bg-[#D94343]/10 text-[#D94343]" : "bg-[#D9822B]/10 text-[#9a5a12]"}`}>
                      {item.level === "red" ? "缺失：" : "提醒："}
                      {item.label}
                    </li>
                  ))}
                </ul>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-[#243044]">
                  {result.remedies.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
                <div className="mt-4 rounded-xl bg-[#F8F6F1] p-3">
                  <p className="text-sm font-semibold text-[#1E3A5F]">建议协商区间 {result.negotiation.label}</p>
                  <p className="tabular mt-1 text-lg text-[#1E3A5F]">
                    {formatYuan(result.negotiation.low)} ~ {formatYuan(result.negotiation.high)}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[#1E3A5F]">{settlementAdvice(result.negotiation.label)}</p>
                  {result.strategyNotes.length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[#5c6b7e]">
                      {result.strategyNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-1 text-xs leading-5 text-[#6d6256]">N 按经济补偿基数（触发封顶时用封顶数），上浮月份按上月实发，不吃三倍社平封顶。区间用来谈，不代替依法应付款。</p>
                </div>
                <p className="mt-3 text-xs leading-6 text-[#5c6b7e]">{result.formula}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => downloadReport(result, employee, rules, scenario.label)}>导出《内部风控测算报告》</Button>
                  <Button variant="outline" onClick={() => window.print()}>
                    打印 / 导出 PDF
                  </Button>
                </div>
                <p className="mt-2 text-xs leading-5 text-[#6d6256]">打印窗口里选择「另存为 PDF」即可。报告和本页使用同一组金额。</p>
              </>
            ) : (
              <p className="mt-3 text-sm text-[#D9822B]">{result.message}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function LineList({ title, lines, total }: { title: string; lines: { id: string; label: string; amount: number }[]; total: number }) {
  return (
    <div>
      <p className="text-xs font-semibold text-[#1E3A5F]">{title}</p>
      <ul className="mt-1 space-y-1 text-sm">
        {lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-3">
            <span className="min-w-0">{line.label}</span>
            <span className="tabular shrink-0">{formatYuan(line.amount)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-3 border-t border-[#efe8dc] pt-1 font-semibold">
          <span>合计</span>
          <span className="tabular">{formatYuan(total)}</span>
        </li>
      </ul>
    </div>
  );
}
