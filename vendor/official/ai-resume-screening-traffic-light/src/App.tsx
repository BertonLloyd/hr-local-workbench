import { useEffect, useMemo, useRef, useState } from "react";
import { LABELS } from "./content/copy";
import { DEMO_RESUMES } from "./data/resumes";
import { AS_OF } from "./engine/dates";
import { cloneConfig, configsEqual, createDefaultConfig, discardDraft, exportPayload, sanitizeConfig } from "./engine/config";
import { countStabilityRisks, scoreAll, stabilityCallout } from "./engine/score";
import type { AppConfig, Resume, ScoreResult } from "./engine/types";
import { DetailDrawer } from "./components/DetailDrawer";
import { HandbookDialog } from "./components/HandbookDialog";
import { ImportDialog } from "./components/ImportDialog";
import { RulesDrawer } from "./components/RulesDrawer";
import { CandidateBoard, PoolBar, ReportCards } from "./components/Workbench";
import { downloadJson } from "./lib/download";
import { downloadInterview, downloadTemplate } from "./lib/excel";
import { loadUi, saveApplied, saveDraft, saveMode, savePool, saveRealResumes, saveWelcomeDismissed } from "./lib/storage";
import { hostBoot, hostPublish } from "./lib/hrHost";

function sortResults(list: ScoreResult[], direction: "desc" | "asc"): ScoreResult[] {
  return [...list].sort((a, b) => {
    const delta = direction === "desc" ? b.score - a.score : a.score - b.score;
    return delta || a.name.localeCompare(b.name, "zh");
  });
}

