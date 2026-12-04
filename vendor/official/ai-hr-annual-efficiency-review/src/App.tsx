import { useEffect, useMemo, useState } from "react";
import { ExportDialog } from "./components/ExportDialog";
import { ImportDialog } from "./components/ImportDialog";
import { LedgerSection } from "./components/LedgerSection";
import { ManualDialog } from "./components/ManualDialog";
import { Overview } from "./components/Overview";
import { RulesDrawer } from "./components/RulesDrawer";
import { DecisionGrid } from "./components/DecisionGrid";
import { SummarySection } from "./components/Sections";
import { GUIDE_TEXT } from "./content/manual";
import { buildDashboard } from "./engine/dashboard";
import { buildDemoLedger, withDemoLedger } from "./engine/demo";
import { listDepartments, setHireCycle } from "./engine/metrics";
import { defaultRules, formToRules, rulesToForm } from "./engine/rules";
import { DEFAULT_VIEW, type Ledger, type Rules, type RulesForm, type ViewQuery } from "./engine/types";
import { downloadBlob } from "./lib/download";
import {
  dismissGuide,
  loadGuideDismissed,
  loadImported,
  loadRules,
  saveImported,
  saveRules,
} from "./lib/persist";
import { hostBoot, hostPublish } from "./lib/hrHost";

