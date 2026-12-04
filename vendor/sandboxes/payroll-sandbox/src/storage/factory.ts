// 存储工厂：构建默认双引擎管理器（单例）
import { StorageManager } from './StorageManager';
import { LocalStorageAdapter } from './LocalStorageAdapter';
import { IndexedDbAdapter } from './IndexedDbAdapter';
import { MemoryAdapter } from './MemoryAdapter';

const demo = (globalThis as { __HR_MODE?: string }).__HR_MODE === 'demo';
const PREFIX = demo ? 'payroll-demo:' : (import.meta.env.VITE_STORAGE_PREFIX || 'payroll:');
const DB_NAME = demo ? 'payroll-sandbox-db-demo' : 'payroll-sandbox-db';

let manager: StorageManager | null = null;

export function getStorageManager(): StorageManager {
  if (!manager) {
    manager = demo
      ? new StorageManager(new MemoryAdapter(), new MemoryAdapter())
      : new StorageManager(new LocalStorageAdapter(PREFIX), new IndexedDbAdapter(DB_NAME));
  }
  return manager;
}
