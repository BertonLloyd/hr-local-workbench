import { useEffect, useLayoutEffect, useRef } from "react";
import * as echarts from "echarts";
import type { CostParts } from "../engine/types";
import { formatYuan } from "../engine/money";

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';

function option(risk: CostParts, compliant: CostParts): echarts.EChartsOption {
  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid: { top: 16, right: 12, left: 8, bottom: 78, containLabel: true },
    legend: {
      bottom: 0,
      itemWidth: 12,
      itemHeight: 12,
      textStyle: { color: "#1E3A5F", fontSize: 12, fontFamily: FONT },
    },
    tooltip: { show: false },
    xAxis: {
      type: "category",
      data: [`当前解除风险成本\n${formatYuan(risk.total)}`, `合规补救成本\n${formatYuan(compliant.total)}`],
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#d9d0c3" } },
      axisLabel: { interval: 0, color: "#1E3A5F", fontWeight: 600, fontSize: 12, lineHeight: 18, fontFamily: FONT },
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: "#5c6b7e",
        fontFamily: FONT,
        formatter: (value: number) => formatYuan(value),
      },
      splitLine: { lineStyle: { color: "#efe8dc" } },
    },
    series: [
      {
        name: "经济补偿或赔偿金",
        type: "bar",
        stack: "cost",
        barMaxWidth: 76,
        data: [risk.compensation, compliant.compensation],
        itemStyle: { color: "#1E3A5F" },
        emphasis: { disabled: true },
      },
      {
        name: "代通知金",
        type: "bar",
        stack: "cost",
        data: [risk.plusOne, compliant.plusOne],
        itemStyle: { color: "#D9822B" },
        emphasis: { disabled: true },
      },
      {
        name: "未休年假工资",
        type: "bar",
        stack: "cost",
        data: [risk.leave, compliant.leave],
        itemStyle: { color: "#C4A484" },
        emphasis: { disabled: true },
      },
      {
        name: "应补差额与谈判项",
        type: "bar",
        stack: "cost",
        data: [risk.backPay, compliant.backPay],
        itemStyle: { color: "#8C6A3D" },
        emphasis: { disabled: true },
      },
      {
        name: "未签合同双倍工资差额",
        type: "bar",
        stack: "cost",
        data: [risk.doubleWage, compliant.doubleWage],
        itemStyle: { color: "#D94343" },
        emphasis: { disabled: true },
      },
    ],
  };
}

export function CostChart({ risk, compliant }: { risk: CostParts; compliant: CostParts }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);

  useLayoutEffect(() => {
    if (!host.current) return;
    if (!chart.current) chart.current = echarts.init(host.current, undefined, { renderer: "canvas" });
    chart.current.setOption(option(risk, compliant), { notMerge: true, lazyUpdate: false });
    const resize = () => chart.current?.resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [risk, compliant]);

  useEffect(() => {
    return () => {
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);

  return <div ref={host} className="h-[300px] w-full" role="img" aria-label="当前解除风险成本与合规补救成本对比" />;
}
