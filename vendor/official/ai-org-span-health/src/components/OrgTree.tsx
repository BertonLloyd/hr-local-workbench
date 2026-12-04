import { Background, Controls, MiniMap, ReactFlow, ReactFlowProvider, Position, useReactFlow, type Edge, type Node } from "@xyflow/react";
import { useEffect, useMemo, useState } from "react";
import "@xyflow/react/dist/style.css";
import { BTN_FOCUS, BTN_HIGHLIGHT } from "../content/copy";
import { addChild, addRoot, addSibling, deletePerson, moveSibling, reparentPerson, subtreePeople, updatePerson } from "../lib/editOrg";
import { NODE_H, NODE_W, layoutOrg } from "../lib/layout";
import { NARROW_BAND_PHRASE } from "../lib/sentences";
import { isLesion, type Diagnosis, type Person } from "../types";
import { DeletePersonDialog, EditPersonDialog, OrgMenu } from "./OrgActions";
import { PersonNode, type PersonFlowNode, type PersonNodeData } from "./PersonNode";

const nodeTypes = { person: PersonNode };

function chipsFor(node: Diagnosis["nodes"][number]): string[] {
  const chips: string[] = [];
  if (node.spanKind === "narrow") chips.push("过窄");
  if (node.spanKind === "wide") chips.push("过宽");
  if (node.onDeepPath) chips.push("超层");
  if (node.detached === "orphan") chips.push("孤立");
  if (node.detached === "cycle") chips.push("循环");
  if (node.detached === "ambiguous") chips.push("重名");
  return chips;
}

function centerNode(getNodes: () => Node[], setCenter: (x: number, y: number, options?: { zoom?: number; duration?: number }) => Promise<boolean>, id: string, zoom: number) {
  const node = getNodes().find((item) => item.id === id);
  if (!node) return;
  void setCenter(node.position.x + NODE_W / 2, node.position.y + NODE_H / 2, { zoom, duration: 380 });
}

function placeRootAtTop(getNodes: () => Node[], setViewport: (viewport: { x: number; y: number; zoom: number }, options?: { duration?: number }) => Promise<boolean>, id: string, zoom: number) {
  const node = getNodes().find((item) => item.id === id);
  const pane = document.querySelector(".org-canvas");
  const width = pane instanceof HTMLElement ? pane.clientWidth : 900;
  if (!node) return;
  void setViewport({ x: width / 2 - (node.position.x + NODE_W / 2) * zoom, y: 24 - node.position.y * zoom, zoom }, { duration: 320 });
}

