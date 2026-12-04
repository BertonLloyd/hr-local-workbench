import { useEffect, useState } from "react";
import { localToday } from "./domain/dates";
import { DEMO_AS_OF } from "./demo/seed";
import type { MasterData } from "./domain/types";
import { openRealStore } from "./store/idb";
import { createDemoStore, type WorkspaceStore } from "./store/store";
import { CompliancePage } from "./ui/CompliancePage";
import { CONNECTED_TOOLS, LATER_MODULES, PHASE3_PAGES } from "./ui/labels";
import { AtsPage, BridgePage, LeavePage, MeritPage } from "./ui/Phase3Pages";
import { DocumentsPage, TrainingPage } from "./ui/Phase3bPages";
import { ChainsPage } from "./ui/ChainsPage";
import { MigrationPage } from "./ui/MigrationPage";
import { PayrollDesk } from "./ui/PayrollDesk";
import { RosterPage } from "./ui/RosterPage";
import { RulesDrawer } from "./ui/RulesDrawer";
import { OfficialTool } from "./ui/OfficialTool";
import { Banner, Button } from "./ui/widgets";

type Page = "roster" | "compliance" | "migration" | "payroll" | "leave" | "merit" | "ats" | "bridge" | "documents" | "training" | "chains" | "tool" | "later";

