import { createEmptyMaster, ensureMasterShape } from "../domain/defaults";
import type { MasterData, SnapshotMeta, SnapshotRecord } from "../domain/types";
import { createStore, type Persistence, type WorkspaceStore } from "./store";

const DB_NAME = "hr_workspace_v1";
const STORE = "kv";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("无法打开本机数据库"));
  });
}

function put(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("写入本机数据库失败"));
  });
}

function get<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error ?? new Error("读取本机数据库失败"));
  });
}

export async function openRealStore(): Promise<WorkspaceStore> {
  const db = await openDatabase();
  const persistence: Persistence = {
    async save(master) {
      await put(db, "master", master);
    },
    async saveSnapshot(snapshot) {
      const list = (await get<SnapshotRecord[]>(db, "snapshots")) ?? [];
      list.push(snapshot);
      await put(db, "snapshots", list);
    },
    async listSnapshots() {
      const list = (await get<SnapshotRecord[]>(db, "snapshots")) ?? [];
      return list.map(({ snapshot_id, label, created_at }): SnapshotMeta => ({ snapshot_id, label, created_at }));
    },
    async loadSnapshot(snapshotId) {
      const list = (await get<SnapshotRecord[]>(db, "snapshots")) ?? [];
      return list.find((item) => item.snapshot_id === snapshotId) ?? null;
    },
  };
  const saved = await get<MasterData>(db, "master");
  return createStore({ mode: "real", initial: saved ? ensureMasterShape(saved) : createEmptyMaster(), persistence });
}
