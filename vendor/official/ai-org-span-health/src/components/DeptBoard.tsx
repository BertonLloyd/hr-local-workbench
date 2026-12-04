import { BarChart } from "echarts/charts";
import { GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Rules } from "../lib/rules";
import { formatLimit, formatPct, formatSpan } from "../lib/sentences";
import type { Diagnosis } from "../types";

echarts.use([BarChart, GridComponent, TooltipComponent, MarkLineComponent, CanvasRenderer]);

export function DeptBoard({ diagnosis, rules }: { diagnosis: Diagnosis; rules: Rules }) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const limitPct = Math.round(rules.officerRatioLimit * 1000) / 10;
  const filtered = useMemo(() => {
    const text = query.trim();
    if (!text) return diagnosis.nodes;
    return diagnosis.nodes.filter((node) =>
      [node.person.name, node.person.dept, node.person.title, node.person.rank].some((value) => value.includes(text)),
    );
  }, [diagnosis.nodes, query]);

  useEffect(() => {
    const el = chartRef.current;
    if (!el || diagnosis.depts.length === 0) return;
    const chart = echarts.init(el);
    chart.setOption({
      animationDuration: 280,
      grid: { left: 108, right: 28, top: 36, bottom: 32 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params: unknown) => {
          const item = Array.isArray(params) ? params[0] : params;
          const row = item as { name?: string; value?: number };
          return `${row.name ?? ""}<br/>官兵比 ${row.value ?? 0}%`;
        },
      },
      xAxis: { type: "value", max: 100, axisLabel: { formatter: "{value}%", color: "#1E3A5F", margin: 10 } },
      yAxis: {
        type: "category",
        inverse: true,
        data: diagnosis.depts.map((dept) => dept.dept),
        axisLabel: { color: "#1E3A5F", width: 96, overflow: "truncate" },
      },
      series: [
        {
          type: "bar",
          data: diagnosis.depts.map((dept) => ({
            value: Math.round(dept.officerRatio * 1000) / 10,
            itemStyle: { color: dept.officerRatio > rules.officerRatioLimit ? "#D94343" : "#1E3A5F" },
          })),
          barMaxWidth: 18,
          markLine: {
            symbol: "none",
            data: [
              {
                xAxis: limitPct,
                label: {
                  show: true,
                  formatter: `红线 ${formatLimit(rules.officerRatioLimit)}`,
                  color: "#D9822B",
                  position: "insideEndTop",
                  distance: 8,
                  backgroundColor: "#F8F6F1",
                  padding: [2, 4],
                },
              },
            ],
            lineStyle: { color: "#D9822B", width: 2 },
          },
        },
      ],
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(el);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [diagnosis, rules, limitPct]);

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-ink/20 bg-card p-4">
        <h2 className="text-base font-semibold">各部门官兵比</h2>
        <p className="mt-1 text-xs text-ink/60">红线来自当前已生效的诊断配置。高于红线的部门用朱红。</p>
        <div ref={chartRef} className="mt-3 w-full" style={{ height: Math.max(220, diagnosis.depts.length * 36 + 48) }} />
      </div>
      <div className="overflow-auto rounded-xl border border-ink/20 bg-card">
        <table className="min-w-[760px] w-full text-left text-sm">
          <thead className="bg-paper text-xs text-ink/70">
            <tr>
              {["部门", "人数", "管理者", "官兵比", "平均幅度", "过窄", "过宽", "管理层薪酬占比"].map((head) => (
                <th key={head} className="px-3 py-2 font-medium">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {diagnosis.depts.map((dept) => (
              <tr key={dept.dept} className={dept.officerRatio > rules.officerRatioLimit ? "bg-seal/10" : ""}>
                <td className="px-3 py-2 font-medium">{dept.dept}</td>
                <td className="px-3 py-2 tabular">{dept.headcount}</td>
                <td className="px-3 py-2 tabular">{dept.managerCount}</td>
                <td className="px-3 py-2 tabular">{formatPct(dept.officerRatio)}</td>
                <td className="px-3 py-2 tabular">{dept.avgSpan == null ? "—" : `1:${formatSpan(dept.avgSpan)}`}</td>
                <td className="px-3 py-2 tabular text-seal">{dept.narrow || "—"}</td>
                <td className="px-3 py-2 tabular text-seal">{dept.wide || "—"}</td>
                <td className="px-3 py-2 tabular">{dept.salaryRatio == null ? "未填月薪" : formatPct(dept.salaryRatio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-xl border border-ink/20 bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">人员诊断明细</h2>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="按姓名、部门或岗位筛选"
            className="h-9 w-full rounded-md border border-ink/20 bg-white px-3 text-sm sm:w-64"
          />
        </div>
        <p className="mt-2 text-xs text-ink/60">
          {query.trim() ? `筛出 ${filtered.length} 人，花名册共 ${diagnosis.total} 人。` : `共 ${filtered.length} 人，与花名册人数一致，不做截断。`}
        </p>
        <div className="mt-3 max-h-[560px] overflow-auto">
          <table className="min-w-[920px] w-full text-left text-sm">
            <thead className="sticky top-0 bg-paper text-xs text-ink/70">
              <tr>
                {["姓名", "岗位", "部门", "职级", "汇报对象", "层级", "直属", "幅度", "诊断说明"].map((head) => (
                  <th key={head} className="px-2 py-2 font-medium">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((node) => {
                const hot = node.spanKind === "narrow" || node.spanKind === "wide" || node.onDeepPath;
                return (
                  <tr key={node.person.id} className={hot ? "bg-seal/10" : "border-t border-ink/10"}>
                    <td className="px-2 py-1.5 font-medium">{node.person.name}</td>
                    <td className="px-2 py-1.5">{node.person.title || "—"}</td>
                    <td className="px-2 py-1.5">{node.person.dept || "—"}</td>
                    <td className="px-2 py-1.5">{node.person.rank || "—"}</td>
                    <td className="px-2 py-1.5">{node.person.managerName || "—"}</td>
                    <td className="px-2 py-1.5 tabular">{node.depth}</td>
                    <td className="px-2 py-1.5 tabular">{node.direct}</td>
                    <td className="px-2 py-1.5">{node.spanKind === "narrow" ? "过窄" : node.spanKind === "wide" ? "过宽" : node.spanKind === "healthy" ? "健康" : "无下属"}</td>
                    <td className="px-2 py-1.5 text-seal">{node.warning || (node.onDeepPath ? "位于超层路径" : "")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
