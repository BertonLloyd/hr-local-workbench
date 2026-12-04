import { BarChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import * as echarts from "echarts/core";
import { useEffect, useRef } from "react";
import type { MasterData } from "../domain/types";
import { listOnJob } from "../domain/queries";

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer]);

export function HeadcountChart({ master }: { master: MasterData }) {
  const ref = useRef<HTMLDivElement>(null);
  const signature = master.employees.map((employee) => `${employee.emp_id}:${employee.status}:${employee.legal_entity_id}`).join("|");

  useEffect(() => {
    if (!ref.current) return;
    const names = [...new Set(master.employees.map((employee) => employee.legal_entity_name).filter(Boolean))];
    const counts = names.map((name) => listOnJob(master).filter((employee) => employee.legal_entity_name === name).length);
    const chart = echarts.init(ref.current);
    chart.setOption({
      animation: false,
      grid: { left: 36, right: 8, top: 16, bottom: 48 },
      tooltip: {
        trigger: "axis",
        formatter: (params: unknown) => {
          const row = Array.isArray(params) ? params[0] as { name?: string; value?: number } : null;
          return `${row?.name ?? ""}<br/>在职 ${row?.value ?? 0} 人`;
        },
      },
      xAxis: {
        type: "category",
        data: names,
        axisLabel: { color: "#1E3A5F", interval: 0, fontSize: 11 },
      },
      yAxis: { type: "value", minInterval: 1, axisLabel: { color: "#1E3A5F" } },
      series: [{ type: "bar", data: counts, barMaxWidth: 42, itemStyle: { color: "#1E3A5F", borderRadius: [6, 6, 0, 0] } }],
    });
    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      chart.dispose();
    };
  }, [master, signature]);

  return <div ref={ref} className="h-56 w-full" />;
}