function OrgCanvas({
  diagnosis,
  collapsed,
  highlight,
  selectedId,
  focusTick,
  focusId,
  fitTick,
  onNodeClick,
  onChangePeople,
}: {
  diagnosis: Diagnosis;
  collapsed: ReadonlySet<string>;
  highlight: boolean;
  selectedId: string | null;
  focusTick: number;
  focusId: string | null;
  fitTick: number;
  onNodeClick: (id: string) => void;
  onChangePeople: (people: Person[], message?: string) => void;
}) {
  const flow = useReactFlow();
  const { getNodes, setCenter, setViewport, getIntersectingNodes } = flow;
  const [snap, setSnap] = useState(0);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const layout = useMemo(
    () =>
      layoutOrg({
        roots: diagnosis.renderRoots,
        childrenOf: (id) => diagnosis.byId.get(id)?.childIds ?? [],
        collapsed,
      }),
    [diagnosis, collapsed],
  );

  const nodes = useMemo<PersonFlowNode[]>(() => {
    const list: PersonFlowNode[] = [];
    for (const [id, point] of layout.pos) {
      const node = diagnosis.byId.get(id);
      if (!node) continue;
      const lesion = isLesion(node);
      const data: PersonNodeData = {
        name: node.person.name,
        title: node.person.title,
        dept: node.person.dept,
        rank: node.person.rank,
        direct: node.direct,
        warning: node.warning,
        chips: chipsFor(node),
        lesion,
        dim: highlight,
        selected: selectedId === id,
        collapsed: collapsed.has(id),
        descendantCount: node.descendantCount,
        border: lesion ? "#D94343" : node.direct > 0 ? "#1F8A5B" : "rgba(30, 58, 95, 0.35)",
        badge: node.direct > 0 ? (highlight && lesion ? "#D94343" : node.spanKind === "narrow" || node.spanKind === "wide" ? "#D94343" : "#1F8A5B") : null,
        onMenu: (x: number, y: number) => setMenu({ id, x, y }),
      };
      list.push({
        id,
        type: "person",
        position: point,
        data,
        draggable: true,
        dragHandle: ".org-drag",
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
        style: { width: NODE_W, height: NODE_H },
      });
    }
    return list;
  }, [layout, diagnosis, highlight, selectedId, collapsed, snap]);

  const edges = useMemo<Edge[]>(() => {
    const list: Edge[] = [];
    for (const node of diagnosis.nodes) {
      if (collapsed.has(node.person.id) || !layout.visible.has(node.person.id)) continue;
      for (const childId of node.childIds) {
        if (!layout.visible.has(childId)) continue;
        const child = diagnosis.byId.get(childId);
        const hot = child ? isLesion(child) : false;
        list.push({
          id: `${node.person.id}->${childId}`,
          source: node.person.id,
          target: childId,
          type: "smoothstep",
          style: {
            stroke: highlight ? (hot ? "#D94343" : "rgba(30, 58, 95, 0.28)") : child?.onDeepPath ? "#D94343" : "#1E3A5F",
            strokeWidth: hot || child?.onDeepPath ? 2 : 1.2,
            opacity: highlight && !hot ? 0.45 : 0.85,
          },
        });
      }
    }
    return list;
  }, [diagnosis, collapsed, highlight, layout]);

  const rosterKey = diagnosis.people.map((person) => person.id).join("|");
  const rootId = diagnosis.renderRoots[0] ?? null;
  useEffect(() => {
    if (!rootId) return;
    let timer = 0;
    let tries = 0;
    const attempt = () => {
      const ready = getNodes().some((node) => node.id === rootId);
      if (!ready && tries < 15) {
        tries += 1;
        timer = window.setTimeout(attempt, 80);
        return;
      }
      placeRootAtTop(getNodes, setViewport, rootId, 0.85);
    };
    timer = window.setTimeout(attempt, 40);
    return () => window.clearTimeout(timer);
  }, [rosterKey, rootId, getNodes, setViewport]);

  useEffect(() => {
    if (!highlight) return;
    const target = diagnosis.wide[0]?.person.id ?? diagnosis.narrow[0]?.person.id ?? diagnosis.renderRoots[0];
    if (!target) return;
    const timer = window.setTimeout(() => centerNode(getNodes, setCenter, target, 1), 40);
    return () => window.clearTimeout(timer);
  }, [highlight, diagnosis, getNodes, setCenter]);

  useEffect(() => {
    if (!focusTick || !focusId) return;
    const timer = window.setTimeout(() => centerNode(getNodes, setCenter, focusId, 1), 50);
    return () => window.clearTimeout(timer);
  }, [focusTick, focusId, getNodes, setCenter]);

  useEffect(() => {
    if (!fitTick || !rootId) return;
    const timer = window.setTimeout(() => placeRootAtTop(getNodes, setViewport, rootId, 0.85), 20);
    return () => window.clearTimeout(timer);
  }, [fitTick, rootId, getNodes, setViewport]);

  return (
    <>
    <ReactFlow
      nodes={nodes as Node[]}
      edges={edges}
      nodeTypes={nodeTypes}
      minZoom={0.75}
      maxZoom={1.6}
      nodesDraggable
      nodesConnectable={false}
      elementsSelectable
      deleteKeyCode={null}
      proOptions={{ hideAttribution: true }}
      className="org-canvas"
      onNodeClick={(event, node) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest(".org-action, .org-drag")) return;
        onNodeClick(node.id);
      }}
      onNodeDoubleClick={(_, node) => setEditId(node.id)}
      onNodeContextMenu={(event, node) => {
        event.preventDefault();
        setMenu({ id: node.id, x: event.clientX, y: event.clientY });
      }}
      onNodeDragStop={(_, node) => {
        const hits = getIntersectingNodes(node).filter((item) => item.id !== node.id);
        const target = hits[0];
        if (target) {
          const manager = diagnosis.byId.get(target.id)?.person.name ?? "";
          const result = reparentPerson(diagnosis.people, node.id, manager);
          if (result.error) onChangePeople(diagnosis.people, result.error);
          else onChangePeople(result.people, "已改挂汇报线，诊断已按新架构重算。");
        }
        setSnap((value) => value + 1);
      }}
      defaultViewport={{ x: 40, y: 24, zoom: 0.85 }}
    >
      <Background color="rgba(30, 58, 95, 0.16)" gap={18} />
      <Controls showInteractive={false} fitViewOptions={{ minZoom: 0.75, padding: 0.12 }} />
      <MiniMap
        pannable
        zoomable
        maskColor="rgba(248,246,241,0.72)"
        nodeColor={(node) => {
          const data = node.data as PersonNodeData;
          if (data.dim && !data.lesion) return "rgba(30, 58, 95, 0.28)";
          if (data.lesion) return "#D94343";
          if (data.badge === "#1F8A5B") return "#1F8A5B";
          return "#1E3A5F";
        }}
      />
    </ReactFlow>
    {menu ? (
      <OrgMenu
        x={menu.x}
        y={menu.y}
        canMoveLeft={siblingIndex(diagnosis, menu.id) > 0}
        canMoveRight={siblingIndex(diagnosis, menu.id) >= 0 && siblingIndex(diagnosis, menu.id) < siblingCount(diagnosis, menu.id) - 1}
        onClose={() => setMenu(null)}
        onAddChild={() => {
          const result = addChild(diagnosis.people, menu.id);
          setMenu(null);
          if (result.error || !result.id) onChangePeople(diagnosis.people, result.error);
          else onChangePeople(result.people, "已新增下级，诊断已按新架构重算。");
        }}
        onAddSibling={() => {
          const result = addSibling(diagnosis.people, menu.id);
          setMenu(null);
          if (result.error) onChangePeople(diagnosis.people, result.error);
          else onChangePeople(result.people, "已新增同级，诊断已按新架构重算。");
        }}
        onEdit={() => {
          setEditId(menu.id);
          setMenu(null);
        }}
        onMoveLeft={() => {
          onChangePeople(moveSibling(diagnosis.people, menu.id, -1), "已调整同级顺序。");
          setMenu(null);
        }}
        onMoveRight={() => {
          onChangePeople(moveSibling(diagnosis.people, menu.id, 1), "已调整同级顺序。");
          setMenu(null);
        }}
        onDelete={() => {
          setDeleteId(menu.id);
          setMenu(null);
        }}
      />
    ) : null}
    {editId && diagnosis.byId.get(editId) ? (
      <EditPersonDialog
        person={diagnosis.byId.get(editId)!.person}
        managers={diagnosis.people.filter((person) => person.id !== editId && !subtreePeople(diagnosis.people, editId).some((item) => item.id === person.id)).map((person) => ({ id: person.id, name: person.name }))}
        onClose={() => setEditId(null)}
        onSave={(patch) => {
          const result = updatePerson(diagnosis.people, editId, patch);
          if (result.error) onChangePeople(diagnosis.people, result.error);
          else {
            onChangePeople(result.people, "已保存，诊断已按新资料重算。");
            setEditId(null);
          }
        }}
      />
    ) : null}
    {deleteId && diagnosis.byId.get(deleteId) ? (
      <DeletePersonDialog
        name={diagnosis.byId.get(deleteId)!.person.name}
        direct={diagnosis.byId.get(deleteId)!.direct}
        parentName={diagnosis.byId.get(diagnosis.byId.get(deleteId)!.parentId ?? "")?.person.name ?? ""}
        onClose={() => setDeleteId(null)}
        onCascade={() => {
          const result = deletePerson(diagnosis.people, deleteId, "cascade");
          onChangePeople(result.people, "已删除，诊断已按新架构重算。");
          setDeleteId(null);
        }}
        onReparent={() => {
          const result = deletePerson(diagnosis.people, deleteId, "reparent");
          onChangePeople(result.people, "下属已改挂到上级，诊断已按新架构重算。");
          setDeleteId(null);
        }}
      />
    ) : null}
  </>
  );
}

