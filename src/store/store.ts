import { applyConfirmed, makeEvent } from "../domain/apply";
import { buildMigrationPack, previewMigration, readMigrationPack, type ConflictPreview } from "../domain/migrate";
import { createEmptyMaster } from "../domain/defaults";
import { createDemoMaster } from "../demo/seed";
import { mergeRoster, previewRosterRows, type RosterPreview, type RosterRow } from "../domain/rosterImport";
import { stamp } from "../domain/dates";
import {
  WorkspaceRejected,
  type CommitResult,
  type DraftInput,
  type MasterData,
  type MigrationPack,
  type RulesGlobal,
  type SnapshotMeta,
  type SnapshotRecord,
} from "../domain/types";

export interface Persistence {
  save(master: MasterData): Promise<void>;
  saveSnapshot(snapshot: SnapshotRecord): Promise<void>;
  listSnapshots(): Promise<SnapshotMeta[]>;
  loadSnapshot(snapshotId: string): Promise<SnapshotRecord | null>;
}

export interface WorkspaceStore {
  readonly mode: "demo" | "real";
  loadMaster(): Promise<MasterData>;
  getGlobalRules(): Promise<RulesGlobal>;
  commitDraft(event: DraftInput): Promise<CommitResult>;
  exportMigration(): Promise<MigrationPack>;
  previewMigration(input: unknown): Promise<ConflictPreview>;
  applyMigration(input: unknown, options: { confirm: boolean }): Promise<MasterData>;
  previewRoster(rows: RosterRow[]): Promise<RosterPreview>;
  applyRoster(rows: RosterRow[], options: { confirm: boolean }): Promise<MasterData>;
  listSnapshots(): Promise<SnapshotMeta[]>;
  rollback(snapshotId: string, options: { confirm: boolean }): Promise<MasterData>;
}

let snapshotSequence = 1;

function snapshotId(): string {
  snapshotSequence += 1;
  return `S${String(snapshotSequence).padStart(4, "0")}`;
}

export function createStore(options: {
  mode: "demo" | "real";
  initial?: MasterData;
  persistence?: Persistence | null;
  now?: () => Date;
}): WorkspaceStore {
  if (options.mode === "demo" && options.persistence) {
    throw new WorkspaceRejected("演示沙盒不能绑定本机数据库。");
  }
  let state = structuredClone(options.initial ?? createEmptyMaster());
  const memorySnapshots: SnapshotRecord[] = [];
  const persistence = options.mode === "demo" ? null : options.persistence ?? null;
  const now = () => stamp(options.now ? options.now() : new Date());

  async function write(next: MasterData) {
    state = next;
    if (persistence) await persistence.save(structuredClone(state));
  }

  async function pushSnapshot(label: string) {
    const record: SnapshotRecord = {
      snapshot_id: snapshotId(),
      label,
      created_at: now(),
      layers: structuredClone(state),
    };
    memorySnapshots.push(record);
    if (persistence) await persistence.saveSnapshot(structuredClone(record));
  }

  return {
    mode: options.mode,
    async loadMaster() {
      return structuredClone(state);
    },
    async getGlobalRules() {
      return structuredClone(state.rules_global);
    },
    async commitDraft(event) {
      if (event.status !== "draft" && event.status !== "confirmed") {
        throw new WorkspaceRejected("只有已确认的结论才能更新主数据。");
      }
      const next = structuredClone(state);
      const clock = now();
      const draftEvent = makeEvent(next, event, clock, event.status === "confirmed", "");
      if (event.status === "draft") {
        next.domain_events.push(draftEvent);
        await write(next);
        return {
          applied: false,
          event: draftEvent,
          master: structuredClone(state),
          message: "草稿未确认，不会更新主数据。",
        };
      }
      const message = applyConfirmed(next, event, draftEvent, clock);
      next.domain_events.push(draftEvent);
      await write(next);
      return { applied: true, event: draftEvent, master: structuredClone(state), message };
    },
    async exportMigration() {
      return buildMigrationPack(state, now());
    },
    async previewMigration(input) {
      return previewMigration(state, input);
    },
    async applyMigration(input, options) {
      const pack = readMigrationPack(input);
      if (!options.confirm) throw new WorkspaceRejected("尚未确认，不能覆盖现有主数据。");
      await pushSnapshot("导入前的整包快照");
      await write(structuredClone(pack.layers));
      return structuredClone(state);
    },
    async previewRoster(rows) {
      return previewRosterRows(state, rows);
    },
    async applyRoster(rows, options) {
      if (!options.confirm) throw new WorkspaceRejected("尚未确认，不能覆盖现有花名册。");
      const preview = previewRosterRows(state, rows);
      if (preview.errors.length) throw new WorkspaceRejected(preview.errors[0]);
      await pushSnapshot("花名册导入前");
      await write(mergeRoster(state, rows, now()));
      return structuredClone(state);
    },
    async listSnapshots() {
      if (persistence) return persistence.listSnapshots();
      return memorySnapshots.map(({ snapshot_id, label, created_at }) => ({ snapshot_id, label, created_at }));
    },
    async rollback(snapshotIdValue, options) {
      if (!options.confirm) throw new WorkspaceRejected("尚未确认，不能回滚主数据。");
      const found = persistence
        ? await persistence.loadSnapshot(snapshotIdValue)
        : memorySnapshots.find((item) => item.snapshot_id === snapshotIdValue) ?? null;
      if (!found) throw new WorkspaceRejected("找不到要回滚的版本。");
      await pushSnapshot("回滚前的整包快照");
      await write(structuredClone(found.layers));
      return structuredClone(state);
    },
  };
}

export function createDemoStore(now?: () => Date): WorkspaceStore {
  return createStore({ mode: "demo", initial: createDemoMaster(), persistence: null, now });
}
