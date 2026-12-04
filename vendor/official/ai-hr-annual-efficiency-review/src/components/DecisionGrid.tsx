import { useMemo, useRef, type ReactNode } from "react";
import type { EChartsCoreOption } from "echarts/core";
import type { Dashboard } from "../engine/dashboard";
import { formatPercentRatio } from "../engine/format";
import { departmentRanks } from "../engine/metrics";
import type { Ledger, Rules, ViewQuery } from "../engine/types";
import { toPng } from "html-to-image";
import { ChartView, DEPT_COLOR, chartFrame } from "./ChartView";
import { downloadDataUrl } from "../lib/download";

function framed(partial: EChartsCoreOption): EChartsCoreOption {
  return { ...chartFrame(), ...partial, animation: false, animationDuration: 0 };
}

export function DecisionGrid({
  board,
  ledger,
  rules,
  view,
  onDepartment,
}: {
  board: Dashboard;
  ledger: Ledger;
  rules: Rules;
  view: ViewQuery;
  onDepartment: (name: string) => void;
}) {
  const ranks = useMemo(() => departmentRanks(ledger, rules, view), [ledger, rules, view]);
  const known = new Set(ranks.map((row) => row.department));
  const pick = (name: string) => {
    if (known.has(name)) onDepartment(name);
  };
  const trend = useMemo(() => {
    const months = board.snapshot.monthly;
    return framed({
      tooltip: {
        trigger: "axis",
        confine: false,
        backgroundColor: "#FFFCF7",
        borderColor: "#E4DDD2",
        textStyle: { color: "#1E3A5F" },
        position: (_point: number[], _params: unknown, _dom: unknown, _rect: unknown, size: { viewSize: number[]; contentSize: number[] }) => [
          Math.max(64, size.viewSize[0] - size.contentSize[0] - 8),
          4,
        ],
      },
      legend: { bottom: 0, data: ["人均产值", "人力成本率"] },
      grid: { top: 64, right: 56, bottom: 48, left: 64 },
      xAxis: { type: "category", data: months.map((item) => `${item.month}月`) },
      yAxis: [
        { type: "value", name: "人均产值", axisLabel: { color: "#1E3A5F", formatter: (value: number) => `${Math.round(value / 1000)}千` } },
        { type: "value", name: "成本率", axisLabel: { color: "#1E3A5F", formatter: "{value}%" }, splitLine: { show: false } },
      ],
      series: [
        {
          name: "人均产值",
          type: "bar",
          yAxisIndex: 0,
          data: months.map((item) => (item.perCapita === null ? null : Math.round(item.perCapita))),
          itemStyle: { color: "#1F8A5B" },
          emphasis: { focus: "series" },
        },
        {
          name: "人力成本率",
          type: "line",
          yAxisIndex: 1,
          data: months.map((item) => (item.laborCostRate === null ? null : Math.round(item.laborCostRate * 1000) / 10)),
          itemStyle: { color: "#1E3A5F" },
          emphasis: { focus: "series" },
        },
      ],
    });
  }, [board.snapshot.monthly]);
  const rankOption = useMemo(
    () =>
      framed({
        legend: { show: false },
        grid: { top: 28, right: 36, bottom: 24, left: 72 },
        xAxis: { type: "value", axisLabel: { formatter: "{value}%" } },
        yAxis: {
          type: "category",
          triggerEvent: true,
          data: [...ranks].reverse().map((row) => row.department),
        },
        series: [
          {
            name: "主动离职率",
            type: "bar",
            data: [...ranks].reverse().map((row) => ({
              value: row.rate === null ? null : Math.round(row.rate * 1000) / 10,
              itemStyle: { color: row.light === "预警" ? "#D94343" : row.light === "关注" ? "#D9822B" : "#1F8A5B" },
            })),
            label: {
              show: true,
              position: "insideRight",
              color: "#FFFCF7",
              formatter: (params: { dataIndex: number }) => {
                const row = [...ranks].reverse()[params.dataIndex];
                return row ? formatPercentRatio(row.rate) : "";
              },
            },
            emphasis: { focus: "series" },
          },
        ],
      }),
    [ranks],
  );
  const funnel = useMemo(
    () =>
      framed({
        legend: { show: false },
        tooltip: { trigger: "item", backgroundColor: "#FFFCF7", borderColor: "#E4DDD2", textStyle: { color: "#1E3A5F" } },
        series: [
          {
            name: "招聘漏斗",
            type: "funnel",
            left: "12%",
            width: "76%",
            top: 16,
            bottom: 16,
            minSize: "28%",
            sort: "descending",
            label: { position: "inside", color: "#FFFCF7", formatter: "{b}\n{c}人" },
            data: [
              { name: "招聘需求", value: board.snapshot.recruitDemand, itemStyle: { color: "#1E3A5F" } },
              { name: "实际到岗", value: board.snapshot.hires, itemStyle: { color: "#1F8A5B" } },
            ],
          },
        ],
      }),
    [board.snapshot.recruitDemand, board.snapshot.hires],
  );
  const cycles = useMemo(
    () =>
      framed({
        legend: { show: false },
        grid: { top: 16, right: 16, bottom: 16, left: 72 },
        xAxis: { type: "value", name: "天" },
        yAxis: { type: "category", triggerEvent: true, data: ranks.map((row) => row.department) },
        series: [
          {
            name: "平均到岗周期",
            type: "bar",
            data: ranks.map((row) => {
              const cycle = board.cycles.find((item) => item.department === row.department);
              return {
                value: cycle?.days === null || cycle?.days === undefined ? null : Math.round((cycle.days ?? 0) * 10) / 10,
                itemStyle: { color: cycle?.light === "预警" ? "#D94343" : DEPT_COLOR[row.department] ?? "#1E3A5F" },
              };
            }),
            emphasis: { focus: "series" },
          },
        ],
      }),
    [board.cycles, ranks],
  );
  const rings = useMemo(() => {
    const tenure = board.snapshot.tenureNow.filter((item) => item.count > 0);
    return framed({
      tooltip: { trigger: "item", backgroundColor: "#FFFCF7", borderColor: "#E4DDD2", textStyle: { color: "#1E3A5F" } },
      legend: { type: "plain", bottom: 0, textStyle: { color: "#1E3A5F", fontSize: 11 } },
      series: [
        {
          name: "司龄结构",
          type: "pie",
          radius: ["38%", "62%"],
          center: ["28%", "46%"],
          data: tenure.map((item) => ({ name: item.label, value: item.count })),
          label: { show: false },
        },
        {
          name: "核心岗位",
          type: "pie",
          radius: ["38%", "62%"],
          center: ["74%", "46%"],
          data: [
            { name: "核心仍在岗", value: board.snapshot.coreKept, itemStyle: { color: "#1F8A5B" } },
            { name: "核心期内离开", value: board.snapshot.coreLeft, itemStyle: { color: "#D94343" } },
          ],
          label: { show: false },
        },
      ],
    });
  }, [board.snapshot.tenureNow, board.snapshot.coreKept, board.snapshot.coreLeft]);

  return (
    <section className="grid gap-4 xl:grid-cols-2">
      <ChartCard title="1–12月人力成本率 vs 人均产值趋势双轴折线柱状图">
        <ChartView option={trend} label="人力成本率与人均产值趋势" />
      </ChartCard>
      <ChartCard title="各部门主动离职率红绿灯排行图">
        <ChartView option={rankOption} label="各部门主动离职率排行" onPick={pick} />
        <ul className="mt-2 space-y-1 text-sm">
          {ranks
            .filter((row) => row.light === "预警")
            .map((row) => (
              <li key={row.department} className="wrap">
                {row.department}主动离职率 {formatPercentRatio(row.rate)}
                {row.peakLabel && row.peakRate !== null ? `，${row.peakLabel} ${formatPercentRatio(row.peakRate)}` : ""}
                {row.topReason && row.topReasonShare !== null
                  ? `，离职主因「${row.topReason}」占 ${formatPercentRatio(row.topReasonShare)}`
                  : ""}
              </li>
            ))}
        </ul>
      </ChartCard>
      <ChartCard title="年度招聘漏斗与各部门平均到岗周期对比图">
        <div className="grid gap-2 md:grid-cols-2">
          <ChartView option={funnel} label="招聘漏斗" className="h-64" />
          <ChartView option={cycles} label="各部门平均到岗周期" className="h-64" onPick={pick} />
        </div>
      </ChartCard>
      <ChartCard title="员工司龄结构与核心岗位稳定性环形图">
        <ChartView option={rings} label="司龄结构与核心岗位稳定性" />
      </ChartCard>
    </section>
  );
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  return (
    <article ref={ref} className="rounded-2xl border border-line bg-card p-4 shadow-card">
      <div className="mb-2 flex items-start justify-between gap-2">
        <h2 className="wrap text-base font-semibold">{title}</h2>
        <button
          type="button"
          className="biz-btn light"
          onClick={() => {
            const node = ref.current;
            if (!node) return;
            void toPng(node, { pixelRatio: 2, backgroundColor: "#FFFCF7" }).then((url) => downloadDataUrl(url, `${title}.png`));
          }}
        >
          导出此图
        </button>
      </div>
      {children}
    </article>
  );
}
