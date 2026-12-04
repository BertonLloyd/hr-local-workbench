import * as echarts from "echarts";
import { useEffect, useMemo, useRef } from "react";
import { CHART_COMPARE, CHART_STACK } from "../content/copy.ts";
import { formatYuan } from "../lib/money.ts";
import type { PayMode, Summary } from "../lib/types.ts";
import { COLOR } from "../theme.ts";

function useChart(option: echarts.EChartsCoreOption) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    let chart: echarts.ECharts | null = null;
    try {
      chart = echarts.init(element);
      chart.setOption(option);
    } catch {
      return undefined;
    }
    const resize = () => chart?.resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    window.addEventListener("resize", resize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      chart?.dispose();
    };
  }, [option]);
  return ref;
}

export function OtCharts({ summary, payMode }: { summary: Summary; payMode: PayMode }) {
  const reduceMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stackOption = useMemo<echarts.EChartsCoreOption>(() => {
    const names = summary.departments.map((item) => item.department);
    return {
    animation: !reduceMotion,
    color: [COLOR.navy, COLOR.amber, COLOR.cinnabar],
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter(params: unknown) {
        const list = Array.isArray(params) ? params : [params];
        const lines = list.map((item) => {
          const row = item as { marker?: string; seriesName?: string; value?: number };
          return `${row.marker ?? ""}${row.seriesName ?? ""}：${formatYuan(Number(row.value))} 元`;
        });
        const title = (list[0] as { name?: string } | undefined)?.name ?? "";
        return [title, ...lines].join("<br/>");
      },
    },
    legend: { top: 0, textStyle: { color: COLOR.navy } },
    grid: { left: 8, right: 8, top: 42, bottom: 4, containLabel: true },
    xAxis: { type: "category", data: names, axisLabel: { color: COLOR.navy, interval: 0, fontSize: 11 }, axisLine: { lineStyle: { color: COLOR.navy } }, axisTick: { lineStyle: { color: COLOR.navy } } },
    yAxis: { type: "value", axisLabel: { color: COLOR.navy }, axisLine: { show: true, lineStyle: { color: COLOR.navy } }, splitLine: { lineStyle: { color: COLOR.navy } } },
    series: [
      { name: "工作日 150%", type: "bar", stack: "pay", data: summary.departments.map((item) => item.pay150), itemStyle: { color: COLOR.navy } },
      { name: "休息日 200%", type: "bar", stack: "pay", data: summary.departments.map((item) => item.pay200), itemStyle: { color: COLOR.amber } },
      { name: "法定三薪 300%", type: "bar", stack: "pay", data: summary.departments.map((item) => item.pay300), itemStyle: { color: COLOR.cinnabar } },
    ],
    };
  }, [reduceMotion, summary.departments]);
  const compareOption = useMemo<echarts.EChartsCoreOption>(() => {
    const names = summary.departments.map((item) => item.department);
    return {
    animation: !reduceMotion,
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter(params: unknown) {
        const list = Array.isArray(params) ? params : [params];
        const lines = list.map((item) => {
          const row = item as { marker?: string; seriesName?: string; value?: number };
          return `${row.marker ?? ""}${row.seriesName ?? ""}：${formatYuan(Number(row.value))} 元`;
        });
        const title = (list[0] as { name?: string } | undefined)?.name ?? "";
        return [title, ...lines].join("<br/>");
      },
    },
    legend: { top: 0, textStyle: { color: COLOR.navy } },
    grid: { left: 8, right: 8, top: 42, bottom: 4, containLabel: true },
    xAxis: { type: "category", data: names, axisLabel: { color: COLOR.navy, interval: 0, fontSize: 11 }, axisLine: { lineStyle: { color: COLOR.navy } }, axisTick: { lineStyle: { color: COLOR.navy } } },
    yAxis: { type: "value", axisLabel: { color: COLOR.navy }, axisLine: { show: true, lineStyle: { color: COLOR.navy } }, splitLine: { lineStyle: { color: COLOR.navy } } },
    series: [
      {
        name: "发加班费",
        type: "bar",
        data: summary.departments.map((item) => item.cashAll),
        itemStyle: { color: COLOR.navy, opacity: payMode === "cash" ? 1 : 0.35 },
      },
      {
        name: "安排调休",
        type: "bar",
        data: summary.departments.map((item) => item.cashComp),
        itemStyle: { color: COLOR.jade, opacity: payMode === "comp" ? 1 : 0.45 },
      },
    ],
    };
  }, [payMode, reduceMotion, summary.departments]);
  const stackRef = useChart(stackOption);
  const compareRef = useChart(compareOption);
  return (
    <section className="grid min-w-0 gap-3 lg:grid-cols-2">
      <article className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 ring-1 ring-navy/5">
        <h2 className="text-base font-semibold leading-6 text-navy">{CHART_STACK}</h2>
        <p className="mt-1 text-xs leading-5 text-navy/65">藏青是工作日 150%，琥珀是休息日 200%，朱红是法定三薪 300%。这是应发构成，不随调休开关把某一色藏掉。</p>
        <div ref={stackRef} className="mt-2 h-80 w-full min-w-0 overflow-hidden" role="img" aria-label={CHART_STACK} />
      </article>
      <article className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 ring-1 ring-navy/5">
        <h2 className="text-base font-semibold leading-6 text-navy">{CHART_COMPARE}</h2>
        <p className="mt-1 text-xs leading-5 text-navy/65">左柱是全发加班费，右柱是安排调休后的现金。右柱用翡翠绿，省下的是休息日 200%；法定三薪两柱都还在。</p>
        <div ref={compareRef} className="mt-2 h-80 w-full min-w-0 overflow-hidden" role="img" aria-label={CHART_COMPARE} />
      </article>
    </section>
  );
}
