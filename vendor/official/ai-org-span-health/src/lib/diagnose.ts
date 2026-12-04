import { isManagerRank } from "./ranks";
import type { Rules } from "./rules";
import { spanWarning } from "./sentences";
import type { DeptStat, Detached, Diagnosis, Notice, OrgNode, Person, SpanKind } from "../types";

const ROOT_TOKENS = new Set(["", "无", "没有", "空", "-", "—", "——", "／", "/", "（空）", "(空)"]);

export function isRootToken(value: string): boolean {
  return ROOT_TOKENS.has(value.trim());
}

function cycleKey(ids: string[]): string {
  const body = ids.slice(0, -1);
  if (body.length === 0) return ids.join(">");
  let minIndex = 0;
  for (let i = 1; i < body.length; i += 1) {
    if (body[i] < body[minIndex]) minIndex = i;
  }
  return body.slice(minIndex).concat(body.slice(0, minIndex)).join(">");
}

function traceCycle(start: string, parentOf: Map<string, string | null>): string[] | null {
  const stack: string[] = [];
  const seen = new Set<string>();
  let cursor: string | null = start;
  while (cursor) {
    if (seen.has(cursor)) {
      const index = stack.indexOf(cursor);
      return stack.slice(index).concat(cursor);
    }
    seen.add(cursor);
    stack.push(cursor);
    cursor = parentOf.get(cursor) ?? null;
  }
  return null;
}

function collectCycles(parentOf: Map<string, string | null>): string[][] {
  const found: string[][] = [];
  const keys = new Set<string>();
  for (const id of parentOf.keys()) {
    const cycle = traceCycle(id, parentOf);
    if (!cycle) continue;
    const key = cycleKey(cycle);
    if (keys.has(key)) continue;
    keys.add(key);
    found.push(cycle);
  }
  return found;
}

function rebuildChildren(people: Person[], parentOf: Map<string, string | null>): Map<string, string[]> {
  const order = new Map(people.map((person, index) => [person.id, index]));
  const children = new Map<string, string[]>();
  for (const person of people) children.set(person.id, []);
  for (const person of people) {
    const parent = parentOf.get(person.id);
    if (!parent || !children.has(parent)) continue;
    children.get(parent)?.push(person.id);
  }
  for (const kids of children.values()) {
    kids.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  }
  return children;
}

function flattenedDepth(
  ids: string[],
  parentOf: Map<string, string | null>,
  directOf: Map<string, number>,
  minSpan: number,
): number {
  if (ids.length === 0) return 0;
  const micro = new Set<string>();
  for (const id of ids) {
    const direct = directOf.get(id) ?? 0;
    if (direct > 0 && direct < minSpan) micro.add(id);
  }
  const memo = new Map<string, number>();
  const effectiveParent = (id: string) => {
    let parent = parentOf.get(id) ?? null;
    const seen = new Set<string>([id]);
    while (parent && micro.has(parent)) {
      if (seen.has(parent)) return null;
      seen.add(parent);
      parent = parentOf.get(parent) ?? null;
    }
    return parent;
  };
  const depthOf = (id: string, guard: Set<string>): number => {
    const cached = memo.get(id);
    if (cached != null) return cached;
    if (guard.has(id)) return 1;
    const next = new Set(guard);
    next.add(id);
    const parent = effectiveParent(id);
    const depth = parent ? depthOf(parent, next) + 1 : 1;
    memo.set(id, depth);
    return depth;
  };
  let max = 1;
  for (const id of ids) max = Math.max(max, depthOf(id, new Set()));
  return max;
}

