export const NODE_W = 248;
export const NODE_H = 168;
export const GAP_X = 16;
export const GAP_Y = 64;

export type LayoutResult = {
  pos: Map<string, { x: number; y: number }>;
  visible: Set<string>;
  bounds: { minX: number; minY: number; width: number; height: number };
};

/** 上级在上、下级在下，同一层从左到右排列。 */
export function layoutOrg(options: {
  roots: string[];
  childrenOf: (id: string) => string[];
  collapsed: ReadonlySet<string>;
}): LayoutResult {
  const { roots, childrenOf, collapsed } = options;
  const visible = new Set<string>();
  const visibleChildren = new Map<string, string[]>();

  const walk = (id: string, guard: Set<string>) => {
    if (guard.has(id)) return;
    guard.add(id);
    visible.add(id);
    if (collapsed.has(id)) {
      visibleChildren.set(id, []);
      return;
    }
    const kids = childrenOf(id).filter((kid) => kid !== id);
    visibleChildren.set(id, kids);
    for (const kid of kids) walk(kid, guard);
  };
  for (const root of roots) walk(root, new Set());

  const widthMemo = new Map<string, number>();
  const widthOf = (id: string, stack: Set<string>): number => {
    const cached = widthMemo.get(id);
    if (cached != null) return cached;
    if (stack.has(id)) return NODE_W;
    stack.add(id);
    const kids = visibleChildren.get(id) ?? [];
    let width = NODE_W;
    if (kids.length) {
      const sum = kids.reduce((total, kid) => total + widthOf(kid, stack), 0) + GAP_X * (kids.length - 1);
      width = Math.max(NODE_W, sum);
    }
    stack.delete(id);
    widthMemo.set(id, width);
    return width;
  };

  const pos = new Map<string, { x: number; y: number }>();
  const place = (id: string, left: number, depth: number) => {
    const kids = visibleChildren.get(id) ?? [];
    const width = widthOf(id, new Set());
    pos.set(id, { x: left + (width - NODE_W) / 2, y: depth * (NODE_H + GAP_Y) });
    if (!kids.length) return;
    const kidsWidth = kids.reduce((total, kid) => total + widthOf(kid, new Set()), 0) + GAP_X * (kids.length - 1);
    let cursor = left;
    if (width > kidsWidth) cursor = left + (width - kidsWidth) / 2;
    for (const kid of kids) {
      place(kid, cursor, depth + 1);
      cursor += widthOf(kid, new Set()) + GAP_X;
    }
  };

  let cursor = 0;
  for (const root of roots) {
    if (!visible.has(root)) continue;
    place(root, cursor, 0);
    cursor += widthOf(root, new Set()) + GAP_X * 3;
  }

  let minX = 0;
  let minY = 0;
  let maxX = NODE_W;
  let maxY = NODE_H;
  let first = true;
  for (const point of pos.values()) {
    if (first) {
      minX = point.x;
      minY = point.y;
      maxX = point.x + NODE_W;
      maxY = point.y + NODE_H;
      first = false;
    } else {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x + NODE_W);
      maxY = Math.max(maxY, point.y + NODE_H);
    }
  }
  return {
    pos,
    visible,
    bounds: {
      minX,
      minY,
      width: Math.max(NODE_W, maxX - minX),
      height: Math.max(NODE_H, maxY - minY),
    },
  };
}
