import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BatchWorkbench } from "./components/BatchWorkbench";
import { HandbookDialog } from "./components/HandbookDialog";
import { RulesDialog } from "./components/RulesDialog";
import { SingleWorkbench } from "./components/SingleWorkbench";
import { Button, Dialog, DialogContent, DialogTitle, Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui";
import { CASES, CASE_LIST, type CaseId } from "./engine/cases";
import { calculate } from "./engine/calculate";
import { DISCLAIMER_SENTENCE, DISCLAIMER_SUPPLEMENT, GUIDE_TEXT, PRIVACY_TAG, PRODUCT_TITLE, PROTECTED_BAN_DETAIL, PROTECTED_BAN_HEADLINE, settlementAdvice } from "./engine/copy";
import { formatYuan } from "./engine/money";
import { cloneRules, findCity, loadRules, saveRules } from "./engine/rules";
import { blankEvidence, SCENARIO_MAP } from "./engine/scenarios";
import { emptyExposure } from "./engine/exposure";
import { anyProtection, emptyProtection, type EmployeeInput, type ExposureFacts, type ProtectedFlags, type Rules, type ScenarioId } from "./engine/types";
import { hostBoot, hostPublish } from "./lib/hrHost";

const GUIDE_KEY = "severance-workbench.guide.dismissed.v1";

function readGuide(): boolean {
  try {
    return localStorage.getItem(GUIDE_KEY) !== "1";
  } catch {
    return true;
  }
}

export default function App() {
  const [committedRules, setCommittedRules] = useState(loadRules);
  const [draftRules, setDraftRules] = useState(() => cloneRules(committedRules));
  const bootEmployee = hostBoot<Partial<EmployeeInput>>("employee");
  const bootFlags = hostBoot<ProtectedFlags>("protectedFlags");
  const [caseId, setCaseId] = useState<CaseId | "custom">(bootEmployee ? "custom" : "A");
  const [employee, setEmployee] = useState<EmployeeInput>({ ...CASES.A.employee, ...bootEmployee });
  const [scenarioId, setScenarioId] = useState<ScenarioId>(CASES.A.scenarioId);
  const [evidence, setEvidence] = useState<Record<string, boolean>>({ ...CASES.A.evidence });
  const [protectedFlags, setProtectedFlags] = useState<ProtectedFlags>(bootFlags ?? { ...CASES.A.protectedFlags });
  const [exposure, setExposure] = useState<ExposureFacts>(emptyExposure);
  const [tab, setTab] = useState("single");
  const [guideOn, setGuideOn] = useState(readGuide);
  const [handbookOpen, setHandbookOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [banOpen, setBanOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const consumeImport = useCallback(() => setImportFile(null), []);

  const trainingCaps = hostBoot<{ lines?: Array<{ empId: string; name: string; cap: number; remainingDays: number }> }>("trainingCaps");
  const result = useMemo(
    () =>
      calculate({
        employee,
        scenarioId,
        evidence,
        protectedFlags,
        exposure,
        city: findCity(draftRules, employee.cityId),
        payDays: draftRules.payDays,
        unionIsRedLine: draftRules.unionIsRedLine,
        negotiateLowExtra: draftRules.negotiateLowExtra,
        negotiateHighExtra: draftRules.negotiateHighExtra,
      }),
    [employee, scenarioId, evidence, protectedFlags, exposure, draftRules],
  );
  useEffect(() => {
    hostPublish({
      name: employee.name,
      avgWage: employee.avgWage,
      lastMonthPay: employee.lastMonthPay,
      protected: Object.values(protectedFlags).some(Boolean),
      missing: result.ok ? result.missing.map((item) => ({ id: item.id, label: item.label, level: item.level })) : [],
    });
  }, [employee, protectedFlags, result]);

  function loadCase(id: CaseId) {
    const preset = CASES[id];
    setCaseId(id);
    setEmployee({ ...preset.employee });
    setScenarioId(preset.scenarioId);
    setEvidence({ ...preset.evidence });
    setProtectedFlags(emptyProtection());
    setExposure(emptyExposure());
    setTab("single");
    setBanOpen(false);
  }

  function commitRules(next: Rules) {
    const copy = cloneRules(next);
    setCommittedRules(copy);
    setDraftRules(cloneRules(copy));
    saveRules(copy);
  }

  return (
    <>
      <div className="no-print min-h-screen">
        <header className="border-b border-[#e4dccf] bg-[#F8F6F1]">
          <div className="mx-auto flex max-w-[1180px] flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold leading-snug text-[#1E3A5F] sm:text-[22px]">{PRODUCT_TITLE}</h1>
              <p className="mt-1 inline-flex rounded-full border border-[#1F8A5B]/30 bg-[#e7f6ef] px-2.5 py-0.5 text-xs font-medium text-[#1F8A5B]">
                {PRIVACY_TAG}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => loadCase("A")}>加载高风险演示案例</Button>
              <Button
                variant="outline"
                onClick={() => {
                  setTab("batch");
                  fileRef.current?.click();
                }}
              >
                批量导入测算表
              </Button>
              <Button variant="outline" onClick={() => setHandbookOpen(true)}>
                📖 使用手册
              </Button>
              <Button variant="outline" onClick={() => setRulesOpen(true)}>
                ⚙️ 城市与规则配置
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1180px] space-y-4 px-4 py-4">
          {guideOn ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-[#1E3A5F]/15 bg-white px-4 py-3 shadow-card sm:flex-row sm:items-start">
              <p className="min-w-0 flex-1 text-sm leading-6 text-[#243044]">{GUIDE_TEXT}</p>
              <Button
                variant="outline"
                className="shrink-0"
                onClick={() => {
                  setGuideOn(false);
                  try {
                    localStorage.setItem(GUIDE_KEY, "1");
                  } catch {
                    /* 本机不允许保存时，本次关闭即可。 */
                  }
                }}
              >
                知道了，开始测算
              </Button>
            </div>
          ) : null}

          <div className="flex flex-col gap-2 rounded-2xl border border-[#e4dccf] bg-white p-3 shadow-card sm:flex-row sm:items-center">
            <p className="shrink-0 text-sm font-semibold text-[#1E3A5F]">⚡ 演示案例一键切换</p>
            <div className="flex flex-wrap gap-2">
              {CASE_LIST.map((item) => (
                <Button key={item.id} size="sm" variant={caseId === item.id ? "default" : "outline"} onClick={() => loadCase(item.id)}>
                  案例 {item.id}
                </Button>
              ))}
            </div>
            <p className="min-w-0 text-xs leading-5 text-[#6d6256] sm:ml-auto">
              {tab === "batch"
                ? "这里切换的是单人页的演示案例，批量名单不会被换掉。"
                : caseId === "custom"
                  ? "当前是您改过的测算。"
                  : CASES[caseId].subtitle}
            </p>
          </div>

          {trainingCaps?.lines?.length ? (
            <div className="rounded-2xl border border-[#E7D7C1] bg-[#F8F6F1] px-4 py-3 text-sm leading-6 text-[#1E3A5F]">
              <p>花名册供入的专项培训剩余服务期违约金上限。这笔钱不进入补偿基数，不改未休年假，也不办理解除。</p>
              <ul>
                {trainingCaps.lines.map((line) => (
                  <li key={line.empId}>{line.name} {line.empId}：剩余 {line.remainingDays} 天，上限 {line.cap.toFixed(2)} 元</li>
                ))}
              </ul>
            </div>
          ) : null}

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="single">单人深度测算</TabsTrigger>
              <TabsTrigger value="batch">批量人员优化测算</TabsTrigger>
            </TabsList>
            <TabsContent value="single" className="mt-4">
              <SingleWorkbench
                employee={employee}
                scenarioId={scenarioId}
                evidence={evidence}
                protectedFlags={protectedFlags}
                exposure={exposure}
                rules={draftRules}
                result={result}
                onEmployee={(next) => {
                  setEmployee(next);
                  setCaseId("custom");
                }}
                onScenario={(next) => {
                  setScenarioId(next);
                  setEvidence(blankEvidence(next));
                  setCaseId("custom");
                  if (next !== "misconduct" && anyProtection(protectedFlags)) setBanOpen(true);
                }}
                onEvidence={(next) => {
                  setEvidence(next);
                  setCaseId("custom");
                }}
                onProtected={(next) => {
                  const turnedOn = (Object.keys(next) as (keyof ProtectedFlags)[]).some((key) => next[key] && !protectedFlags[key]);
                  setProtectedFlags(next);
                  setCaseId("custom");
                  if (turnedOn && scenarioId !== "misconduct") setBanOpen(true);
                }}
                onExposure={(next) => {
                  setExposure(next);
                  setCaseId("custom");
                }}
              />
            </TabsContent>
            <TabsContent value="batch" forceMount className="mt-4 data-[state=inactive]:hidden">
              <BatchWorkbench rules={draftRules} importFile={importFile} onConsumedImport={consumeImport} />
            </TabsContent>
          </Tabs>
        </main>

        <footer className="mx-auto max-w-[1180px] px-4 pb-8">
          <p className="text-xs leading-6 text-[#6d6256]">{DISCLAIMER_SENTENCE}</p>
          <p className="mt-2 text-xs leading-6 text-[#6d6256]">{DISCLAIMER_SUPPLEMENT}</p>
        </footer>

        <input
          ref={fileRef}
          className="hidden"
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setTab("batch");
            setImportFile(file);
          }}
        />

        <HandbookDialog open={handbookOpen} onOpenChange={setHandbookOpen} />
        <RulesDialog
          open={rulesOpen}
          onOpenChange={setRulesOpen}
          draft={draftRules}
          committed={committedRules}
          onDraft={commitRules}
          onCommit={commitRules}
        />
        <Dialog open={banOpen} onOpenChange={setBanOpen}>
          <DialogContent className="border-[#D94343]">
            <DialogTitle className="text-base font-semibold leading-7 text-[#D94343]">{PROTECTED_BAN_HEADLINE}</DialogTitle>
            <p className="mt-3 text-sm leading-7 text-[#D94343]">{PROTECTED_BAN_DETAIL}</p>
            <div className="mt-4">
              <Button variant="crimson" onClick={() => setBanOpen(false)}>
                我知道了
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <PrintSheet
        employee={employee}
        scenarioLabel={SCENARIO_MAP[scenarioId].label}
        rules={draftRules}
        result={result}
      />
    </>
  );
}

