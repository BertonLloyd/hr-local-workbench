export type Education = "高中" | "中专" | "大专" | "本科" | "硕士" | "博士";

export type Light = "green" | "yellow" | "red";

export interface Stint {
  company: string;
  title: string;
  start: string;
  end: string | null;
  industry: string;
  highlights: string;
  intern: boolean;
  campus: boolean;
  unparsed?: boolean;
}

export interface Resume {
  id: string;
  name: string;
  education: Education;
  school: string;
  major: string;
  city: string;
  phone: string;
  email: string;
  expectedSalary: number | null;
  skills: string[];
  summary: string;
  stints: Stint[];
}

export interface JobProfile {
  id: string;
  name: string;
  educationMin: Education;
  minYears: number;
  salaryMin: number;
  salaryMax: number;
  mustKeywords: string[];
  bonusKeywords: string[];
  vetoKeywords: string[];
  relatedHints: string[];
}

export interface Weights {
  skill: number;
  industry: number;
  stability: number;
  salary: number;
  potential: number;
}

export interface ScoringRules {
  weights: Weights;
  greenMin: number;
  yellowMin: number;
  hopYears: number;
  hopMax: number;
  gapMonths: number;
  ignoreIntern: boolean;
  valueQuestions: string[];
  businessQuestions: string[];
}

export interface AppConfig {
  jobs: JobProfile[];
  activeJobId: string;
  rules: ScoringRules;
}

export interface TransitionFact {
  date: string;
  fromCompany: string;
  toCompany: string;
  toTitle: string;
}

export interface GapFact {
  months: number;
  fromCompany: string;
  toCompany: string;
  fromEnd: string;
  toStart: string;
}

export interface ScoreFacts {
  relevantYears: number;
  hops: number;
  maxGap: number;
  hitKeywords: string[];
  missedKeywords: string[];
  bonusHits: string[];
  vetoHits: string[];
  salaryOverPct: number | null;
  eduGap: number;
  yearsShort: number;
  countedStints: number;
  transitions: TransitionFact[];
  gaps: GapFact[];
}

export interface DimensionScores {
  skill: number;
  industry: number;
  stability: number;
  salary: number;
  potential: number;
}

export interface PenaltyItem {
  label: string;
  points: number;
}

export interface RiskTag {
  text: string;
}

export interface Diagnosis {
  title: string;
  detail: string;
  checkPoint: string;
  level: "alert" | "info";
}

export interface StarQuestion {
  question: string;
  focus: string;
}

export interface ScoreResult {
  resumeId: string;
  name: string;
  score: number;
  light: Light;
  dimensions: DimensionScores;
  facts: ScoreFacts;
  stabilityRisk: boolean;
  riskTags: RiskTag[];
  advantage: string;
  diagnoses: Diagnosis[];
  questions: StarQuestion[];
  penalties: PenaltyItem[];
  weighted: number;
}

export const LIGHT_LABEL: Record<Light, string> = {
  green: "绿灯·强烈推荐",
  yellow: "黄灯·待复核",
  red: "红灯·建议淘汰",
};

export const DIMENSION_LABELS = [
  { key: "skill", label: "专业技能" },
  { key: "industry", label: "行业经验" },
  { key: "stability", label: "岗位稳定性" },
  { key: "salary", label: "薪资匹配度" },
  { key: "potential", label: "成长潜力" },
] as const;
