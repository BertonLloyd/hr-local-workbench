import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

export type PersonNodeData = {
  name: string;
  title: string;
  dept: string;
  rank: string;
  direct: number;
  warning: string;
  chips: string[];
  lesion: boolean;
  dim: boolean;
  selected: boolean;
  collapsed: boolean;
  descendantCount: number;
  border: string;
  badge: string | null;
  onMenu: (x: number, y: number) => void;
};

export type PersonFlowNode = Node<PersonNodeData, "person">;

export function PersonNode({ data }: NodeProps<PersonFlowNode>) {
  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-[10px] border-2 px-3 py-2 ${data.dim && data.lesion ? "lesion-pulse" : ""}`}
      style={{
        background: data.dim && !data.lesion ? "#F8F6F1" : data.dim && data.lesion ? "rgba(217, 67, 67, 0.18)" : "#F8F6F1",
        borderColor: data.dim && !data.lesion ? "rgba(30, 58, 95, 0.28)" : data.border,
        color: data.dim && !data.lesion ? "rgba(30, 58, 95, 0.45)" : "#1E3A5F",
        outline: data.selected ? "3px solid #1E3A5F" : "none",
        outlineOffset: 2,
      }}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, border: "none", background: "transparent" }} />
      <div className="pr-8">
        <div className="truncate text-[15px] font-semibold leading-5">{data.name}</div>
        <div className="mt-1 truncate text-xs opacity-80">{[data.title, data.dept].filter(Boolean).join(" · ") || "未填岗位"}</div>
        <div className="mt-0.5 text-xs">{data.rank || "未填职级"}</div>
        {data.warning ? <div className="mt-1 text-[11px] leading-4 text-seal">{data.warning}</div> : null}
        {data.chips.length ? (
          <div className="mt-1 flex flex-wrap gap-1">
            {data.chips.map((chip) => (
              <span key={chip} className="rounded bg-seal/10 px-1.5 py-0.5 text-[11px] text-seal">
                {chip}
              </span>
            ))}
          </div>
        ) : null}
        {data.collapsed && data.descendantCount > 0 ? <div className="text-[11px] text-amber">已收起 {data.descendantCount} 人</div> : null}
      </div>
      {data.badge ? (
        <span
          className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-xs font-semibold text-paper"
          style={{ background: data.dim && !data.lesion ? "rgba(30, 58, 95, 0.35)" : data.badge }}
        >
          {data.direct}
        </span>
      ) : null}
      <button
        type="button"
        className="org-action absolute bottom-1.5 left-2 rounded bg-ink px-1.5 py-0.5 text-[11px] text-paper"
        onClick={(event) => {
          event.stopPropagation();
          data.onMenu(event.clientX, event.clientY);
        }}
      >
        改
      </button>
      <button type="button" className="org-drag absolute bottom-1.5 right-2 cursor-grab rounded border border-ink/25 bg-paper px-1.5 py-0.5 text-[11px] text-ink">
        改挂
      </button>
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, border: "none", background: "transparent" }} />
    </div>
  );
}
