import { useEffect, useMemo, useState } from "react";
import { CheckTable } from "./components/CheckTable.tsx";
import { HeaderBar } from "./components/HeaderBar.tsx";
import { ImportDialog } from "./components/ImportDialog.tsx";
import { KpiCards } from "./components/KpiCards.tsx";
import { ManualDialog } from "./components/ManualDialog.tsx";
import { OtCharts } from "./components/OtCharts.tsx";
import { RulesDialog } from "./components/RulesDialog.tsx";
import { SegmentButton } from "./components/ui.tsx";
import { BASE_MODE_LABEL, BTN_DEMO, GUIDE_TEXT } from "./content/copy.ts";
import { summarize } from "./lib/calculate.ts";
import { demoEmployees } from "./lib/demo.ts";
import { buildAnomalyWorkbook, buildDetailWorkbook, downloadWorkbook } from "./lib/excel.ts";
import {
  abandonDraft,
  commitDraft,
  defaultRules,
  normalizeRules,
  replaceDraft,
  rulesEqual,
  type RuleSession,
} from "./lib/rules.ts";
import {
  clearDataset,
  dismissGuide,
  initialEmployees,
  loadGuideDismissed,
  loadRules,
  saveDataset,
  saveRules,
} from "./lib/storage.ts";
import type { BaseMode, Employee, PayMode, RowFilter } from "./lib/types.ts";
import { hostBoot, hostPublish } from "./lib/hrHost.ts";

