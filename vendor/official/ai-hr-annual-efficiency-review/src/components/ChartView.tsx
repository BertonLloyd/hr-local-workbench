import { BarChart, FunnelChart, LineChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import type { EChartsCoreOption } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useLayoutEffect, useRef } from "react";

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  FunnelChart,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

export function chartFrame(): EChartsCoreOption {
  return {
    animation: false,
    animationDuration: 0,
    textStyle: {
      fontFamily: "PingFang SC, Noto Sans SC, Microsoft YaHei, sans-serif",
      color: "#1E3A5F",
    },
    grid: { top: 58, right: 18, bottom: 52, left: 56 },
    tooltip: {
      trigger: "axis",
      confine: false,
      backgroundColor: "#FFFCF7",
      borderColor: "#E4DDD2",
      textStyle: { color: "#1E3A5F", fontSize: 12 },
      extraCssText: "box-shadow: none;",
      position: (_point: number[], _params: unknown, _dom: unknown, _rect: unknown, size: { viewSize: number[]; contentSize: number[] }) => {
        const x = Math.max(72, size.viewSize[0] - size.contentSize[0] - 12);
        return [Math.min(x, Math.max(72, size.viewSize[0] - 12)), 4];
      },
    },
    legend: {
      bottom: 0,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: "#1E3A5F" },
    },
  };
}

export const DEPT_COLOR: Record<string, string> = {
  销售部: "#1E3A5F",
  研发部: "#4E6E8A",
  交付部: "#D9822B",
  市场部: "#1F8A5B",
  职能部: "#8C6A4A",
};

export function ChartView({
  option,
  label,
  className = "h-80",
  onPick,
}: {
  option: EChartsCoreOption;
  label: string;
  className?: string;
  onPick?: (name: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const chart = echarts.init(node, undefined, { renderer: "canvas" });
    chart.setOption(
      { ...option, animation: false, animationDuration: 0 },
      { notMerge: true, lazyUpdate: false },
    );
    const onClick = (params: { name?: string; value?: unknown }) => {
      const name = params.name || (typeof params.value === "string" ? params.value : "");
      if (name) pickRef.current?.(name);
    };
    chart.on("click", onClick);
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(node);
    return () => {
      chart.off("click", onClick);
      observer.disconnect();
      chart.dispose();
    };
  }, [option]);
  return <div ref={ref} role="img" aria-label={label} className={`${className} w-full`} />;
}
