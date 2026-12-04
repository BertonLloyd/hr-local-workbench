import type { JobProfile } from "../engine/types";

export const DEMO_JOBS: JobProfile[] = [
  {
    id: "job-comp",
    name: "高级薪酬绩效专员",
    educationMin: "本科",
    minYears: 5,
    salaryMin: 15000,
    salaryMax: 22000,
    mustKeywords: ["薪酬体系", "绩效考核", "激励方案", "人力成本", "薪酬调研"],
    bonusKeywords: ["宽带薪酬", "股权激励", "OKR", "全面薪酬"],
    vetoKeywords: ["传销", "学历造假"],
    relatedHints: ["薪酬", "绩效", "人力资源", "激励", "HRBP", "组织发展"],
  },
  {
    id: "job-sales",
    name: "华东区大客户销售主管",
    educationMin: "大专",
    minYears: 4,
    salaryMin: 16000,
    salaryMax: 30000,
    mustKeywords: ["大客户", "销售管理", "商务谈判", "回款", "客户关系"],
    bonusKeywords: ["招投标", "渠道管理", "KA", "华东区"],
    vetoKeywords: ["传销", "学历造假"],
    relatedHints: ["销售", "客户", "商务", "市场拓展", "KA"],
  },
];

export const DEFAULT_JOB_ID = "job-comp";
