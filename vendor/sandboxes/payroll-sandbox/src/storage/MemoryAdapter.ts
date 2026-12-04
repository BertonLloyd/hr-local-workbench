import type { StorageAdapter } from "./StorageAdapter";

export class MemoryAdapter implements StorageAdapter {
  readonly name = "memory";
  private readonly bag = new Map<string, unknown>();

  async get<T>(key: string): Promise<T | null> {
    return this.bag.has(key) ? (this.bag.get(key) as T) : null;
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.bag.set(key, value);
  }

  async remove(key: string): Promise<void> {
    this.bag.delete(key);
  }

  async clear(prefix?: string): Promise<void> {
    if (!prefix) {
      this.bag.clear();
      return;
    }
    for (const key of [...this.bag.keys()]) {
      if (key.startsWith(prefix)) this.bag.delete(key);
    }
  }

  async keys(prefix?: string): Promise<string[]> {
    return [...this.bag.keys()].filter((key) => !prefix || key.startsWith(prefix));
  }
}
