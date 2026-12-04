import { useLayoutEffect, useRef } from "react";
import { RadarChart as RadarSeries } from "echarts/charts";
import { TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { DIMENSION_LABELS, type DimensionScores, type Light } from "../engine/types";

echarts.use([RadarSeries, TooltipComponent, CanvasRenderer]);

const LIGHT_COLOR: Record<Light, string> = {
  green: "#1F8A5B",
  yellow: "#D9822B",
  red: "#D94343",
};

export function MatchRadar({ dimensions, light }: { dimensions: DimensionScores; light: Light }) {
  const host = useRef<HTMLDivElement>(null);
  const color = LIGHT_COLOR[light];

  useLayoutEffect(() => {
    const node = host.current;
    if (!node) return;
    const chart = echarts.init(node);
    const values = DIMENSION_LABELS.map((item) => dimensions[item.key]);
    chart.setOption(
      {
        animation: false,
        tooltip: {
          trigger: "item",
          confine: true,
          backgroundColor: "#FFFDF9",
          borderColor: "#E4DCCF",
          textStyle: { color: "#1E3A5F", fontSize: 12 },
          position: (
            _point: number[],
            _params: unknown,
            _dom: unknown,
            _rect: unknown,
            size: { contentSize: number[]; viewSize: number[] },
          ) => {
            const boxWidth = size.contentSize[0] ?? 0;
            const boxHeight = size.contentSize[1] ?? 0;
            const viewWidth = size.viewSize[0] ?? 0;
            const viewHeight = size.viewSize[1] ?? 0;
            return [Math.max(8, (viewWidth - boxWidth) / 2), Math.max(8, viewHeight - boxHeight - 4)];
          },
          formatter: () => DIMENSION_LABELS.map((item, index) => `${item.label} ${values[index] ?? 0}分`).join("<br/>"),
        },
        radar: {
          center: ["50%", "42%"],
          radius: "52%",
          axisNameGap: 8,
          indicator: DIMENSION_LABELS.map((item) => ({ name: item.label, max: 100 })),
          axisName: { color: "#1E3A5F", fontSize: 12 },
          splitLine: { lineStyle: { color: "#E6E0D6" } },
          splitArea: { areaStyle: { color: ["#FFFDF9", "#F8F6F1"] } },
          axisLine: { lineStyle: { color: "#E6E0D6" } },
        },
        series: [
          {
            type: "radar",
            data: [
              {
                value: values,
                name: "匹配度",
                areaStyle: { color: `${color}33` },
                lineStyle: { color, width: 2 },
                itemStyle: { color },
                symbolSize: 6,
              },
            ],
          },
        ],
      },
      { notMerge: true },
    );
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(node);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [color, dimensions]);

  return <div ref={host} className="h-80 w-full" />;
}