function siblingIds(diagnosis: Diagnosis, id: string): string[] {
  const node = diagnosis.byId.get(id);
  if (!node) return [];
  const parentId = node.parentId;
  if (!parentId) return diagnosis.renderRoots;
  return diagnosis.byId.get(parentId)?.childIds ?? [];
}

function siblingIndex(diagnosis: Diagnosis, id: string): number {
  return siblingIds(diagnosis, id).indexOf(id);
}

function siblingCount(diagnosis: Diagnosis, id: string): number {
  return siblingIds(diagnosis, id).length;
}

export function OrgTree({
  diagnosis,
  collapsed,
  highlight,
  selectedId,
  focusTick,
  focusId,
  onToggleHighlight,
  onFocus,
  onExpandAll,
  onCollapseAll,
  onNodeClick,
  onChangePeople,
}: {
  diagnosis: Diagnosis;
  collapsed: ReadonlySet<string>;
  highlight: boolean;
  selectedId: string | null;
  focusTick: number;
  focusId: string | null;
  onToggleHighlight: () => void;
  onFocus: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onNodeClick: (id: string) => void;
  onChangePeople: (people: Person[], message?: string) => void;
}) {
  const [fitTick, setFitTick] = useState(0);
  const selected = selectedId ? diagnosis.byId.get(selectedId) : undefined;
  const childNames = selected?.childIds.map((id) => diagnosis.byId.get(id)?.person.name).filter(Boolean) ?? [];
  return (
    <section className="overflow-hidden rounded-xl border border-ink/20 bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink/15 px-3 py-3">
        <button
          type="button"
          data-testid="highlight-toggle"
          aria-pressed={highlight}
          className={`rounded-md px-3 py-2 text-sm font-medium ${highlight ? "bg-seal text-white" : "border border-seal/40 bg-white text-seal"}`}
          onClick={onToggleHighlight}
        >
          {BTN_HIGHLIGHT}
        </button>
        <button type="button" className="rounded-md border border-ink/20 bg-white px-3 py-2 text-sm" onClick={onFocus}>
          {BTN_FOCUS}
        </button>
        <button type="button" className="rounded-md border border-ink/20 bg-white px-3 py-2 text-sm" onClick={onExpandAll}>
          全部展开
        </button>
        <button type="button" className="rounded-md border border-ink/20 bg-white px-3 py-2 text-sm" onClick={onCollapseAll}>
          全部收起
        </button>
        <button type="button" className="rounded-md border border-ink/20 bg-white px-3 py-2 text-sm" onClick={() => setFitTick((value) => value + 1)}>
          看全图
        </button>
        <p className="ml-auto text-xs text-ink/60">上级在上，下级在下，同一层从左到右。看全图回到上方的根，再拖动查看。点卡片展开或收起，点「改」或右键可直接调整组织，按住「改挂」拖到另一人身上可改汇报线。</p>
      </div>
      <div className="flex flex-wrap gap-3 px-3 py-2 text-xs text-ink/75">
        <span className="inline-flex items-center gap-1"><i className="inline-block h-3 w-3 rounded-sm border-2 border-jade" /> 幅度健康</span>
        <span className="inline-flex items-center gap-1"><i className="inline-block h-3 w-3 rounded-sm border-2 border-seal" /> 过窄、过宽或超层路径</span>
        <span>{NARROW_BAND_PHRASE}</span>
        {highlight ? <span className="font-medium text-seal">正在只看病灶：健康节点已变灰</span> : null}
      </div>
      {selected ? (
        <div className="mx-3 mb-2 rounded-lg border border-ink/15 bg-paper px-3 py-2 text-sm leading-6">
          <p>
            <strong>{selected.person.name}</strong> · {selected.person.title || "未填岗位"} · {selected.person.dept || "未填部门"} · {selected.person.rank || "未填职级"} · 第 {selected.depth} 层 · 直属 {selected.direct} 人
          </p>
          {selected.warning ? <p className="text-seal">{selected.warning}</p> : null}
          {selected.onDeepPath ? <p className="text-seal">位于超过健康层级的汇报路径上。</p> : null}
          {childNames.length ? <p>直属：{childNames.join("、")}</p> : <p>没有直接下属。</p>}
        </div>
      ) : null}
      <div className="h-[68vh] min-h-[640px]">
        {diagnosis.total === 0 ? (
          <div className="grid h-full place-items-center px-6 text-center text-sm text-ink/70">
            <div>
              <p>还没有可诊断的花名册。请点「导入本公司花名册」，或点「加载85人演示花名册」。</p>
              <button type="button" className="mt-3 rounded-md bg-jade px-3 py-2 text-paper" onClick={() => { const result = addRoot([]); onChangePeople(result.people, "已新增最高负责人。"); }}>新增一名最高负责人</button>
            </div>
          </div>
        ) : (
          <ReactFlowProvider>
            <OrgCanvas
              diagnosis={diagnosis}
              collapsed={collapsed}
              highlight={highlight}
              selectedId={selectedId}
              focusTick={focusTick}
              focusId={focusId}
              fitTick={fitTick}
              onNodeClick={onNodeClick}
              onChangePeople={onChangePeople}
            />
          </ReactFlowProvider>
        )}
      </div>
    </section>
  );
}
