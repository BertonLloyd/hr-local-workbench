import { buildComparison, type LadderComparison } from "../domain/compare";
import type { Position } from "../domain/types";

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    const next = line + char;
    const measured = ctx.measureText(next).width || [...next].length * 16;
    if (line && measured > maxWidth) {
      lines.push(line);
      line = char;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function drawRadar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lower: number[],
  upper: number[],
) {
  const count = Math.max(lower.length, upper.length, 3);
  const angleAt = (index: number) => -Math.PI / 2 + (index * 2 * Math.PI) / count;
  ctx.strokeStyle = "rgba(30,58,95,0.25)";
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 5; ring += 1) {
    ctx.beginPath();
    for (let index = 0; index < count; index += 1) {
      const angle = angleAt(index);
      const r = (radius * ring) / 5;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  const polygon = (values: number[], color: string) => {
    ctx.beginPath();
    values.forEach((value, index) => {
      const angle = angleAt(index);
      const r = (radius * Math.max(0, Math.min(5, value))) / 5;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  polygon(lower, "#1E3A5F");
  polygon(upper, "#1F8A5B");
}

export function renderPoster(lower: Position, upper: Position, comparison: LadderComparison): HTMLCanvasElement {
  const width = 1080;
  const canvas = document.createElement("canvas");
  const probe = canvas.getContext("2d");
  if (!probe) return canvas;
  probe.font = "18px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
  const blocks = comparison.watersheds.map((item) => ({
    title: item.title,
    highlight: wrap(probe, item.highlight, 960),
    lower: wrap(probe, item.lower, 450),
    upper: wrap(probe, item.upper, 450),
  }));
  let height = 210 + 280;
  for (const block of blocks) {
    height += 36 + Math.max(block.lower.length, block.upper.length) * 24 + block.highlight.length * 24 + 28;
  }
  height += 80;
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#F8F6F1";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#1E3A5F";
  ctx.fillRect(0, 0, width, 132);
  ctx.fillStyle = "#F8F6F1";
  ctx.font = "600 32px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
  ctx.fillText("职级对比一页纸", 48, 58);
  ctx.font = "18px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
  ctx.fillText(`${lower.trackName} · ${lower.title} ${lower.levelCode} 对照 ${upper.title} ${upper.levelCode}`, 48, 96);
  ctx.fillStyle = "#1F8A5B";
  ctx.fillRect(0, 132, width, 8);

  drawRadar(
    ctx,
    820,
    300,
    110,
    comparison.dimensions.map((item) => item.lowerTarget),
    comparison.dimensions.map((item) => item.upperTarget),
  );
  ctx.fillStyle = "#1E3A5F";
  ctx.font = "14px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
  ctx.fillText("较低职级目标", 700, 450);
  ctx.fillStyle = "#1F8A5B";
  ctx.fillText("较高职级目标", 860, 450);

  let y = 168;
  ctx.fillStyle = "#1E3A5F";
  ctx.font = "600 20px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
  ctx.fillText(`达标加权目标 ${comparison.lowerTarget.toFixed(2)} → ${comparison.upperTarget.toFixed(2)}，抬升 ${comparison.lift.toFixed(2)} 分`, 48, y);
  y = 200;
  for (const block of blocks) {
    ctx.fillStyle = "#1F8A5B";
    ctx.fillRect(48, y, 8, 22);
    ctx.fillStyle = "#1E3A5F";
    ctx.font = "600 20px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
    ctx.fillText(block.title, 64, y + 18);
    y += 36;
    const rows = Math.max(block.lower.length, block.upper.length);
    ctx.font = "16px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
    for (let index = 0; index < rows; index += 1) {
      ctx.fillStyle = "#1E3A5F";
      if (block.lower[index]) ctx.fillText(block.lower[index], 48, y);
      if (block.upper[index]) ctx.fillText(block.upper[index], 540, y);
      y += 24;
    }
    ctx.fillStyle = "rgba(217,130,43,0.16)";
    ctx.fillRect(48, y - 4, 984, block.highlight.length * 24 + 8);
    ctx.fillStyle = "#D9822B";
    block.highlight.forEach((line, index) => ctx.fillText(line, 60, y + 16 + index * 24));
    y += block.highlight.length * 24 + 28;
  }
  ctx.fillStyle = "#1E3A5F";
  ctx.font = "14px 'Noto Sans SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
  ctx.fillText("内部使用 · 岗位说明书与职级胜任力评分卡", 48, height - 36);
  return canvas;
}

export async function downloadPoster(lower: Position, upper: Position): Promise<void> {
  const comparison = buildComparison(lower, upper);
  const canvas = renderPoster(lower, upper, comparison);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("无法生成图片");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "职级对比一页纸.png";
  link.click();
  URL.revokeObjectURL(url);
}