export default function App() {
  const [mode, setMode] = useState<"demo" | "real">("demo");
  const [store, setStore] = useState<WorkspaceStore | null>(null);
  const [master, setMaster] = useState<MasterData | null>(null);
  const [page, setPage] = useState<Page>("roster");
  const [later, setLater] = useState(LATER_MODULES[0]);
  const [tool, setTool] = useState(CONNECTED_TOOLS[0].id);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [asOf, setAsOf] = useState(DEMO_AS_OF);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const created = createDemoStore();
    setStore(created);
    void created.loadMaster().then((data) => {
      setMaster(data);
      setLoading(false);
    });
  }, []);

  async function run(work: () => Promise<string | void>) {
    if (!store) return;
    try {
      const message = await work();
      setMaster(await store.loadMaster());
      setNotice(message || null);
      setError(null);
    } catch (caught) {
      setNotice(null);
      setError(caught instanceof Error ? caught.message : "没有完成。");
    }
  }

  async function useDemo() {
    const created = createDemoStore();
    setStore(created);
    setMaster(await created.loadMaster());
    setMode("demo");
    setAsOf(DEMO_AS_OF);
    setError(null);
    setNotice("已回到演示沙盒。刚才若在正式库里保存过，那些数据还在本机，不会混进样例。");
  }

  async function useReal() {
    setLoading(true);
    setError(null);
    try {
      const created = await openRealStore();
      setStore(created);
      setMaster(await created.loadMaster());
      setMode("real");
      setAsOf(localToday());
      setNotice("已打开本机正式数据。演示沙盒里的修改不会出现在这里。");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "本机数据库没有打开。可以继续用演示沙盒。");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setNotice(null);
  }, [page, tool]);
  const libraryEpoch = `${mode}:${store ? "open" : "wait"}`;
  return (
    <div className="flex min-h-screen flex-col md:h-screen md:overflow-hidden">
      <header className="shrink-0 border-b border-[#1E3A5F]/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-[#1E3A5F]/70">{libraryTitle(mode, master)}</p>
            <h1 className="text-xl font-semibold text-[#1E3A5F]">人事本地工作台</h1>
            <p className="text-sm text-[#1E3A5F]/75">花名册与入转调离主数据 · 著作权人李维天</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant={mode === "demo" ? "primary" : "ghost"} onClick={() => void useDemo()}>演示沙盒</Button>
            <Button variant={mode === "real" ? "primary" : "ghost"} onClick={() => void useReal()}>本机正式</Button>
            <Button variant="ghost" onClick={() => setRulesOpen(true)}>全局规则</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 px-4 py-4 md:min-h-0 md:grid-cols-[220px_minmax(0,1fr)] md:overflow-hidden">
        <nav className="flex gap-2 overflow-auto md:h-full md:flex-col md:overflow-y-auto md:pr-1">
          <NavButton active={page === "roster"} onClick={() => setPage("roster")}>花名册</NavButton>
          <NavButton active={page === "compliance"} onClick={() => setPage("compliance")}>合规预警</NavButton>
          <NavButton active={page === "payroll"} onClick={() => setPage("payroll")}>算薪账期</NavButton>
          {PHASE3_PAGES.map((item) => (
            <NavButton key={item.id} active={page === item.id} onClick={() => setPage(item.id)}>{item.title}</NavButton>
          ))}
          <NavButton active={page === "migration"} onClick={() => setPage("migration")}>迁移与回滚</NavButton>
          <p className="mt-2 hidden px-2 text-xs text-[#1E3A5F]/60 md:block">已接入</p>
          {CONNECTED_TOOLS.map((item) => (
            <button
              key={item.id}
              className={`shrink-0 rounded-lg px-3 py-2 text-left text-sm ${page === "tool" && tool === item.id ? "bg-[#1E3A5F] text-[#F8F6F1]" : "text-[#1E3A5F]/80 hover:bg-white"}`}
              onClick={() => {
                setTool(item.id);
                setPage("tool");
              }}
            >
              {item.title}
            </button>
          ))}
          {LATER_MODULES.length ? <p className="mt-2 hidden px-2 text-xs text-[#1E3A5F]/60 md:block">后续阶段</p> : null}
          {LATER_MODULES.map((item) => (
            <button
              key={item.title}
              className={`shrink-0 rounded-lg px-3 py-2 text-left text-sm ${page === "later" && later.title === item.title ? "bg-[#1E3A5F] text-[#F8F6F1]" : "text-[#1E3A5F]/70 hover:bg-white"}`}
              onClick={() => {
                setLater(item);
                setPage("later");
              }}
            >
              {item.title}
            </button>
          ))}
        </nav>
        <div className="min-w-0 space-y-3 md:h-full md:overflow-y-auto md:pr-1">
          {mode === "demo" ? (
            <Banner tone="info">
              现在是演示沙盒。样例公司和三家用工主体都是虚构的。这里的修改只留在当前页面，刷新后回到样例，不会写入本机数据库。预警基准日固定在 {DEMO_AS_OF}，方便对照样例。
            </Banner>
          ) : (
            <Banner tone="info">现在是本机正式数据，库名 hr_workspace_v1，和演示沙盒分开存放。预警基准日是今天 {asOf}。</Banner>
          )}
          {error ? <Banner tone="bad">{error}</Banner> : null}
          {notice ? <Banner tone="ok">{notice}</Banner> : null}
          {loading || !store || !master ? <p className="text-sm text-[#1E3A5F]">正在准备主数据…</p> : null}
          {store && master && page === "roster" ? <RosterPage key={libraryEpoch} master={master} asOf={asOf} store={store} run={run} /> : null}
          {store && master && page === "compliance" ? <CompliancePage master={master} asOf={asOf} /> : null}
          {store && master && page === "migration" ? <MigrationPage key={libraryEpoch} store={store} run={run} /> : null}
          {store && master && page === "payroll" ? <PayrollDesk master={master} store={store} run={run} /> : null}
          {store && master && page === "leave" ? <LeavePage master={master} store={store} asOf={asOf} run={run} /> : null}
          {store && master && page === "merit" ? <MeritPage master={master} store={store} run={run} /> : null}
          {store && master && page === "ats" ? <AtsPage master={master} store={store} asOf={asOf} run={run} /> : null}
          {store && master && page === "bridge" ? <BridgePage master={master} store={store} asOf={asOf} run={run} /> : null}
          {store && master && page === "documents" ? <DocumentsPage master={master} store={store} run={run} /> : null}
          {store && master && page === "training" ? <TrainingPage master={master} store={store} asOf={asOf} run={run} /> : null}
          {store && master && page === "chains" ? <ChainsPage master={master} store={store} asOf={asOf} run={run} /> : null}
          {store && master && page === "tool" ? <OfficialTool tool={tool} master={master} store={store} mode={mode} asOf={asOf} run={run} /> : null}
          {page === "later" ? (
            <section className="rounded-2xl bg-white p-5 shadow-card">
              <p className="text-xs text-[#D9822B]">还没有放进本版</p>
              <h2 className="mt-1 text-lg font-semibold text-[#1E3A5F]">{later.title}</h2>
              <p className="mt-2 text-sm leading-7 text-[#1E3A5F]/85">{later.detail}</p>
            </section>
          ) : null}
          {mode === "real" && master && master.employees.length === 0 && master.legal_entities.length === 0 && page === "roster" ? (
            <Banner tone="info">本机正式库还没有主数据。请在花名册里维护组织后再录用，或到迁移页导入。演示沙盒里的公司不会写进来。</Banner>
          ) : null}
        </div>
      </main>
      {store && master ? (
        <RulesDrawer master={master} store={store} open={rulesOpen} onClose={() => setRulesOpen(false)} run={run} />
      ) : null}
    </div>
  );
}

function libraryTitle(mode: "demo" | "real", master: MasterData | null): string {
  if (mode === "demo") return "虚构样例 · 澄湾咨询";
  const names = master?.legal_entities.map((item) => item.legal_entity_name).filter(Boolean) ?? [];
  if (!names.length && master) {
    for (const employee of master.employees) {
      if (employee.legal_entity_name && !names.includes(employee.legal_entity_name)) names.push(employee.legal_entity_name);
    }
  }
  if (!names.length) return "本机正式 · 尚未导入主数据";
  return `本机正式 · ${names.join("、")}`;
}

function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      className={`shrink-0 rounded-lg px-3 py-2 text-left text-sm font-medium ${active ? "bg-[#1E3A5F] text-[#F8F6F1]" : "bg-white text-[#1E3A5F]"}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
