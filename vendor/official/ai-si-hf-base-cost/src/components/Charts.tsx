import { BarChart, PieChart } from "echarts/charts";
import { GridComponent, LegendComponent, TitleComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import type { EChartsCoreOption } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef, useState } from "react";
import { formatYuan } from "../lib/format.ts";
import type { DepartmentCost, Summary } from "../types.ts";

echarts.use([BarChart, PieChart, GridComponent, LegendComponent, TitleComponent, TooltipComponent, CanvasRenderer]);

const INK = "#1E3A5F";
const JADE = "#1F8A5B";
const CINNABAR = "#D94343";
const AMBER = "#D9822B";
const PAPER = "#F8F6F1";

function useChart(option: EChartsCoreOption) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = echarts.init(el);
    chart.setOption(option);
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(el);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [option]);
  return ref;
}

function yuanTip(value: unknown): string {
  const yuan = Number(value);
  if (!Number.isFinite(yuan)) return "";
  return formatYuan(Math.round(yuan * 100));
}

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 640px)");
    const apply = () => setNarrow(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return narrow;
}

export function Charts({ departments, summary }: { departments: DepartmentCost[]; summary: Summary }) {
  const narrow = useNarrow();
  const barOption: EChartsCoreOption = {
    color: [INK, JADE],
    tooltip: {
      trigger: "axis",
      backgroundColor: PAPER,
      borderColor: INK,
      textStyle: { color: INK },
      valueFormatter: yuanTip,
    },
    legend: { top: 0, textStyle: { color: INK } },
    grid: { left: 52, right: 8, top: 28, bottom: 22 },
    xAxis: {
      type: "category",
      data: departments.map((item) => item.department),
      axisLabel: { color: INK },
      axisLine: { lineStyle: { color: INK } },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: INK },
      splitLine: { lineStyle: { color: PAPER } },
    },
    series: [
      {
        name: "调基前",
        type: "bar",
        data: departments.map((item) => item.oldErCents / 100),
        itemStyle: { color: INK, borderRadius: [3, 3, 0, 0] },
      },
      {
        name: "调基后",
        type: "bar",
        data: departments.map((item) => item.newErCents / 100),
        itemStyle: { color: JADE, borderRadius: [3, 3, 0, 0] },
      },
    ],
  };

  const pieOption: EChartsCoreOption = {
    tooltip: {
      trigger: "item",
      backgroundColor: PAPER,
      borderColor: INK,
      textStyle: { color: INK },
    },
    legend: { bottom: 0, textStyle: { color: INK } },
    title: {
      text: `${summary.changed}人`,
      subtext: "基数变动",
      left: "center",
      top: "38%",
      textStyle: { color: INK, fontSize: 22, fontWeight: 600 },
      subtextStyle: { color: INK, fontSize: 12 },
    },
    series: [
      {
        name: "调基类型",
        type: "pie",
        radius: ["48%", "70%"],
        center: ["50%", "44%"],
        label: narrow ? { show: false } : { color: INK, formatter: "{b}\n{c}人" },
        labelLine: { show: !narrow },
        data: [
          { name: "触顶封顶", value: summary.cap, itemStyle: { color: CINNABAR } },
          { name: "托底上调", value: summary.floor, itemStyle: { color: AMBER } },
          { name: "据实上调", value: summary.actualUp, itemStyle: { color: JADE } },
          { name: "据实下调", value: summary.actualDown, itemStyle: { color: INK } },
        ],
      },
    ],
  };

  const barRef = useChart(barOption);
  const pieRef = useChart(pieOption);

  return (
    <section className="grid min-w-0 gap-2 lg:grid-cols-2">
      <article className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-ink bg-paper p-3">
        <h2 className="text-base font-semibold">各部门调基前后企业月度成本对比</h2>
        <p className="text-xs text-ink">左图按部门比较调基前、调基后的企业五险一金月成本。</p>
        <div ref={barRef} className="mt-1 h-44 w-full min-w-0" />
        <div className="max-w-full overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-ink">
                <th className="py-0.5 pr-2 font-medium">部门</th>
                <th className="py-0.5 pr-2 font-medium">调基前</th>
                <th className="py-0.5 pr-2 font-medium">调基后</th>
                <th className="py-0.5 font-medium">月增本</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((item) => (
                <tr key={item.department} className="border-t border-ink">
                  <td className="py-0.5 pr-2">{item.department}</td>
                  <td className="py-0.5 pr-2 tabular-nums">{formatYuan(item.oldErCents)}</td>
                  <td className="py-0.5 pr-2 tabular-nums">{formatYuan(item.newErCents)}</td>
                  <td className={`py-0.5 tabular-nums ${item.erDeltaCents > 0 ? "text-cinnabar" : "text-jade"}`}>
                    {item.erDeltaCents > 0 ? `+${formatYuan(item.erDeltaCents)}` : formatYuan(item.erDeltaCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
      <article className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-ink bg-paper p-3">
        <h2 className="text-base font-semibold">全员调基类型分布</h2>
        <p className="text-xs text-ink">右图：触顶封顶 / 托底上调 / 据实上调 / 据实下调。</p>
        <ul className="mt-1 grid grid-cols-2 gap-1 text-xs sm:grid-cols-4">
          <li className="rounded-lg bg-cinnabar px-2 py-1 text-paper">触顶封顶 {summary.cap} 人</li>
          <li className="rounded-lg bg-amber px-2 py-1 text-paper">托底上调 {summary.floor} 人</li>
          <li className="rounded-lg bg-jade px-2 py-1 text-paper">据实上调 {summary.actualUp} 人</li>
          <li className="rounded-lg bg-ink px-2 py-1 text-paper">据实下调 {summary.actualDown} 人</li>
        </ul>
        <div ref={pieRef} className="mt-1 h-44 w-full min-w-0" />
      </article>
    </section>
  );
}