export default function App() {
  const [boot] = useState(() => {
    const rules = loadRules() ?? defaultRules();
    return {
      ledger: hostBoot<Ledger>("ledger") ?? loadImported() ?? buildDemoLedger(),
      rules,
      draft: rulesToForm(rules),
      guide: !loadGuideDismissed(),
    };
  });
  const [ledger, setLedger] = useState<Ledger>(boot.ledger);
  useEffect(() => {
    hostPublish({
      year: ledger.year,
      headcount: ledger.employees.length,
      departments: [...new Set(ledger.employees.map((person) => person.department))],
    });
  }, [ledger]);
  const [applied, setApplied] = useState<Rules>(boot.rules);
  const [draft, setDraft] = useState<RulesForm>(boot.draft);
  const [view, setView] = useState<ViewQuery>(DEFAULT_VIEW);
  const [guide, setGuide] = useState(boot.guide);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const departments = useMemo(() => listDepartments(ledger), [ledger]);
  const department =
    view.department === "全公司" || departments.includes(view.department) ? view.department : "全公司";
  const safeView = useMemo(() => ({ ...view, department }), [view, department]);
  const board = useMemo(() => buildDashboard(ledger, applied, safeView), [ledger, applied, safeView]);
  const reportTitle = `${applied.brand.companyName} · ${applied.brand.reportTitle}`;

  function loadDemo() {
    const next = withDemoLedger(applied);
    setLedger(next.ledger);
    saveImported(null);
    setView((current) => ({ ...current, department: "全公司" }));
    setNotice("已重新载入 2025 年度脱敏台账，本公司规则仍保留。");
  }

  return (
    <div className="min-h-screen">
      {guide ? (
        <div className="border-b border-line bg-[#F3E6D8] px-4 py-3">
          <div className="page-wrap flex items-start justify-between gap-3">
            <p className="wrap text-sm">{GUIDE_TEXT}</p>
            <button
              type="button"
              className="biz-btn light"
              onClick={() => {
                setGuide(false);
                dismissGuide();
              }}
            >
              知道了
            </button>
          </div>
        </div>
      ) : null}
      <header className="site-header">
        <div className="header-inner">
          <div className="header-tools">
            <span className="keep text-xs text-mute">本地运行 · 数据不出本机</span>
            <button type="button" className="handbook" onClick={() => setManualOpen(true)}>
              📖 使用手册
            </button>
          </div>
          <div className="header-row">
            <div>
              <div className="brand-lock">
                <h1 className="title-lock">AI HR 年度人效复盘看板</h1>
                <select
                  aria-label="部门"
                  className="dept-select"
                  value={department}
                  onChange={(event) => setView((current) => ({ ...current, department: event.target.value }))}
                >
                  <option value="全公司">全公司</option>
                  {departments.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="wrap mt-1 max-w-xs text-xs text-mute">
                {applied.brand.companyName} · {board.snapshot.label}
              </p>
            </div>
            <div className="top-actions">
              <button type="button" className="biz-btn" onClick={loadDemo}>
                加载年度脱敏台账
              </button>
              <button type="button" className="biz-btn light" onClick={() => setImportOpen(true)}>
                导入花名册/成本表
              </button>
              <button type="button" className="biz-btn light" onClick={() => setExportOpen(true)}>
                导出汇报图文
              </button>
              <button type="button" className="biz-btn light" onClick={() => setRulesOpen(true)}>
                ⚙️ 规则配置
              </button>
            </div>
          </div>
        </div>
      </header>
      <main className="page-wrap space-y-8 px-4 py-6">
        {ledger.employees.some((person) => person.months.some((month) => month.training > 0)) ? (
          <p className="wrap rounded-xl bg-card px-3 py-2 text-sm text-ink">
            主数据供入专项培训费
            {ledger.employees.flatMap((person) => person.months.filter((month) => month.training > 0).map((month) => ` ${person.name} ${person.id} ${month.month} 月 ${month.training.toFixed(2)} 元`)).join("；")}
            。记在培训费栏，不改应发，也不改人效计算公式。没有锁定工资的月份，应发显示 0 只表示没有锁定应发。
          </p>
        ) : null}
        {notice ? (
          <p className="wrap rounded-xl bg-card px-3 py-2 text-sm text-ink" role="status">
            {notice}
          </p>
        ) : null}
        <Overview board={board} view={safeView} onView={setView} />
        <DecisionGrid
          board={board}
          ledger={ledger}
          rules={applied}
          view={safeView}
          onDepartment={(name) => setView((current) => ({ ...current, department: name }))}
        />
        <SummarySection
          board={board}
          title={reportTitle}
          onCopied={(ok) => setNotice(ok ? "摘要已复制。" : "复制没有成功，请直接选中摘要文字。")}
        />
        <LedgerSection
          ledger={ledger}
          view={safeView}
          onCycle={(id, cycle) =>
            setLedger((current) => {
              const next = { ...current, employees: setHireCycle(current.employees, id, cycle) };
              if (next.source === "import") saveImported(next);
              return next;
            })
          }
        />
      </main>
      <footer className="border-t border-line bg-card px-4 py-3">
        <div className="page-wrap flex flex-wrap gap-2 text-xs">
          <span className="keep rounded-full bg-paper px-3 py-1">
            {ledger.source === "demo" ? `脱敏台账 ${ledger.employees.length} 人` : `本公司导入 ${ledger.employees.length} 人`}
          </span>
          <span className="keep rounded-full bg-paper px-3 py-1">
            {ledger.source === "demo" ? "页面姓名已脱敏且每人不同" : "页面显示表内原名"}
          </span>
          <span className="keep rounded-full bg-paper px-3 py-1">不会都变成「某*」</span>
          <span className="keep rounded-full bg-paper px-3 py-1">导入后显示表内原名</span>
          <span className="keep rounded-full bg-paper px-3 py-1">导出明细保留原名</span>
          <span className="keep rounded-full bg-paper px-3 py-1">
            口径：{applied.turnoverBasis}
          </span>
          <span className="keep rounded-full bg-paper px-3 py-1">{board.snapshot.label}</span>
        </div>
      </footer>
      <RulesDrawer
        open={rulesOpen}
        applied={applied}
        draft={draft}
        onDraft={setDraft}
        onClose={() => setRulesOpen(false)}
        onSave={() => {
          const parsed = formToRules(draft);
          if (!parsed.ok) return;
          setApplied(parsed.rules);
          setDraft(rulesToForm(parsed.rules));
          saveRules(parsed.rules);
          setNotice("规则已生效，灯、图表和摘要已按同一套结果重算。");
        }}
        onDiscard={() => {
          setDraft(rulesToForm(applied));
          setNotice("已放弃未生效修改，草稿回到当前生效规则。");
        }}
        onFactory={() => {
          setDraft(rulesToForm(defaultRules()));
          setNotice("草稿已回到出厂规则，尚未生效。若要取消，请点「放弃未生效修改」。");
        }}
        onExportRules={() =>
          downloadBlob(JSON.stringify(rulesToForm(applied), null, 2), "本公司规则.json", "application/json")
        }
        onImportRules={(text) => {
          try {
            const parsed = formToRules(JSON.parse(text) as ReturnType<typeof rulesToForm>);
            if (!parsed.ok) return parsed.errors.join("；");
            setApplied(parsed.rules);
            setDraft(rulesToForm(parsed.rules));
            saveRules(parsed.rules);
            setNotice("已导入本公司规则并生效。");
            return null;
          } catch {
            return "这份规则文件读不出来。";
          }
        }}
      />
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onConfirm={(next) => {
          setLedger(next);
          saveImported(next);
          setView((current) => ({ ...current, department: "全公司" }));
          setImportOpen(false);
          setNotice(`已导入 ${next.employees.length} 人。页面显示表内原名，导出明细也保留原名。`);
        }}
      />
      <ManualDialog open={manualOpen} onClose={() => setManualOpen(false)} />
      <ExportDialog
        open={exportOpen}
        board={board}
        ledger={ledger}
        rules={applied}
        view={safeView}
        onClose={() => setExportOpen(false)}
        onNotice={setNotice}
      />
    </div>
  );
}
