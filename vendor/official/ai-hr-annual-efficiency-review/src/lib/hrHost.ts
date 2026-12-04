type BootBag = Record<string, unknown>;

export function hostBoot<T>(key: string): T | undefined {
  const boot = (globalThis as { __HR_BOOT?: BootBag }).__HR_BOOT;
  if (!boot || !Object.prototype.hasOwnProperty.call(boot, key)) return undefined;
  return boot[key] as T;
}

export function hostPublish(snapshot: unknown): void {
  (globalThis as { __HR_SNAPSHOT?: unknown }).__HR_SNAPSHOT = snapshot;
}
