import { cloneConfig, createDefaultConfig, sanitizeConfig } from "../engine/config";
import type { AppConfig, Education, Resume, Stint } from "../engine/types";

const APPLIED = "rtl.applied.v1";
const DRAFT = "rtl.draft.v1";
const MODE = "rtl.mode.v1";
const REAL = "rtl.real.v1";
const POOL = "rtl.pool.v1";
const WELCOME = "rtl.welcome.v1";

const EDUCATIONS = new Set<Education>(["高中", "中专", "大专", "本科", "硕士", "博士"]);

export interface StoredUi {
  applied: AppConfig;
  draft: AppConfig;
  mode: "demo" | "real";
  realResumes: Resume[];
  pool: string[];
  welcomeDismissed: boolean;
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 浏览器拒绝写入时仍可继续使用当前页面。
  }
}

function readConfig(key: string): AppConfig | null {
  const parsed = sanitizeConfig(readJson(key));
  return parsed.config;
}

function isStint(value: unknown): value is Stint {
  if (!value || typeof value !== "object") return false;
  const row = value as Stint;
  return typeof row.company === "string" && typeof row.title === "string" && typeof row.start === "string";
}

function isResume(value: unknown): value is Resume {
  if (!value || typeof value !== "object") return false;
  const row = value as Resume;
  return (
    typeof row.id === "string" &&
    typeof row.name === "string" &&
    EDUCATIONS.has(row.education) &&
    Array.isArray(row.stints) &&
    row.stints.every(isStint)
  );
}

export function loadUi(): StoredUi {
  const applied = readConfig(APPLIED) ?? createDefaultConfig();
  const draft = readConfig(DRAFT) ?? cloneConfig(applied);
  const mode = readJson(MODE) === "real" ? "real" : "demo";
  const realRaw = readJson(REAL);
  const realResumes = Array.isArray(realRaw) ? realRaw.filter(isResume) : [];
  const poolRaw = readJson(POOL);
  const pool = Array.isArray(poolRaw) ? poolRaw.filter((item): item is string => typeof item === "string") : [];
  return {
    applied,
    draft,
    mode,
    realResumes,
    pool,
    welcomeDismissed: readJson(WELCOME) === true,
  };
}

export function saveApplied(config: AppConfig): void {
  writeJson(APPLIED, config);
}

export function saveDraft(config: AppConfig): void {
  writeJson(DRAFT, config);
}

export function saveMode(mode: "demo" | "real"): void {
  writeJson(MODE, mode);
}

export function saveRealResumes(resumes: Resume[]): void {
  writeJson(REAL, resumes);
}

export function savePool(pool: string[]): void {
  writeJson(POOL, pool);
}

export function saveWelcomeDismissed(): void {
  writeJson(WELCOME, true);
}