export default function App() {
  const [session, setSession] = useState<RuleSession>(() => {
    const effective = loadRules();
    return { effective, draft: structuredClone(effective) };
  });
  const [dataset, setDataset] = useState(() => hostBoot<{ source: "demo" | "import"; employees: Employee[] }>("dataset") ?? initialEmployees());
  const [payMode, setPayMode] = useState<PayMode>("cash");
  const [guideOn, setGuideOn] = useState(() => !loadGuideDismissed());
  const [manualOpen, setManualOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [filter, setFilter] = useState<RowFilter>("all");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");

  const rules = session.effective;
  const summary = useMemo(
    () => summarize(dataset.employees, rules, payMode),
    [dataset.employees, payMode, rules],
  );
  useEffect(() => {
    hostPublish({
      employees: dataset.employees,
      payMode,
      rows: summary.rows.map((row) => ({
        id: row.employee.id,
        payable: row.payable,
        absenceDeduct: row.absenceDeduct,
        pay300: row.pay300,
        restHours: row.restHours,
      })),
    });
  }, [dataset, summary, payMode]);
  const customRules = !rulesEqual(rules, defaultRules());

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 4600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function patchEffective(partial: Partial<typeof rules>) {
    setSession((current) => {
      const effective = normalizeRules({ ...current.effective, ...partial });
      saveRules(effective);
      return { ...current, effective };
    });
  }

  function loadDemo() {
    const employees = demoEmployees();
    const fresh = defaultRules();
    setDataset({ source: "demo", employees });
    setSession({ effective: fresh, draft: structuredClone(fresh) });
    saveRules(fresh);
    clearDataset();
    setPayMode("cash");
    setFilter("all");
    setQuery("");
    setToast("已装回春节 30 人演示考勤，并恢复默认考勤规则。");
  }

  function openRules() {
    setSession((current) => ({ ...current, draft: structuredClone(current.effective) }));
    setRulesOpen(true);
  }

  function exportDetail() {
    const period = periodToken(dataset.employees);
    downloadWorkbook(buildDetailWorkbook(summary.rows, rules, payMode), `${period}加班扣款核算明细.xlsx`);
  }

  function exportAnomaly() {
    const period = periodToken(dataset.employees);
    downloadWorkbook(buildAnomalyWorkbook(summary.rows, rules), `${period}异常员工待确认名单.xlsx`);
  }

  return (
    <div className="min-h-screen min-w-0 overflow-x-hidden bg-paper text-navy">
      <HeaderBar
        onDemo={loadDemo}
        onImport={() => setImportOpen(true)}
        onManual={() => setManualOpen(true)}
        onRules={openRules}
      />
      <main className="mx-auto flex min-w-0 max-w-7xl flex-col gap-4 px-4 py-4">
        {guideOn ? (
          <div className="flex items-start gap-3 rounded-2xl bg-navy px-4 py-3 text-sm leading-6 text-paper">
            <p className="flex-1">{GUIDE_TEXT}</p>
            <button
              type="button"
              className="shrink-0 rounded-full bg-paper px-3 py-1.5 text-sm text-navy"
              onClick={() => {
                dismissGuide();
                setGuideOn(false);
              }}
            >
              关闭引导
            </button>
          </div>
        ) : null}
        <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 ring-1 ring-navy/5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs text-navy/60">加班基数</p>
            <div className="mt-1 flex flex-wrap gap-1 rounded-full bg-paper p-1" role="group" aria-label="加班基数">
              {(Object.keys(BASE_MODE_LABEL) as BaseMode[]).map((mode) => (
                <SegmentButton key={mode} active={rules.baseMode === mode} onClick={() => patchEffective({ baseMode: mode })}>
                  {BASE_MODE_LABEL[mode]}
                </SegmentButton>
              ))}
            </div>
            {rules.baseMode === "custom" ? (
              <label className="mt-2 block text-sm">
                全员自定义基数
                <input
                  value={rules.customBase ?? ""}
                  inputMode="decimal"
                  placeholder="留空则按每人表内的自定义基数"
                  className="mt-1 w-full rounded-xl border border-navy/15 bg-paper px-3 py-2 sm:w-72"
                  onChange={(event) => {
                    const text = event.target.value.trim();
                    patchEffective({ customBase: text === "" ? null : Number(text) });
                  }}
                />
              </label>
            ) : null}
          </div>
          <p className="text-sm text-navy/70">核算期间：{periodLabel(dataset.employees)}。法定节假日加班 300% 不可用调休抵扣。</p>
        </section>
        {customRules ? (
          <p className="rounded-2xl bg-amber/15 px-4 py-3 text-sm leading-6">
            当前考勤规则或基数口径已不是出厂默认，首屏金额可能与说明书里的演示数字不同。点「{BTN_DEMO}」可一起恢复。
          </p>
        ) : null}
        {dataset.employees.some((employee) => employee.daily.length === 0) ? (
          <p className="rounded-2xl bg-white px-4 py-3 text-sm leading-6 ring-1 ring-navy/5">
            这批数据里有月汇总。三类加班小时按表内已分好的列计算；只有带日期的明细，才会随三薪日勾选重新归类。
          </p>
        ) : null}
        <KpiCards
          summary={summary}
          payMode={payMode}
          periodLabel={periodLabel(dataset.employees)}
          sourceLabel={dataset.source === "demo" ? "春节30人演示" : "已导入表格"}
          onPayMode={setPayMode}
        />
        <OtCharts summary={summary} payMode={payMode} />
        <CheckTable
          rows={summary.rows}
          rules={rules}
          filter={filter}
          query={query}
          onFilter={setFilter}
          onQuery={setQuery}
          onExportDetail={exportDetail}
          onExportAnomaly={exportAnomaly}
        />
      </main>
      <footer className="mx-auto max-w-7xl px-4 py-6 text-xs leading-5 text-navy/55">
        计算在这台浏览器里完成，考勤和工资不会上传。著作权人：李维天
      </footer>
      {toast ? (
        <div role="status" className="fixed bottom-4 left-1/2 z-[60] max-w-lg -translate-x-1/2 rounded-full bg-navy px-4 py-2 text-center text-sm text-white shadow-lg">
          {toast}
        </div>
      ) : null}
      {manualOpen ? <ManualDialog onClose={() => setManualOpen(false)} /> : null}
      {rulesOpen ? (
        <RulesDialog
          draft={session.draft}
          effective={session.effective}
          onReplaceDraft={(draft) => setSession((current) => replaceDraft(current, draft))}
          onAbandon={() => setSession((current) => abandonDraft(current))}
          onCommit={(draft) => {
            const next = commitDraft({ ...session, draft });
            saveRules(next.effective);
            setSession(next);
          }}
          onClose={() => setRulesOpen(false)}
        />
      ) : null}
      {importOpen ? (
        <ImportDialog
          onClose={() => setImportOpen(false)}
          onImported={(employees: Employee[], notes: string[]) => {
            setDataset({ source: "import", employees });
            saveDataset({ source: "import", employees });
            setImportOpen(false);
            setFilter("all");
            setQuery("");
            setToast(`已导入 ${employees.length} 人。${notes[0] ?? "加班费按当前已生效的规则重算。"}`);
          }}
        />
      ) : null}
    </div>
  );
}

function periodLabel(employees: Employee[]): string {
  const periods = [...new Set(employees.map((employee) => employee.period).filter(Boolean))];
  if (periods.length === 1) {
    const match = /^(\d{4})-(\d{2})$/.exec(periods[0] ?? "");
    if (match) return `${match[1]}年${Number(match[2])}月`;
    return periods[0] ?? "未标期间";
  }
  if (periods.length === 0) return "未标期间";
  return "多个期间";
}

function periodToken(employees: Employee[]): string {
  const label = periodLabel(employees);
  return label === "未标期间" || label === "多个期间" ? "" : label;
}
