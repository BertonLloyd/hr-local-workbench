export type TagId = "startup" | "cost" | "collab" | "compliance";

export type Affinity = Partial<Record<TagId, number>>;

export type LevelId = "L1" | "L2" | "L3" | "L4";

export type CompKind = "专业硬技能" | "通用素质";

export type Qualification = {
  education: string;
  years: string;
  skill: string;
  industry: string;
};

export type DutySeed = {
  name: string;
  weight: number;
  deliverable: string;
  affinity: Affinity;
};

export type CompSeed = {
  name: string;
  kind: CompKind;
  weight: number;
  target: number;
  s1: string;
  s3: string;
  s5: string;
  question: string;
  probes: string;
  affinity: Affinity;
};

export type LevelSeed = {
  levelId: LevelId;
  title: string;
  reportTo: string;
  span: string;
  decision: string;
  value: string;
  workScope: string;
  outputHeadline: string;
  duties: DutySeed[];
  hard: Qualification;
  plus: Qualification;
  competencies: CompSeed[];
};

export type TrackSeed = {
  id: string;
  name: string;
  levels: LevelSeed[];
};

export type Duty = {
  id: string;
  name: string;
  weight: number;
  baseWeight: number;
  deliverable: string;
  affinity: Affinity;
};

export type Competency = {
  id: string;
  name: string;
  kind: CompKind;
  weight: number;
  baseWeight: number;
  target: number;
  s1: string;
  s3: string;
  s5: string;
  question: string;
  probes: string;
  affinity: Affinity;
};

export type Position = {
  trackId: string;
  trackName: string;
  levelId: LevelId;
  levelLadder: string;
  levelCode: string;
  title: string;
  reportTo: string;
  span: string;
  decision: string;
  value: string;
  workScope: string;
  outputHeadline: string;
  duties: Duty[];
  hard: Qualification;
  plus: Qualification;
  competencies: Competency[];
  appliedTags: TagId[];
};

export type LevelConfig = {
  id: LevelId;
  ladderName: string;
  code: string;
};

export type CultureItem = {
  id: string;
  name: string;
  definition: string;
  s1: string;
  s3: string;
  s5: string;
  question: string;
  probes: string;
  enabled: boolean;
};

export type Thresholds = {
  pass: number;
  watch: number;
};

export type AppConfig = {
  version: 1;
  levels: LevelConfig[];
  thresholds: Thresholds;
  cultures: CultureItem[];
  useCultureForGeneral: boolean;
};

export type Conclusion = "匹配" | "待观察" | "差距过大";

export const LEVEL_IDS: LevelId[] = ["L1", "L2", "L3", "L4"];

export const TAGS: { id: TagId; label: string; hint: string }[] = [
  { id: "startup", label: "0-1 搭建型", hint: "提高从零搭建制度、流程和打法的占比" },
  { id: "cost", label: "降本增效型", hint: "提高成本、效率、预算和产出质量的占比" },
  { id: "collab", label: "跨部门强协同", hint: "提高协同推动、对齐口径和联合交付的占比" },
  { id: "compliance", label: "强合规风控", hint: "提高规则校验、授权边界和风险前置的占比" },
];

export function positionKey(trackId: string, levelId: string): string {
  return `${trackId}::${levelId}`;
}
