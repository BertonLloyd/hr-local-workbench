/**
 * 轻量 localStorage 封装
 * 使用固定前缀实现多实例隔离，前缀可通过 VITE_STORAGE_PREFIX 配置
 */

const demo = (globalThis as { __HR_MODE?: string }).__HR_MODE === "demo";
const memory = new Map<string, string>();
const PREFIX = demo ? "hr-plan-demo:" : (import.meta.env.VITE_STORAGE_PREFIX || "hr-plan:");

function getKey(key: string): string {
  return `${PREFIX}${key}`;
}

export const scopedStorage = {
  getItem(key: string): string | null {
    if (demo) return memory.get(getKey(key)) ?? null;
    try {
      return localStorage.getItem(getKey(key));
    } catch {
      return null;
    }
  },

  setItem(key: string, value: string): void {
    if (demo) {
      memory.set(getKey(key), value);
      return;
    }
    try {
      localStorage.setItem(getKey(key), value);
    } catch {
      // ignore quota errors
    }
  },

  removeItem(key: string): void {
    if (demo) {
      memory.delete(getKey(key));
      return;
    }
    try {
      localStorage.removeItem(getKey(key));
    } catch {
      // ignore
    }
  },

  clear(): void {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
  },
};
