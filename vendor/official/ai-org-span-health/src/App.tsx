import { useEffect, useMemo, useState } from "react";
import { DeptBoard } from "./components/DeptBoard";
import { GuideBar, readGuideVisible } from "./components/GuideBar";
import { HandbookDialog } from "./components/HandbookDialog";
import { ImportDialog } from "./components/ImportDialog";
import { KpiRow } from "./components/KpiRow";
import { OrgTree } from "./components/OrgTree";
import { RulesDialog } from "./components/RulesDialog";
import { SummaryPanel } from "./components/SummaryPanel";
import { TopBar } from "./components/TopBar";
import { builtinPeople } from "./data/builtinRoster";
import { diagnose } from "./lib/diagnose";
import { downloadDiagnosis } from "./lib/excel";
import { downloadOrgPng } from "./lib/png";
import { loadRules, type Rules } from "./lib/rules";
import { buildSummary } from "./lib/summary";
import type { Notice, Person } from "./types";
import { hostBoot, hostPublish } from "./lib/hrHost";

export default function App() {
  const [rules, setRules] = useState<Rules>(() => loadRules());
  const [people, setPeople] = useState<Person[]>(() => hostBoot<Person[]>("people") ?? builtinPeople());
  const [extraNotices, setExtraNotices] = useState<Notice[]>([]);
  const [view, setView] = useState<"tree" | "dept">("tree");
  const [highlight, setHighlight] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [summaryOn, setSummaryOn] = useState(false);
  const [guideOn, setGuideOn] = useState(readGuideVisible);
  const [importOpen, setImportOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [handbookOpen, setHandbookOpen] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [focusCursor, setFocusCursor] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const diagnosis = useMemo(() => diagnose(people, rules), [people, rules]);
  useEffect(() => {
    hostPublish({ people: people.map((person) => ({ id: person.id, name: person.name, managerName: person.managerName })) });
  }, [people]);
  const summary = useMemo(() => buildSummary(diagnosis, rules), [diagnosis, rules]);
  const focusTargets = useMemo(() => {
    const ids: string[] = [];
    const seen = new Set<string>();
    const push = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      ids.push(id);
    };
    for (const node of diagnosis.wide) push(node.person.id);
    for (const node of diagnosis.narrow) push(node.person.id);
    for (const node of diagnosis.nodes) if (node.onDeepPath) push(node.person.id);
    return ids;
  }, [diagnosis]);
  const notices = [...extraNotices, ...diagnosis.notices];

  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((current) => (current === text ? null : current)), 2600);
  };

  const replaceRoster = (next: Person[], notes: Notice[], message: string) => {
    setPeople(next);
    setExtraNotices(notes);
    setCollapsed(new Set());
    setSelectedId(null);
    setHighlight(false);
    showToast(message);
  };

  return (
    <div className="min-h-screen">
      <TopBar
        view={view}
        onView={setView}
        onLoadDemo={() => replaceRoster(builtinPeople(), [], "已载入 85 人演示花名册")}
        onImport={() => setImportOpen(true)}
        onGuide={() => setHandbookOpen(true)}
        onRules={() => setRulesOpen(true)}
      />
      {guideOn ? <GuideBar onClose={() => setGuideOn(false)} /> : null}
      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4">
        <KpiRow diagnosis={diagnosis} rules={rules} />
        {notices.length ? (
          <div className="space-y-2">
            {notices.map((notice) => (
              <p key={notice.message} className={`rounded-lg border bg-paper px-3 py-2 text-sm ${notice.level === "error" ? "border-seal text-seal" : "border-amber text-amber"}`}>
                {notice.message}
              </p>
            ))}
          </div>
        ) : null}
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            {view === "tree" ? (
              <OrgTree
                diagnosis={diagnosis}
                collapsed={collapsed}
                highlight={highlight}
                selectedId={selectedId}
                focusTick={focusTick}
                focusId={focusId}
                onToggleHighlight={() => {
                  const next = !highlight;
                  setHighlight(next);
                  if (next) {
                    const id = diagnosis.wide[0]?.person.id ?? diagnosis.narrow[0]?.person.id ?? null;
                    if (id) setSelectedId(id);
                  }
                }}
                onFocus={() => {
                  if (!focusTargets.length) {
                    showToast("当前没有异常节点");
                    return;
                  }
                  const id = focusTargets[focusCursor % focusTargets.length] ?? null;
                  if (!id) return;
                  setFocusCursor((value) => value + 1);
                  setFocusId(id);
                  setSelectedId(id);
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    const guard = new Set<string>();
                    let parent = diagnosis.byId.get(id)?.parentId ?? null;
                    while (parent && !guard.has(parent)) {
                      guard.add(parent);
                      next.delete(parent);
                      parent = diagnosis.byId.get(parent)?.parentId ?? null;
                    }
                    return next;
                  });
                  setView("tree");
                  setFocusTick((value) => value + 1);
                }}
                onExpandAll={() => setCollapsed(new Set())}
                onCollapseAll={() => {
                  const next = new Set<string>();
                  for (const node of diagnosis.nodes) if (node.childIds.length) next.add(node.person.id);
                  setCollapsed(next);
                }}
                onChangePeople={(next, message) => {
                  setPeople(next);
                  if (message) showToast(message);
                }}
                onNodeClick={(id) => {
                  setSelectedId(id);
                  const node = diagnosis.byId.get(id);
                  if (!node || node.childIds.length === 0) return;
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  });
                }}
              />
            ) : (
              <DeptBoard diagnosis={diagnosis} rules={rules} />
            )}
          </div>
          <SummaryPanel
            summary={summary}
            open={summaryOn}
            disabled={diagnosis.total === 0}
            onGenerate={() => setSummaryOn(true)}
            onPng={() => {
              void downloadOrgPng({ diagnosis, rules, collapsed, highlight }).catch(() => showToast("架构图没有导出成功，请换 Chrome 或 Edge 再试一次。"));
            }}
            onExcel={() => downloadDiagnosis(diagnosis, rules, summary)}
          />
        </div>
      </main>
      <footer className="mx-auto max-w-[1440px] px-4 pb-8 text-xs text-ink/55">计算全部在本机浏览器完成，花名册不会离开这台电脑。© 李维天</footer>
      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onConfirm={(next, notes) => replaceRoster(next, notes, `已导入 ${next.length} 人`)}
      />
      <RulesDialog open={rulesOpen} rules={rules} onOpenChange={setRulesOpen} onApply={setRules} />
      <HandbookDialog open={handbookOpen} onOpenChange={setHandbookOpen} />
      {toast ? (
        <div role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-paper shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
