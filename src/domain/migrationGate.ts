import type { WorkspaceStore } from "../store/store";
import { WorkspaceRejected } from "./types";

export interface StagedMigration {
  mode: "demo" | "real";
  pack: unknown;
}

export function stageMigration(mode: "demo" | "real", pack: unknown): StagedMigration {
  return { mode, pack };
}

export function discardMigrationOnSwitch(staged: StagedMigration | null, nextMode: "demo" | "real"): StagedMigration | null {
  if (!staged || staged.mode !== nextMode) return null;
  return staged;
}

export async function confirmMigration(store: WorkspaceStore, staged: StagedMigration | null) {
  if (!staged) {
    throw new WorkspaceRejected("没有待确认的导入预览。切换演示沙盒和本机正式后，需要重新选择文件。");
  }
  if (staged.mode !== store.mode) {
    throw new WorkspaceRejected("确认替换只能作用于当前正在查看的那一套库，不能把另一套库的预览写进去。");
  }
  return store.applyMigration(staged.pack, { confirm: true });
}