export function diagnose(people: Person[], rules: Rules): Diagnosis {
  const notices: Notice[] = [];
  const byName = new Map<string, Person[]>();
  for (const person of people) {
    const list = byName.get(person.name) ?? [];
    list.push(person);
    byName.set(person.name, list);
  }
  for (const [name, list] of byName) {
    if (list.length > 1) {
      notices.push({
        level: "error",
        message: `姓名「${name}」出现了 ${list.length} 次，系统无法确定谁才是汇报对象。`,
      });
    }
  }

  const personById = new Map(people.map((person) => [person.id, person]));
  const parentOf = new Map<string, string | null>();
  const detached = new Map<string, Detached>();
  for (const person of people) {
    const manager = person.managerName.trim();
    if (isRootToken(manager)) {
      parentOf.set(person.id, null);
      detached.set(person.id, null);
      continue;
    }
    if (manager === person.name || manager === person.id) {
      parentOf.set(person.id, null);
      detached.set(person.id, "cycle");
      notices.push({
        level: "error",
        message: `发现循环汇报：${person.name} → ${person.name}。已断开这条线以便画图，请先改花名册。`,
      });
      continue;
    }
    const idHit = personById.get(manager);
    const targets = idHit ? [idHit] : (byName.get(manager) ?? []);
    if (targets.length === 0) {
      parentOf.set(person.id, null);
      detached.set(person.id, "orphan");
      notices.push({
        level: "error",
        message: `「${person.name}」的汇报对象「${manager}」不在花名册中，已按孤立节点标出。`,
      });
      continue;
    }
    if (targets.length > 1) {
      parentOf.set(person.id, null);
      detached.set(person.id, "ambiguous");
      notices.push({
        level: "error",
        message: `「${person.name}」的汇报对象「${manager}」在花名册里重名，无法接线。`,
      });
      continue;
    }
    parentOf.set(person.id, targets[0].id);
    detached.set(person.id, null);
  }

  for (const cycle of collectCycles(parentOf)) {
    const names = cycle.map((id) => people.find((person) => person.id === id)?.name ?? id);
    const breaker = cycle[cycle.length - 2];
    if (breaker) {
      parentOf.set(breaker, null);
      detached.set(breaker, "cycle");
    }
    notices.push({
      level: "error",
      message: `发现循环汇报：${names.join(" → ")}。已断开其中一条线以便画图，请先改花名册。`,
    });
  }

  const childrenOf = rebuildChildren(people, parentOf);
  const depthMemo = new Map<string, number>();
  const depthOf = (id: string, guard: Set<string>): number => {
    const cached = depthMemo.get(id);
    if (cached != null) return cached;
    if (guard.has(id)) return 1;
    const next = new Set(guard);
    next.add(id);
    const parent = parentOf.get(id);
    const depth = parent ? depthOf(parent, next) + 1 : 1;
    depthMemo.set(id, depth);
    return depth;
  };
  for (const person of people) depthOf(person.id, new Set());

  const subordinateMemo = new Map<string, number>();
  const subordinatesOf = (id: string, guard: Set<string>): number => {
    const cached = subordinateMemo.get(id);
    if (cached != null) return cached;
    if (guard.has(id)) return 0;
    const next = new Set(guard);
    next.add(id);
    let count = 0;
    for (const child of childrenOf.get(id) ?? []) count += 1 + subordinatesOf(child, next);
    subordinateMemo.set(id, count);
    return count;
  };

  const subtreeMemo = new Map<string, number>();
  const subtreeMax = (id: string, guard: Set<string>): number => {
    const cached = subtreeMemo.get(id);
    if (cached != null) return cached;
    if (guard.has(id)) return depthMemo.get(id) ?? 1;
    const next = new Set(guard);
    next.add(id);
    let max = depthMemo.get(id) ?? 1;
    for (const child of childrenOf.get(id) ?? []) max = Math.max(max, subtreeMax(child, next));
    subtreeMemo.set(id, max);
    return max;
  };

  const directOf = new Map<string, number>();
  for (const person of people) directOf.set(person.id, (childrenOf.get(person.id) ?? []).length);

  const nodes: OrgNode[] = people.map((person) => {
    const direct = directOf.get(person.id) ?? 0;
    let spanKind: SpanKind = "none";
    if (direct > 0 && direct < rules.minSpan) spanKind = "narrow";
    else if (direct > rules.maxSpan) spanKind = "wide";
    else if (direct > 0) spanKind = "healthy";
    const depth = depthMemo.get(person.id) ?? 1;
    return {
      person,
      depth,
      parentId: parentOf.get(person.id) ?? null,
      childIds: childrenOf.get(person.id) ?? [],
      direct,
      descendantCount: subordinatesOf(person.id, new Set()),
      spanKind,
      managerByRank: isManagerRank(person.rank, rules.managerPrefixes),
      onDeepPath: subtreeMax(person.id, new Set()) > rules.maxDepth,
      detached: detached.get(person.id) ?? null,
      warning: spanWarning(spanKind, direct, rules.minSpan),
    };
  });

  const byId = new Map(nodes.map((node) => [node.person.id, node]));
  const maxDepth = nodes.reduce((max, node) => Math.max(max, node.depth), people.length ? 1 : 0);
  const narrow = nodes.filter((node) => node.spanKind === "narrow").sort((a, b) => a.direct - b.direct || a.person.name.localeCompare(b.person.name, "zh"));
  const wide = nodes.filter((node) => node.spanKind === "wide").sort((a, b) => b.direct - a.direct || a.person.name.localeCompare(b.person.name, "zh"));
  const managerByRankCount = nodes.filter((node) => node.managerByRank).length;
  const managersWithReports = nodes.filter((node) => node.direct > 0).length;
  const directSum = nodes.reduce((sum, node) => sum + node.direct, 0);
  const avgSpan = managersWithReports > 0 ? directSum / managersWithReports : null;
  const officerRatio = people.length > 0 ? managerByRankCount / people.length : 0;

  let salaryNumerator = 0;
  let salaryDenominator = 0;
  for (const node of nodes) {
    if (node.person.salary == null) continue;
    salaryDenominator += node.person.salary;
    if (node.managerByRank) salaryNumerator += node.person.salary;
  }
  const salaryRatio = salaryDenominator > 0 ? salaryNumerator / salaryDenominator : null;

  const deptMap = new Map<string, OrgNode[]>();
  for (const node of nodes) {
    const dept = node.person.dept.trim() || "未填部门";
    const list = deptMap.get(dept) ?? [];
    list.push(node);
    deptMap.set(dept, list);
  }
  const depts: DeptStat[] = [...deptMap.entries()].map(([dept, list]) => {
    const managers = list.filter((node) => node.managerByRank);
    const withReports = list.filter((node) => node.direct > 0);
    let deptSalaryNum = 0;
    let deptSalaryDen = 0;
    for (const node of list) {
      if (node.person.salary == null) continue;
      deptSalaryDen += node.person.salary;
      if (node.managerByRank) deptSalaryNum += node.person.salary;
    }
    return {
      dept,
      headcount: list.length,
      managerCount: managers.length,
      officerRatio: list.length ? managers.length / list.length : 0,
      narrow: list.filter((node) => node.spanKind === "narrow").length,
      wide: list.filter((node) => node.spanKind === "wide").length,
      avgSpan: withReports.length ? withReports.reduce((sum, node) => sum + node.direct, 0) / withReports.length : null,
      salaryRatio: deptSalaryDen > 0 ? deptSalaryNum / deptSalaryDen : null,
    };
  });
  depts.sort((a, b) => b.headcount - a.headcount || a.dept.localeCompare(b.dept, "zh"));

  const deepLeaves = nodes.filter((node) => node.depth > rules.maxDepth && node.childIds.every((id) => (byId.get(id)?.depth ?? 0) <= rules.maxDepth));
  const deepPaths = deepLeaves.map((leaf) => {
    const names: string[] = [];
    const guard = new Set<string>();
    let cursor: string | null = leaf.person.id;
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      names.push(byId.get(cursor)?.person.name ?? cursor);
      cursor = byId.get(cursor)?.parentId ?? null;
    }
    return names.reverse();
  });

  const renderRoots = people.filter((person) => (parentOf.get(person.id) ?? null) == null).map((person) => person.id);
  const naturalRoots = nodes.filter((node) => node.parentId == null && node.detached == null);
  if (naturalRoots.length > 1) {
    notices.push({
      level: "warn",
      message: `有 ${naturalRoots.length} 位没有填写汇报对象的最高负责人，已分成多棵树。`,
    });
  }

  return {
    people,
    nodes,
    byId,
    renderRoots,
    notices,
    total: people.length,
    maxDepth,
    managerByRankCount,
    managersWithReports,
    officerRatio,
    avgSpan,
    narrow,
    wide,
    microCount: narrow.length,
    flattenedDepth: flattenedDepth(
      people.map((person) => person.id),
      parentOf,
      directOf,
      rules.minSpan,
    ),
    salaryRatio,
    depts,
    deepPaths,
  };
}