export function App() {
  const initial = useRef(loadUi()).current;
  const bootResumes = hostBoot<Resume[]>("resumes");
  const [applied, setApplied] = useState<AppConfig>(initial.applied);
  const [draft, setDraft] = useState<AppConfig>(initial.draft);
  const [mode, setMode] = useState<"demo" | "real">(bootResumes ? "real" : initial.mode);
  const [realResumes, setRealResumes] = useState<Resume[]>(bootResumes ?? initial.realResumes);
  const [pool, setPool] = useState<string[]>(initial.pool);
  const [welcomeOn, setWelcomeOn] = useState(!initial.welcomeDismissed);
  const [query, setQuery] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [scanning, setScanning] = useState(false);
  const [landing, setLanding] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [handbookOpen, setHandbookOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState("");

  useEffect(() => saveApplied(applied), [applied]);
  useEffect(() => saveDraft(draft), [draft]);
  useEffect(() => saveMode(mode), [mode]);
  useEffect(() => saveRealResumes(realResumes), [realResumes]);
  useEffect(() => savePool(pool), [pool]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!scanning) return;
    const timer = window.setTimeout(() => setScanning(false), 600);
    return () => window.clearTimeout(timer);
  }, [scanning]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (importOpen) {
        setImportOpen(false);
        return;
      }
      if (handbookOpen) {
        setHandbookOpen(false);
        return;
      }
      if (detailId) {
        setDetailId(null);
        return;
      }
      if (rulesOpen) setRulesOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailId, handbookOpen, importOpen, rulesOpen]);

  const job = draft.jobs.find((item) => item.id === draft.activeJobId) ?? draft.jobs[0];
  const resumes = mode === "demo" ? DEMO_RESUMES : realResumes;
  const scored = useMemo(() => (job ? scoreAll(resumes, job, draft.rules) : []), [draft.rules, job, resumes]);
  useEffect(() => {
    hostPublish({
      lights: scored.map((item) => ({ id: item.resumeId, name: item.name, light: item.light, score: item.score })),
    });
  }, [scored]);
  const visible = scored.filter((result) => {
    const resume = resumes.find((item) => item.id === result.resumeId);
    if (!resume || !query.trim()) return Boolean(resume);
    const hay = [
      resume.name,
      resume.summary,
      resume.city,
      resume.major,
      resume.school,
      resume.skills.join(" "),
      result.advantage,
      ...result.riskTags.map((tag) => tag.text),
      ...resume.stints.flatMap((stint) => [stint.company, stint.title, stint.highlights]),
    ]
      .join("\n")
      .toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });
  const groups = {
    green: sortResults(visible.filter((item) => item.light === "green"), sortDir),
    yellow: sortResults(visible.filter((item) => item.light === "yellow"), sortDir),
    red: sortResults(visible.filter((item) => item.light === "red"), sortDir),
  };
  const paired = {
    green: pair(groups.green, resumes),
    yellow: pair(groups.yellow, resumes),
    red: pair(groups.red, resumes),
  };
  const stabilityText = stabilityCallout(countStabilityRisks(visible));
  const detailResume = resumes.find((item) => item.id === detailId) ?? null;
  const detailResult = scored.find((item) => item.resumeId === detailId) ?? null;
  const poolNames = pool.flatMap((id) => {
    const resume = resumes.find((item) => item.id === id);
    return resume ? [{ id, name: resume.name }] : [];
  });

  function notify(message: string) {
    setToast(message);
  }

  function selectJob(id: string) {
    setDraft((current) => ({ ...current, activeJobId: id }));
    setApplied((current) => (current.jobs.some((item) => item.id === id) ? { ...current, activeJobId: id } : current));
  }

  function loadDemo() {
    setMode("demo");
    setQuery("");
    setPool([]);
    setHandbookOpen(false);
    notify("已载入 15 份脱敏演示简历。打开页面时默认就是这批数据。");
  }

  function screenNow() {
    setLanding(false);
    window.requestAnimationFrame(() => {
      setLanding(true);
      setScanning(true);
    });
  }

  function exportList() {
    if (!job) return;
    const chosen = pool.flatMap((id) => {
      const resume = resumes.find((item) => item.id === id);
      const result = scored.find((item) => item.resumeId === id);
      return resume && result ? [{ resume, result }] : [];
    });
    if (chosen.length === 0) {
      notify("请先在卡片上勾选「加入约面池」。");
      return;
    }
    downloadInterview(chosen, job, draft.rules);
    notify(`已导出 ${chosen.length} 人的面试评估表，文件保存在本机。`);
  }

  function importResumes(next: Resume[]) {
    setRealResumes(next);
    setMode("real");
    setPool([]);
    setQuery("");
  }

  async function importRules(file: File) {
    try {
      const parsed = sanitizeConfig(JSON.parse(await file.text()) as unknown);
      if (!parsed.config) {
        notify(parsed.error ?? "这个文件不是本公司规则。");
        return;
      }
      setDraft(parsed.config);
      setApplied(cloneConfig(parsed.config));
      setFormKey((value) => value + 1);
      notify("已导入规则，并已作为生效版本。");
    } catch {
      notify("文件无法读取，请确认是从本工具导出的规则。");
    }
  }

  const modeHint =
    mode === "demo"
      ? "当前为内置演示 · 候选人信息已脱敏，非真实人员"
      : "当前为本地导入 · 不会上传";

  return (
    <div className="min-h-screen bg-paper text-navy">
      {welcomeOn ? (
        <div className="bg-[#efe6d4] text-sm">
          <div className="mx-auto flex max-w-[1200px] items-start gap-3 px-3 py-2 sm:px-5">
            <p className="flex-1 leading-6">{LABELS.welcome}</p>
            <button
              type="button"
              className="whitespace-nowrap rounded-lg px-2 py-1"
              onClick={() => {
                setWelcomeOn(false);
                saveWelcomeDismissed();
              }}
            >
              知道了
            </button>
          </div>
        </div>
      ) : null}
      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-2 px-3 py-2 sm:px-5">
          <h1 className="min-w-0 text-base font-semibold leading-snug sm:text-lg">
            <span className="sm:hidden">
              <span className="block">AI 简历批量初筛</span>
              <span className="block">与面试红绿灯工作台</span>
            </span>
            <span className="hidden sm:inline">AI 简历批量初筛与面试红绿灯工作台</span>
          </h1>
          <label className="flex w-full items-center gap-2 text-sm sm:w-auto">
            <span className="whitespace-nowrap text-muted">岗位</span>
            <select
              className="w-full rounded-lg border border-line bg-white px-2 py-1.5 sm:max-w-56"
              value={job?.id ?? ""}
              onChange={(event) => selectJob(event.target.value)}
            >
              {draft.jobs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex w-full flex-wrap gap-2 lg:ml-auto lg:w-auto lg:justify-end">
            <button type="button" className="whitespace-nowrap rounded-lg border border-line bg-white px-3 py-1.5 text-sm" onClick={loadDemo}>
              {LABELS.loadDemo}
            </button>
            <button type="button" className="whitespace-nowrap rounded-lg border border-line bg-white px-3 py-1.5 text-sm" onClick={() => setImportOpen(true)}>
              {LABELS.importResumes}
            </button>
            <button type="button" className="whitespace-nowrap rounded-lg border border-line bg-white px-3 py-1.5 text-sm" onClick={exportList}>
              {LABELS.exportList}
            </button>
            <button type="button" className="whitespace-nowrap rounded-lg border border-navy bg-white px-3 py-1.5 text-sm" onClick={() => setRulesOpen(true)}>
              {LABELS.rules}
            </button>
            <button type="button" className="whitespace-nowrap px-1 py-1 text-xs text-navy underline-offset-2 hover:underline" onClick={() => setHandbookOpen(true)}>
              {LABELS.handbook}
            </button>
          </div>
        </div>
        <p className="mx-auto max-w-[1200px] px-3 pb-2 text-xs text-muted sm:px-5">
          <span className="whitespace-nowrap">{LABELS.privacy}</span>
          <span> · </span>
          <span className="whitespace-nowrap">{modeHint}</span>
          <span> · </span>
          <span className="whitespace-nowrap">统计截止 {AS_OF.replace("-", "年")}月</span>
        </p>
      </header>

      <main className="mx-auto max-w-[1200px] px-3 pt-4 pb-28 sm:px-5">
        <ReportCards
          total={visible.length}
          green={groups.green.length}
          yellow={groups.yellow.length}
          red={groups.red.length}
          stabilityText={stabilityText}
          flashKey={visible.length * 1000 + groups.green.length * 100 + groups.yellow.length * 10 + groups.red.length}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="w-full rounded-2xl bg-navy px-5 py-3 text-base font-semibold whitespace-nowrap text-white shadow-sm sm:w-auto"
            onClick={screenNow}
          >
            {scanning ? "正在扫描履历…" : LABELS.screen}
          </button>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="whitespace-nowrap">
              <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-signal-green" />
              绿灯 · 强烈推荐 ≥{draft.rules.greenMin}
            </span>
            <span className="whitespace-nowrap">
              <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-signal-amber" />
              黄灯 · 待复核 {draft.rules.yellowMin}–{Math.max(draft.rules.yellowMin, draft.rules.greenMin - 1)}
            </span>
            <span className="whitespace-nowrap">
              <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-signal-red" />
              红灯 · 建议淘汰 &lt;{draft.rules.yellowMin}
            </span>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">
          当前岗位「{job?.name ?? "未选择"}」· 已按当前规则重算
          {query.trim() ? " · 关键词筛选中，清空搜索可恢复全部" : mode === "demo" ? " · 演示简历均为虚构脱敏" : ""}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
            value={query}
            placeholder="搜索姓名、公司、技能或风险"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="button"
            className="whitespace-nowrap rounded-xl border border-line bg-white px-3 py-2 text-sm"
            onClick={() => setSortDir((value) => (value === "desc" ? "asc" : "desc"))}
          >
            {sortDir === "desc" ? "按分从高到低" : "按分从低到高"}
          </button>
        </div>
        <div className="relative mt-4">
          {resumes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-card px-4 py-10 text-center text-sm leading-7">
              <p>还没有候选人。</p>
              <p className="text-muted">点「{LABELS.loadDemo}」看演示，或点「{LABELS.importResumes}」用本公司数据。</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-card px-4 py-10 text-center text-sm">
              没有符合这个关键词的候选人。清空搜索即可看到全部分组。
            </div>
          ) : (
            <CandidateBoard
              groups={paired}
              landing={landing}
              scanning={scanning}
              pool={pool}
              onOpen={setDetailId}
              onTogglePool={(id) => setPool((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))}
            />
          )}
        </div>
      </main>

      <PoolBar
        names={poolNames}
        onExport={exportList}
        onClear={() => setPool([])}
        onRemove={(id) => setPool((current) => current.filter((item) => item !== id))}
      />

      {rulesOpen && job ? (
        <RulesDrawer
          draft={draft}
          dirty={!configsEqual(draft, applied)}
          formKey={formKey}
          mode={mode}
          onChange={setDraft}
          onClose={() => setRulesOpen(false)}
          onSave={() => {
            setApplied(cloneConfig(draft));
            notify("已保存为生效规则，并写入本机。");
          }}
          onDiscard={() => {
            if (configsEqual(draft, applied)) {
              notify("当前没有未生效的修改。");
              return;
            }
            setDraft(discardDraft(applied));
            setFormKey((value) => value + 1);
            notify("已放弃未生效修改，回到当前已生效规则。");
          }}
          onReset={() => {
            const factory = createDefaultConfig();
            setDraft(factory);
            setApplied(cloneConfig(factory));
            setFormKey((value) => value + 1);
            notify("已恢复默认规则。");
          }}
          onExport={() => {
            downloadJson("本公司招聘筛选规则.json", exportPayload(draft));
            notify("已导出当前规则，文件在本机。");
          }}
          onImportFile={(file) => {
            void importRules(file);
          }}
          onDownloadTemplate={downloadTemplate}
          onOpenImport={() => setImportOpen(true)}
          onMode={(next) => {
            if (next === "demo") loadDemo();
            else setMode("real");
          }}
          onMessage={notify}
        />
      ) : null}

      {detailResume && detailResult && job ? (
        <DetailDrawer
          resume={detailResume}
          result={detailResult}
          job={job}
          rules={draft.rules}
          onClose={() => setDetailId(null)}
          onCopied={(ok) => notify(ok ? "已复制，可粘贴给业务面试官。" : "复制没有成功，请再试一次。")}
        />
      ) : null}

      {handbookOpen ? (
        <HandbookDialog
          onClose={() => setHandbookOpen(false)}
          onLoadDemo={loadDemo}
          onDownloadTemplate={downloadTemplate}
          onOpenImport={() => {
            setHandbookOpen(false);
            setImportOpen(true);
          }}
        />
      ) : null}

      {importOpen ? (
        <ImportDialog
          onClose={() => setImportOpen(false)}
          onDownloadTemplate={downloadTemplate}
          onImported={(next, warnings) => {
            importResumes(next);
            if (warnings.length > 0) notify(warnings[0] ?? "导入完成。");
          }}
          onMessage={notify}
        />
      ) : null}

      {toast ? (
        <div className="fixed bottom-20 left-1/2 z-[80] max-w-[90vw] -translate-x-1/2 rounded-full bg-navy px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function pair(list: ScoreResult[], resumes: Resume[]): Array<{ resume: Resume; result: ScoreResult }> {
  return list.flatMap((result) => {
    const resume = resumes.find((item) => item.id === result.resumeId);
    return resume ? [{ resume, result }] : [];
  });
}
