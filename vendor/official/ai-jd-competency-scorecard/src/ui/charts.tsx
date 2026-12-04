import { useMemo } from "react";
import ReactECharts from "echarts-for-react";
import type { Competency } from "../domain/types";
import type { DimensionLift } from "../domain/compare";

function wrapRadarName(name: string): string {
  const chars = [...name];
  if (chars.length <= 6) return name;
  const lines: string[] = [];
  for (let index = 0; index < chars.length && lines.length < 3; index += 6) {
    lines.push(chars.slice(index, index + 6).join(""));
  }
  return lines.join("\n");
}

const axisName = { color: "#1E3A5F", fontSize: 12, lineHeight: 16 };
const splitLine = { lineStyle: { color: "rgba(30,58,95,0.18)" } };
const splitArea = { areaStyle: { color: ["rgba(248,246,241,0.95)", "#ffffff"] } };
const axisLine = { lineStyle: { color: "rgba(30,58,95,0.35)" } };

export function ScoreRadar({ competencies, scores }: { competencies: Competency[]; scores: (number | null)[] }) {
  const option = useMemo(
    () => ({
      color: ["#D94343", "#1F8A5B"],
      tooltip: { trigger: "item" },
      legend: { bottom: 0, textStyle: { color: "#1E3A5F" } },
      radar: {
        indicator: competencies.map((item) => ({ name: wrapRadarName(item.name), max: 5 })),
        radius: "46%",
        center: ["50%", "46%"],
        axisName,
        splitLine,
        splitArea,
        axisLine,
      },
      series: [
        {
          type: "radar",
          data: [
            {
              name: "岗位目标红线",
              value: competencies.map((item) => item.target),
              lineStyle: { color: "#D94343", width: 2 },
              areaStyle: { color: "rgba(217,67,67,0.12)" },
            },
            {
              name: "候选人实测曲线",
              value: scores.map((score) => (score == null ? "-" : score)),
              lineStyle: { color: "#1F8A5B", width: 2 },
              areaStyle: { color: "rgba(31,138,91,0.16)" },
            },
          ],
        },
      ],
    }),
    [competencies, scores],
  );
  return <ReactECharts option={option} style={{ height: 420 }} notMerge lazyUpdate />;
}

export function CompareRadar({ dimensions }: { dimensions: DimensionLift[] }) {
  const option = useMemo(
    () => ({
      color: ["#1E3A5F", "#1F8A5B"],
      tooltip: { trigger: "item" },
      legend: { bottom: 0, textStyle: { color: "#1E3A5F" } },
      radar: {
        indicator: dimensions.map((item) => ({
          name: wrapRadarName(item.upperName || item.lowerName),
          max: 5,
        })),
        radius: "48%",
        center: ["50%", "46%"],
        axisName,
        splitLine,
        splitArea,
        axisLine,
      },
      series: [
        {
          type: "radar",
          data: [
            {
              name: "较低职级目标",
              value: dimensions.map((item) => item.lowerTarget),
              lineStyle: { color: "#1E3A5F", width: 2 },
              areaStyle: { color: "rgba(30,58,95,0.08)" },
            },
            {
              name: "较高职级目标",
              value: dimensions.map((item) => item.upperTarget),
              lineStyle: { color: "#1F8A5B", width: 2 },
              areaStyle: { color: "rgba(31,138,91,0.16)" },
            },
          ],
        },
      ],
    }),
    [dimensions],
  );
  return (
    <div>
      <ReactECharts option={option} style={{ height: 420 }} notMerge lazyUpdate />
      <p className="text-center text-sm text-navy/70">图上名称取较高职级。两档全称和目标分见右侧对照表。</p>
    </div>
  );
}
