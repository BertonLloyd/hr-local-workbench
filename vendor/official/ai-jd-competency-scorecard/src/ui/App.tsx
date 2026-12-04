import { useEffect, useState } from "react";
import {
  ACTION_CONFIG,
  ACTION_IMPORT,
  ACTION_LOAD,
  ACTION_MANUAL,
  APP_TITLE,
  GUIDE_BANNER,
  MODE_COMPARE,
  MODE_EDITOR,
} from "../content/copy";
import type { LevelId } from "../domain/types";
import { LEVEL_IDS, TAGS, positionKey } from "../domain/types";
import { ComparePanel } from "./ComparePanel";
import { ConfigDialog, ImportDialog, ManualDialog } from "./Dialogs";
import { ExportBar } from "./ExportBar";
import { JdPanel, PrintJd } from "./JdPanel";
import { ScorePanel } from "./ScorePanel";
import { Dialog, PrimaryButton } from "./primitives";
import { useWorkbench } from "./useWorkbench";
import { hostPublish } from "./hrHost";

export default function App() {
  const work = useWorkbench();
  const [manualOpen, setManualOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | { title: string; body: string; run: () => void }>(null);
  const { state, position } = work;
  useEffect(() => {
    hostPublish({ title: position?.title ?? "", trackId: state.trackId, levelId: state.levelId });
  }, [position, state.trackId, state.levelId]);
  const supportsTags = Boolean(position?.duties.some((duty) => Object.keys(duty.affinity).length > 0));

  function levelTitle(levelId: LevelId): string {
    const found = state.positions[positionKey(state.trackId, levelId)];
    const meta = state.config.levels.find((level) => level.id === levelId);
    if (!found) return meta ? `${meta.ladderName} · ${meta.code}` : levelId;
    return `${found.title} · ${found.levelCode}`;
  }

  return (
    <>
      <div className="no-print min-h-screen">
        <header className="z-30 bg-navy text-paper lg:sticky lg:top-0">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-base font-semibold leading-snug sm:text-lg">{APP_TITLE}</h1>
              <div className="mt-2 inline-flex rounded-full bg-white/10 p-1">
                <button
                  type="button"
                  className={`rounded-full px-3 py-1.5 text-sm ${state.mode === "editor" ? "bg-emerald text-white" : "text-paper"}`}
                  onClick={() => work.setMode("editor")}
                >
                  {MODE_EDITOR}
                </button>
                <button
                  type="button"
                  className={`rounded-full px-3 py-1.5 text-sm ${state.mode === "compare" ? "bg-emerald text-white" : "text-paper"}`}
                  onClick={() => work.setMode("compare")}
                >
                  {MODE_COMPARE}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg bg-emerald px-3 py-2 text-sm font-medium text-white"
                onClick={() =>
                  setConfirm({
                    title: ACTION_LOAD,
                    body: "将用经典岗位库替换当前全部岗位内容。职级命名、素质词条和分数线会保留。确定加载？",
                    run: () => work.loadClassic(),
                  })
                }
              >
                {ACTION_LOAD}
              </button>
              <button type="button" className="rounded-lg border border-white/25 px-3 py-2 text-sm" onClick={() => setImportOpen(true)}>
                {ACTION_IMPORT}
              </button>
              <button type="button" className="rounded-lg border border-white/25 px-3 py-2 text-sm" onClick={() => setManualOpen(true)}>
                {ACTION_MANUAL}
              </button>
              <button type="button" className="rounded-lg border border-white/25 px-3 py-2 text-sm" onClick={() => setConfigOpen(true)}>
                {ACTION_CONFIG}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-4 px-4 py-4">
          {state.guideVisible ? (
            <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald bg-white px-4 py-3">
              <p className="text-sm leading-6 text-navy">{GUIDE_BANNER}</p>
              <button type="button" className="shrink-0 text-sm font-medium text-emerald" onClick={work.dismissGuide}>
                关闭引导
              </button>
            </div>
          ) : null}

          {state.status ? (
            <p role="status" className="rounded-xl bg-emerald/10 px-3 py-2 text-sm text-navy">
              {state.status}
            </p>
          ) : null}

          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
            <h2 className="text-lg font-semibold">岗位与职级快速配置</h2>
            <p className="mt-1 text-sm text-navy/75">点选序列和职级即可生成。岗位名称、职责、资格和评分卡都能直接改。</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {state.tracks.map((track) => {
                const first = state.positions[positionKey(track.id, "L1")];
                const last = state.positions[positionKey(track.id, "L4")];
                const active = track.id === state.trackId;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`rounded-xl border px-3 py-3 text-left ${active ? "border-emerald bg-emerald/10" : "border-line bg-paper"}`}
                    onClick={() => work.selectTrack(track.id)}
                  >
                    <span className="block font-semibold">{track.name}</span>
                    <span className="mt-1 block text-sm text-navy/75">
                      {first?.title ?? "待生成"} → {last?.title ?? "待生成"}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 grid gap-2 md:grid-cols-4">
              {LEVEL_IDS.map((levelId, index) => {
                const meta = state.config.levels.find((level) => level.id === levelId);
                const job = state.positions[positionKey(state.trackId, levelId)];
                const active = levelId === state.levelId;
                return (
                  <button
                    key={levelId}
                    type="button"
                    disabled={!job}
                    className={`rounded-xl border px-3 py-3 text-left disabled:opacity-40 ${active ? "border-emerald bg-emerald text-white" : "border-line bg-paper"}`}
                    onClick={() => work.selectLevel(levelId)}
                  >
                    <span className="block text-xs opacity-80">{index < 3 ? `${meta?.code ?? ""} →` : meta?.code}</span>
                    <span className="mt-1 block text-sm font-medium">{meta?.ladderName}</span>
                    <span className="mt-1 block text-sm">{job?.title ?? "此档暂无岗位"}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4">
              <p className="text-sm font-medium">岗位业务特征</p>
              <p className="mt-1 text-sm text-navy/75">
                {supportsTags
                  ? "勾选后按该岗位的标准占比重新分配职责和胜任力权重，合计仍为 100%。再次勾选会覆盖手改过的占比。"
                  : "这份岗位来自导入，没有特征权重。勾选不会改占比，请直接手改。"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {TAGS.map((tag) => {
                  const checked = position?.appliedTags.includes(tag.id) ?? false;
                  return (
                    <label key={tag.id} className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm ${checked ? "border-emerald bg-emerald/10" : "border-line"}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!position || !supportsTags}
                        onChange={() => work.toggleTag(tag.id)}
                      />
                      {tag.label}
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          {!position ? (
            <section className="rounded-2xl border border-amber bg-amber/10 p-4 text-sm">
              当前序列还没有这个职级。请换一档，或点击「加载经典岗位库」。
            </section>
          ) : state.mode === "editor" ? (
            <div className="grid items-start gap-4 xl:grid-cols-2">
              <JdPanel
                position={position}
                complianceOn={state.complianceOn}
                onCompliance={work.setCompliance}
                onChange={work.updatePosition}
                onRestore={() =>
                  setConfirm({
                    title: "恢复此岗位标准表述",
                    body: "将用岗位库中的标准表述覆盖当前岗位上的修改。确定恢复？",
                    run: () => work.restoreCurrent(),
                  })
                }
              />
              <ScorePanel
                position={position}
                scores={work.scores}
                pass={state.config.thresholds.pass}
                watch={state.config.thresholds.watch}
                onChange={work.updatePosition}
                onScore={work.setScore}
                onFill={work.fillScores}
              />
            </div>
          ) : (
            <ComparePanel
              lower={work.lower}
              upper={work.upper}
              lowerId={state.compareLower}
              upperId={state.compareUpper}
              available={work.availableLevels(state.trackId)}
              levelName={levelTitle}
              onPair={work.setCompare}
            />
          )}

          <ExportBar
            position={position}
            lower={work.lower}
            upper={work.upper}
            config={state.config}
            onStatus={work.setStatus}
          />
          <footer className="pb-6 text-sm text-navy/70">计算发生在本机浏览器，不会上传。著作权人：李维天。</footer>
        </main>
      </div>
      {position ? <PrintJd position={position} /> : null}
      {manualOpen ? <ManualDialog onClose={() => setManualOpen(false)} /> : null}
      {configOpen ? <ConfigDialog config={state.config} onClose={() => setConfigOpen(false)} onSave={work.saveConfig} /> : null}
      {importOpen ? (
        <ImportDialog
          levels={state.config.levels}
          positions={Object.values(state.positions)}
          onClose={() => setImportOpen(false)}
          onImport={(positions, warnings) => work.applyImported(positions, warnings)}
        />
      ) : null}
      {confirm ? (
        <Dialog title={confirm.title} onClose={() => setConfirm(null)}>
          <p className="text-sm leading-6">{confirm.body}</p>
          <div className="mt-4 flex gap-2">
            <PrimaryButton
              onClick={() => {
                confirm.run();
                setConfirm(null);
              }}
            >
              确定
            </PrimaryButton>
            <PrimaryButton tone="ghost" onClick={() => setConfirm(null)}>
              取消
            </PrimaryButton>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
