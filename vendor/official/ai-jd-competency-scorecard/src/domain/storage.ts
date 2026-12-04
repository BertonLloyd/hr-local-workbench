import { validateConfig } from "./config";
import type { AppConfig, LevelId, Position, TrackSeed } from "./types";
import { LEVEL_IDS } from "./types";

export const STORAGE_KEY = "jd-scorecard-workbench-v1";

export type PersistedState = {
  version: 1;
  config: AppConfig;
  tracks: TrackSeed[] | null;
  positions: Record<string, Position>;
  trackId: string;
  levelId: LevelId;
  compareLower: LevelId;
  compareUpper: LevelId;
  scores: Record<string, (number | null)[]>;
  guideDismissed: boolean;
  complianceOn: boolean;
  classic: boolean;
};

export function serializeState(state: PersistedState): string {
  return JSON.stringify(state);
}

export function deserializeState(raw: string): PersistedState | null {
  try {
    const parsed = JSON.parse(raw) as PersistedState;
    if (!parsed || parsed.version !== 1) return null;
    const checked = validateConfig(parsed.config);
    if (!checked.config) return null;
    if (!parsed.positions || typeof parsed.positions !== "object") return null;
    if (!LEVEL_IDS.includes(parsed.levelId)) return null;
    if (!LEVEL_IDS.includes(parsed.compareLower) || !LEVEL_IDS.includes(parsed.compareUpper)) return null;
    return { ...parsed, config: checked.config };
  } catch {
    return null;
  }
}

export function loadState(): PersistedState | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return deserializeState(raw);
  } catch {
    return null;
  }
}

export function saveState(state: PersistedState): string | null {
  const raw = serializeState(state);
  if (typeof localStorage === "undefined") return null;
  try {
    localStorage.setItem(STORAGE_KEY, raw);
    return null;
  } catch {
    return "本机存储空间不足，这次修改可能无法在刷新后保留。";
  }
}
