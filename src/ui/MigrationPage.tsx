import { useEffect, useState } from "react";
import { formatInShanghai } from "../domain/dates";
import { downloadBuffer, downloadJson, migrationWorkbookBuffer, readMigrationWorkbook } from "../domain/excel";
import type { ConflictPreview } from "../domain/migrate";
import { confirmMigration, discardMigrationOnSwitch, stageMigration, type StagedMigration } from "../domain/migrationGate";
import type { SnapshotMeta } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { Banner, Button } from "./widgets";

export function MigrationPage({
  store,
  run,
}: {
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
}) {
  const [preview, setPreview] = useState<ConflictPreview | null>(null);
  const [staged, setStaged] = useState<StagedMigration | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [pendingRollback, setPendingRollback] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  async function refresh() {
    setSnapshots(await store.listSnapshots());
  }
  useEffect(() => {
    let cancelled = false;
    void store.listSnapshots().then((items) => {
      if (!cancelled) setSnapshots(items);
    });
    setStaged((current) => discardMigrationOnSwitch(current, store.mode));
    setPreview(null);
    return () => {
      cancelled = true;
    };
  }, [store]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">换机迁移</h2>
        <p className="mt-1 text-sm leading-6 text-[#1E3A5F]/80">
          导出包含四层主数据、数据包版本和校验和。导入先核对校验和，再给出冲突预览。没有点确认之前，现有数据一行都不会被盖掉。确认替换前会自动留下可回滚的版本。
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void run(async () => {
            downloadJson(`人事主数据-${today()}.json`, await store.exportMigration());
            return "已导出全量数据包。";
          })}>导出全量数据包</Button>
          <Button variant="ghost" onClick={() => void run(async () => {
            const migration = await store.exportMigration();
            downloadBuffer(`人事主数据-${today()}.xlsx`, migrationWorkbookBuffer(migration), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            return "已导出迁移工作簿。";
          })}>导出迁移工作簿</Button>
        </div>
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">导入</h2>
        <label className="mt-3 inline-flex cursor-pointer rounded-lg border border-[#1E3A5F]/20 bg-white px-3 py-2 text-sm text-[#1E3A5F]">
          选择迁移文件
          <input
          className="sr-only"
          type="file"
          accept=".json,.xlsx"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            setLocalError(null);
            setPreview(null);
            try {
              const nextPack = file.name.toLowerCase().endsWith(".json")
                ? JSON.parse(await file.text()) as unknown
                : readMigrationWorkbook(await file.arrayBuffer());
              const nextPreview = await store.previewMigration(nextPack);
              setStaged(stageMigration(store.mode, nextPack));
              setPreview(nextPreview);
            } catch (error) {
              setLocalError(error instanceof Error ? error.message : "无法读取这个文件。");
            }
          }}
        />
        </label>
        {localError ? <div className="mt-3"><Banner tone="bad">{localError}</Banner></div> : null}
        {preview ? (
          <div className="mt-3 space-y-2 text-sm">
            <Banner tone="ok">校验和已通过。下面是和当前主数据的差异，确认后才会整包替换。</Banner>
            {preview.diffs.map((diff) => (
              <div key={diff.layer} className="rounded-xl bg-[#F8F6F1] p-3">
                <p className="font-medium text-[#1E3A5F]">{diff.label}：新增 {diff.added}，变更 {diff.changed}，移除 {diff.removed}，未改 {diff.unchanged}</p>
                {diff.samples.map((sample) => (
                  <p key={`${sample.kind}-${sample.key}`} className="mt-1 text-[#1E3A5F]/80">{sample.kind} {sample.key}：{sample.before} → {sample.after}</p>
                ))}
              </div>
            ))}
            <Button onClick={() => void run(async () => {
              await confirmMigration(store, staged);
              setPreview(null);
              setStaged(null);
              await refresh();
              return "已按确认结果替换当前这套主数据，并留下回滚版本。";
            })}>确认替换</Button>
          </div>
        ) : null}
      </section>
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">版本回滚</h2>
        {snapshots.length === 0 ? <p className="mt-2 text-sm text-[#1E3A5F]/70">还没有可回滚的版本。导入或花名册批量写入前会自动保存一份。</p> : (
          <ul className="mt-3 space-y-2 text-sm">
            {snapshots.map((snapshot) => (
              <li key={snapshot.snapshot_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F6F1] px-3 py-2">
                <span>{snapshot.label} · {formatInShanghai(snapshot.created_at)}</span>
                {pendingRollback === snapshot.snapshot_id ? (
                  <Button variant="danger" onClick={() => void run(async () => {
                    await store.rollback(snapshot.snapshot_id, { confirm: true });
                    setPendingRollback(null);
                    await refresh();
                    return "已回滚到所选版本。";
                  })}>确认回滚</Button>
                ) : (
                  <Button variant="ghost" onClick={() => setPendingRollback(snapshot.snapshot_id)}>回滚到这一版</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function today(): string {
  const date = new Date();
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}
