import type { Person } from "../types";

export type EditResult = {
  people: Person[];
  error?: string;
  id?: string;
};

function nextRow(people: Person[]): number {
  return people.reduce((max, person) => Math.max(max, person.rowNumber), 1) + 1;
}

export function uniqueName(people: Person[], base: string): string {
  const names = new Set(people.map((person) => person.name));
  if (!names.has(base)) return base;
  let index = 2;
  while (names.has(`${base}${index}`)) index += 1;
  return `${base}${index}`;
}

function blankPerson(people: Person[], name: string, managerName: string, dept: string, id: string): Person {
  return {
    id,
    name,
    title: "专员",
    dept,
    rank: "P3",
    salary: null,
    managerName,
    rowNumber: nextRow(people),
  };
}

export function addChild(people: Person[], parentId: string, id = `新增${people.length + 1}`): EditResult {
  const parent = people.find((person) => person.id === parentId);
  if (!parent) return { people, error: "没有找到要挂靠的上级。" };
  const name = uniqueName(people, "新同事");
  const person = blankPerson(people, name, parent.name, parent.dept, id);
  return { people: [...people, person], id: person.id };
}

export function addSibling(people: Person[], nodeId: string, id = `新增${people.length + 1}`): EditResult {
  const node = people.find((person) => person.id === nodeId);
  if (!node) return { people, error: "没有找到参照的同事。" };
  const name = uniqueName(people, "新同事");
  const person = blankPerson(people, name, node.managerName, node.dept, id);
  const index = people.findIndex((item) => item.id === nodeId);
  const next = people.slice();
  next.splice(index + 1, 0, person);
  return { people: next, id: person.id };
}

export function addRoot(people: Person[], id = `新增${people.length + 1}`): EditResult {
  const name = uniqueName(people, "新同事");
  const person = blankPerson(people, name, "", "未分部门", id);
  return { people: [...people, person], id: person.id };
}

function directReports(people: Person[], name: string): Person[] {
  return people.filter((person) => person.managerName.trim() === name);
}

export function subtreePeople(people: Person[], id: string): Person[] {
  const root = people.find((person) => person.id === id);
  if (!root) return [];
  const collected: Person[] = [];
  const walk = (name: string) => {
    for (const child of directReports(people, name)) {
      collected.push(child);
      walk(child.name);
    }
  };
  walk(root.name);
  return collected;
}

export function deletePerson(people: Person[], id: string, mode: "cascade" | "reparent"): EditResult {
  const target = people.find((person) => person.id === id);
  if (!target) return { people, error: "没有找到要删除的人。" };
  const descendants = subtreePeople(people, id);
  if (mode === "cascade") {
    const remove = new Set([id, ...descendants.map((person) => person.id)]);
    return { people: people.filter((person) => !remove.has(person.id)) };
  }
  const next = people
    .filter((person) => person.id !== id)
    .map((person) => (person.managerName.trim() === target.name ? { ...person, managerName: target.managerName } : person));
  return { people: next };
}

export function reparentError(people: Person[], id: string, managerName: string): string | null {
  const person = people.find((item) => item.id === id);
  if (!person) return "没有找到要调整的人。";
  const manager = managerName.trim();
  if (!manager) return null;
  if (manager === person.name) return "不能把自己设成自己的上级。";
  const matches = people.filter((item) => item.name === manager);
  if (matches.length === 0) return `花名册里没有「${manager}」，无法改挂。`;
  if (matches.length > 1) return `「${manager}」有重名，无法确定改挂给谁。`;
  const guard = new Set<string>();
  let cursor: string | null = manager;
  while (cursor) {
    if (cursor === person.name) {
      return `不能这样改挂：会形成循环汇报，「${person.name}」已经在「${manager}」的上级链上。`;
    }
    if (guard.has(cursor)) break;
    guard.add(cursor);
    const boss = people.find((item) => item.name === cursor);
    const next = boss?.managerName.trim() ?? "";
    cursor = next || null;
  }
  return null;
}

export type PersonPatch = {
  name?: string;
  title?: string;
  dept?: string;
  rank?: string;
  salary?: number | null;
  managerName?: string;
};

export function updatePerson(people: Person[], id: string, patch: PersonPatch): EditResult {
  const person = people.find((item) => item.id === id);
  if (!person) return { people, error: "没有找到要修改的人。" };
  let nextName = person.name;
  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (!name) return { people, error: "姓名不能为空。" };
    if (people.some((item) => item.id !== id && item.name === name)) return { people, error: `已经有人叫「${name}」。` };
    nextName = name;
  }
  if (patch.managerName !== undefined) {
    const error = reparentError(
      people.map((item) => (item.id === id ? { ...item, name: nextName } : item)),
      id,
      patch.managerName,
    );
    if (error) return { people, error };
  }
  const next = people.map((item) => {
    if (item.managerName.trim() === person.name && item.id !== id && nextName !== person.name) {
      return { ...item, managerName: nextName };
    }
    if (item.id !== id) return item;
    return {
      ...item,
      name: nextName,
      title: patch.title !== undefined ? patch.title.trim() : item.title,
      dept: patch.dept !== undefined ? patch.dept.trim() : item.dept,
      rank: patch.rank !== undefined ? patch.rank.trim() : item.rank,
      salary: patch.salary !== undefined ? patch.salary : item.salary,
      managerName: patch.managerName !== undefined ? patch.managerName.trim() : item.managerName,
    };
  });
  return { people: next };
}

export function reparentPerson(people: Person[], id: string, managerName: string): EditResult {
  return updatePerson(people, id, { managerName });
}

export function moveSibling(people: Person[], id: string, direction: -1 | 1): Person[] {
  const person = people.find((item) => item.id === id);
  if (!person) return people;
  const manager = person.managerName.trim();
  const indexes = people.map((item, index) => ({ item, index })).filter(({ item }) => item.managerName.trim() === manager);
  const position = indexes.findIndex(({ item }) => item.id === id);
  const target = position + direction;
  if (position < 0 || target < 0 || target >= indexes.length) return people;
  const next = people.slice();
  const from = indexes[position]?.index;
  const to = indexes[target]?.index;
  if (from == null || to == null) return people;
  const moved = next[from];
  const swapped = next[to];
  if (!moved || !swapped) return people;
  next[from] = swapped;
  next[to] = moved;
  return next;
}
