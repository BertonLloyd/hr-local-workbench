import type { Position } from "./types";
import { weightSum } from "./weights";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function qualBlock(title: string, item: Position["hard"]): string[] {
  return [
    title,
    `学历：${item.education}`,
    `年限：${item.years}`,
    `专业技能：${item.skill}`,
    `行业背景：${item.industry}`,
  ];
}

export function buildJdText(position: Position): string {
  const dutyTotal = weightSum(position.duties.map((item) => item.weight));
  const lines = [
    "标准岗位说明书(JD)",
    `岗位名称：${position.title}`,
    `所属序列与职级：${position.trackName} · ${position.levelLadder} · ${position.levelCode}`,
    `汇报对象：${position.reportTo}`,
    `管辖范围：${position.span}`,
    `核心价值：${position.value}`,
    "",
    "一、权责边界与核心职责",
    `职责占比合计 ${dutyTotal}%${dutyTotal === 100 ? "" : "（正式说明书应为 100%）"}`,
  ];
  position.duties.forEach((duty, index) => {
    lines.push(`${index + 1}. ${duty.name}（${duty.weight}%）`);
    lines.push(`交付物与产出标准：${duty.deliverable}`);
  });
  lines.push(
    "",
    "二、任职资格",
    ...qualBlock("（一）硬性门槛", position.hard),
    ...qualBlock("（二）优先加分项", position.plus),
    "",
    "三、决策权限",
    position.decision,
    "",
    "四、工作范围",
    position.workScope,
    "",
    "五、核心产出",
    position.outputHeadline,
  );
  return lines.join("\n");
}

export function buildJdHtml(position: Position): string {
  const text = buildJdText(position);
  const body = escapeHtml(text)
    .split("\n")
    .map((line) => `<p style="margin:0 0 8px;line-height:1.6;">${line || "&nbsp;"}</p>`)
    .join("");
  return `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>标准岗位说明书(JD)</title></head><body style="font-family:'Microsoft YaHei','PingFang SC',sans-serif;color:#1E3A5F;">${body}</body></html>`;
}