function PrintSheet({
  employee,
  scenarioLabel,
  rules,
  result,
}: {
  employee: EmployeeInput;
  scenarioLabel: string;
  rules: Rules;
  result: ReturnType<typeof calculate>;
}) {
  const city = findCity(rules, employee.cityId);
  return (
    <article className="print-sheet hidden px-6 py-6 text-sm leading-7 text-black">
      <h1 className="text-xl font-semibold">内部风控测算报告</h1>
      <p>
        {employee.name || "未填写"} · {city.name} {city.year} 年参考值 · {scenarioLabel}
      </p>
      <p>
        入职 {employee.hireDate}，计划离职 {employee.leaveDate}。近 12 个月平均工资 {employee.avgWage} 元，上月实发 {employee.lastMonthPay} 元。
      </p>
      {result.ok ? (
        <>
          <p>
            {result.verdictTitle}。仲裁敞口 {formatYuan(result.risk.total)}，合规补救成本 {formatYuan(result.compliant.total)}，可止损省下 {formatYuan(result.saved)}。
          </p>
          <p>{result.formula}</p>
          <p>
            建议协商区间 {result.negotiation.label}：{formatYuan(result.negotiation.low)} ~ {formatYuan(result.negotiation.high)}。{settlementAdvice(result.negotiation.label)}
          </p>
          <ul>
            {result.missing.map((item) => (
              <li key={item.id}>
                {item.level === "red" ? "缺失" : "提醒"}：{item.label}
              </li>
            ))}
            {result.remedies.map((item) => (
              <li key={item}>补救：{item}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>{result.message}</p>
      )}
      <p>{DISCLAIMER_SENTENCE}</p>
      <p>{DISCLAIMER_SUPPLEMENT}</p>
    </article>
  );
}
