export type Person = {
  id: string;
  name: string;
  title: string;
  dept: string;
  rank: string;
  salary: number | null;
  managerName: string;
  rowNumber: number;
};

export type Notice = {
  level: "error" | "warn";
  message: string;
};

export type SpanKind = "none" | "narrow" | "healthy" | "wide";

export type Detached = "orphan" | "cycle" | "ambiguous" | null;

export type OrgNode = {
  person: Person;
  depth: number;
  parentId: string | null;
  childIds: string[];
  direct: number;
  descendantCount: number;
  spanKind: SpanKind;
  managerByRank: boolean;
  onDeepPath: boolean;
  detached: Detached;
  warning: string;
};

export type DeptStat = {
  dept: string;
  headcount: number;
  managerCount: number;
  officerRatio: number;
  narrow: number;
  wide: number;
  avgSpan: number | null;
  salaryRatio: number | null;
};

export type Diagnosis = {
  people: Person[];
  nodes: OrgNode[];
  byId: Map<string, OrgNode>;
  renderRoots: string[];
  notices: Notice[];
  total: number;
  maxDepth: number;
  managerByRankCount: number;
  managersWithReports: number;
  officerRatio: number;
  avgSpan: number | null;
  narrow: OrgNode[];
  wide: OrgNode[];
  microCount: number;
  flattenedDepth: number;
  salaryRatio: number | null;
  depts: DeptStat[];
  deepPaths: string[][];
};

export function isLesion(node: OrgNode): boolean {
  return node.spanKind === "narrow" || node.spanKind === "wide" || node.onDeepPath;
}
