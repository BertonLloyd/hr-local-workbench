import type { Diagnosis } from "../types";
import { isLesion } from "../types";
import { layoutOrg, NODE_H, NODE_W } from "./layout";
import { anomalySentence, headcountSentence, potentialSentence, spanSentence } from "./sentences";
import type { Rules } from "./rules";
import { downloadBlob } from "./download";

const FONT = '"WenQuanYi Micro Hei", "Microsoft YaHei", "PingFang SC", sans-serif';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function downloadOrgPng(options: {
  diagnosis: Diagnosis;
  rules: Rules;
  collapsed: ReadonlySet<string>;
  highlight: boolean;
}) {
  const { diagnosis, rules, collapsed, highlight } = options;
  const layout = layoutOrg({
    roots: diagnosis.renderRoots,
    childrenOf: (id) => diagnosis.byId.get(id)?.childIds ?? [],
    collapsed,
  });
  const pad = 36;
  const headerH = 92;
  const cssW = Math.max(960, layout.bounds.width + pad * 2);
  const cssH = layout.bounds.height + pad * 2 + headerH;
  let scale = 2;
  const maxSide = 16000;
  const maxArea = 28_000_000;
  while (scale > 1 && (cssW * scale > maxSide || cssH * scale > maxSide || cssW * cssH * scale * scale > maxArea)) {
    scale -= 0.5;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(cssW * scale);
  canvas.height = Math.ceil(cssH * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#F8F6F1";
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.fillStyle = "#1E3A5F";
  ctx.font = `600 22px ${FONT}`;
  ctx.textBaseline = "top";
  ctx.fillText("AI 组织架构与管理幅度体检仪", pad, 18);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = "#1E3A5F";
  const line = [
    headcountSentence(diagnosis.total, diagnosis.maxDepth, rules.maxDepth),
    spanSentence(diagnosis.avgSpan, diagnosis.officerRatio, rules.officerRatioLimit),
    anomalySentence(diagnosis.narrow.length, diagnosis.wide.length),
  ].join("    ");
  ctx.fillText(line, pad, 50);
  ctx.fillText(potentialSentence(diagnosis.microCount, rules.minSpan, diagnosis.flattenedDepth, diagnosis.maxDepth), pad, 72);

  const ox = pad - layout.bounds.minX;
  const oy = pad + headerH - layout.bounds.minY;
  const byId = diagnosis.byId;

  ctx.lineWidth = 1.4;
  for (const [id, point] of layout.pos) {
    const node = byId.get(id);
    if (!node) continue;
    for (const childId of node.childIds) {
      const childPoint = layout.pos.get(childId);
      const child = byId.get(childId);
      if (!childPoint || !child) continue;
      const childLesion = isLesion(child);
      ctx.strokeStyle = highlight ? (childLesion ? "#D94343" : "rgba(30, 58, 95, 0.28)") : child.onDeepPath ? "#D94343" : "#1E3A5F";
      ctx.globalAlpha = highlight && !childLesion ? 0.45 : 0.8;
      const x1 = ox + point.x + NODE_W / 2;
      const y1 = oy + point.y + NODE_H;
      const x2 = ox + childPoint.x + NODE_W / 2;
      const y2 = oy + childPoint.y;
      const mid = (y1 + y2) / 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1, mid);
      ctx.lineTo(x2, mid);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  for (const [id, point] of layout.pos) {
    const node = byId.get(id);
    if (!node) continue;
    const lesion = isLesion(node);
    const dim = highlight && !lesion;
    const x = ox + point.x;
    const y = oy + point.y;
    roundRect(ctx, x, y, NODE_W, NODE_H, 10);
    ctx.fillStyle = dim ? "#F8F6F1" : highlight && lesion ? "rgba(217, 67, 67, 0.18)" : "#F8F6F1";
    ctx.fill();
    ctx.lineWidth = lesion ? 2.5 : 1.5;
    ctx.strokeStyle = dim ? "rgba(30, 58, 95, 0.28)" : lesion || node.onDeepPath || node.spanKind === "narrow" || node.spanKind === "wide" ? "#D94343" : node.direct > 0 ? "#1F8A5B" : "rgba(30, 58, 95, 0.35)";
    ctx.stroke();
    ctx.fillStyle = dim ? "rgba(30, 58, 95, 0.45)" : "#1E3A5F";
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(node.person.name, x + 12, y + 12);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = dim ? "rgba(30, 58, 95, 0.45)" : "#1E3A5F";
    const meta = [node.person.title, node.person.dept].filter(Boolean).join(" · ");
    ctx.fillText(meta.slice(0, 18), x + 12, y + 36);
    ctx.fillText(node.person.rank || "未填职级", x + 12, y + 56);
    if (node.warning) {
      ctx.fillStyle = dim ? "rgba(30, 58, 95, 0.45)" : "#D94343";
      ctx.font = `12px ${FONT}`;
      ctx.fillText(node.warning, x + 12, y + 80);
    } else if (node.onDeepPath) {
      ctx.fillStyle = dim ? "rgba(30, 58, 95, 0.45)" : "#D94343";
      ctx.fillText("位于超层路径", x + 12, y + 80);
    }
    if (collapsed.has(id) && node.descendantCount > 0) {
      ctx.fillStyle = "#D9822B";
      ctx.fillText(`已收起 ${node.descendantCount} 人`, x + 12, y + 100);
    }
    if (node.direct > 0) {
      const badge = dim ? "rgba(30, 58, 95, 0.35)" : highlight && lesion ? "#D94343" : node.spanKind === "narrow" || node.spanKind === "wide" ? "#D94343" : "#1F8A5B";
      ctx.beginPath();
      ctx.fillStyle = badge;
      ctx.arc(x + NODE_W - 22, y + 22, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F8F6F1";
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(String(node.direct), x + NODE_W - 22, y + 16);
      ctx.textAlign = "left";
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("架构图没有生成");
  downloadBlob(blob, "组织架构图.png");
}
