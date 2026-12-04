import { useMemo, useState } from "react";
import type { EChartsCoreOption } from "echarts/core";
import { QUARTER_NAME } from "../engine/calendar";
import type { Dashboard } from "../engine/dashboard";
import { formatDays, formatPercentPoint, formatPercentRatio, formatYuan } from "../engine/format";
import { narrativePlainText } from "../engine/narrative";
import type { Rules, ViewQuery } from "../engine/types";
import { COST_ITEM_LABELS } from "../engine/types";
import { copyText } from "../lib/download";
import { ChartView, DEPT_COLOR, chartFrame } from "./ChartView";

function percent(rate: number | null): number | null {
  if (rate === null) return null;
  return Math.round(rate * 1000) / 10;
}

function axis(option: EChartsCoreOption): EChartsCoreOption {
  const xAxis = (option.xAxis ?? {}) as { axisLabel?: Record<string, unknown> };
  const yAxis = (option.yAxis ?? {}) as { axisLabel?: Record<string, unknown> };
  return {
    ...chartFrame(),
    ...option,
    xAxis: {
      ...xAxis,
      axisLabel: { color: "#1E3A5F", ...(xAxis.axisLabel ?? {}) },
      axisLine: { lineStyle: { color: "#E4DDD2" } },
    },
    yAxis: {
      ...yAxis,
      axisLabel: { color: "#1E3A5F", ...(yAxis.axisLabel ?? {}) },
      splitLine: { lineStyle: { color: "#E4DDD2" } },
    },
  };
}

export function FlowSection({ board, view }: { board: Dashboard; view: ViewQuery }) {
  const option = useMemo(() => {
    if (view.grain === "年") {
      const departments = [...new Set(board.quarters.map((cell) => cell.department))];
      return axis({
        grid: { top: 136, right: 18, bottom: 52, left: 56 },
        xAxis: { type: "category", data: [1, 2, 3, 4].map((quarter) => QUARTER_NAME[quarter as 1 | 2 | 3 | 4]) },
        yAxis: { type: "value", axisLabel: { formatter: "{value}%" } },
        series: departments.map((department) => ({
          name: department,
          type: "bar",
          animation: false,
          itemStyle: { color: DEPT_COLOR[department] ?? "#1E3A5F" },
          data: ([1, 2, 3, 4] as const).map((quarter) => {
            const cell = board.quarters.find((item) => item.department === department && item.quarter === quarter);
            return percent(cell?.rate ?? null);
          }),
        })),
      });
    }
    return axis({
      xAxis: { type: "category", data: board.quarters.map((cell) => cell.department) },
      yAxis: { type: "value", axisLabel: { formatter: "{value}%" } },
      series: [
        {
          name: "主动离职率",
          type: "bar",
          animation: false,
          data: board.quarters.map((cell) => percent(cell.rate)),
          itemStyle: {
            color: (params: { dataIndex: number }) =>
              board.quarters[params.dataIndex]?.light === "预警" ? "#D94343" : "#1E3A5F",
          },
        },
      ],
    });
  }, [board.quarters, view.grain]);
  const tenureOption = useMemo(
    () =>
      axis({
        xAxis: { type: "category", data: board.snapshot.tenure.map((item) => item.label) },
        yAxis: { type: "value", axisLabel: { formatter: "{value}%" } },
        series: [
          {
            name: "主动离职率",
            type: "bar",
            animation: false,
            data: board.snapshot.tenure.map((item) => percent(item.rate)),
            itemStyle: { color: "#1E3A5F" },
          },
        ],
      }),
    [board.snapshot.tenure],
  );
  const quarters = view.grain === "年" ? ([1, 2, 3, 4] as const) : [];
  const departments = [...new Set(board.quarters.map((cell) => cell.department))];
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">人才流动与离职</h2>
        <p className="text-sm text-mute">
          主动离职 {board.snapshot.voluntary} 人，被动离职 {board.snapshot.passive} 人。期初 {board.snapshot.opening} 人，期末 {board.snapshot.closing} 人。
        </p>
      </div>
      <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
        <ChartView option={option} label="主动离职率对照" className={view.grain === "年" ? "h-96" : "h-80"} />
      </div>
      {quarters.length > 0 ? (
        <div className="table-scroll rounded-2xl border border-line bg-card shadow-card">
          <table className="sheet">
            <thead>
              <tr>
                <th>部门</th>
                {quarters.map((quarter) => (
                  <th key={quarter}>{QUARTER_NAME[quarter]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => (
                <tr key={department}>
                  <td>{department}</td>
                  {quarters.map((quarter) => {
                    const cell = board.quarters.find((item) => item.department === department && item.quarter === quarter);
                    const hot = cell?.light === "预警";
                    return (
                      <td key={quarter} className={hot ? "bg-signal text-white" : undefined}>
                        {formatPercentRatio(cell?.rate ?? null)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
        <h3 className="mb-2 text-sm font-medium">按司龄看主动离职</h3>
        <ChartView option={tenureOption} label="司龄分段主动离职率" />
      </div>
    </section>
  );
}

export function CostSection({ board, rules }: { board: Dashboard; rules: Rules }) {
  const line = useMemo(
    () =>
      axis({
        xAxis: { type: "category", data: board.snapshot.monthly.map((item) => `${item.month}月`) },
        yAxis: { type: "value", axisLabel: { formatter: "{value}%" } },
        series: [
          {
            name: "人工成本率",
            type: "line",
            animation: false,
            showSymbol: true,
            data: board.snapshot.monthly.map((item) => percent(item.laborCostRate)),
            itemStyle: { color: "#1E3A5F" },
            markLine: {
              silent: true,
              symbol: "none",
              lineStyle: { color: "#D94343", type: "dashed" },
              data: [
                {
                  yAxis: rules.thresholds.laborCostRed,
                  label: {
                    formatter: `健康红线 ${formatPercentPoint(rules.thresholds.laborCostRed)}`,
                    color: "#D94343",
                    position: "insideStartTop",
                  },
                },
              ],
            },
          },
        ],
      }),
    [board.snapshot.monthly, rules.thresholds.laborCostRed],
  );
  const output = useMemo(
    () =>
      axis({
        grid: { top: 58, right: 18, bottom: 52, left: 72 },
        xAxis: { type: "category", data: board.snapshot.monthly.map((item) => `${item.month}月`) },
        yAxis: { type: "value", axisLabel: { formatter: "{value}" } },
        series: [
          {
            name: "人均产值（元）",
            type: "line",
            animation: false,
            showSymbol: true,
            data: board.snapshot.monthly.map((item) => (item.perCapita === null ? null : Math.round(item.perCapita))),
            itemStyle: { color: "#1F8A5B" },
          },
        ],
      }),
    [board.snapshot.monthly],
  );
  const parts = COST_ITEM_LABELS.map((item) => ({
    ...item,
    amount: board.snapshot.breakdown[item.key],
    on: rules.costItems[item.key],
  }));
  const mix = useMemo(
    () =>
      axis({
        grid: { top: 58, right: 18, bottom: 52, left: 56 },
        xAxis: { type: "category", data: parts.map((item) => item.label) },
        yAxis: {
          type: "value",
          axisLabel: { formatter: (value: number) => `${Math.round(Number(value) / 10000)}万` },
        },
        series: [
          {
            name: "金额",
            type: "bar",
            animation: false,
            data: parts.map((item) => item.amount),
            itemStyle: {
              color: (params: { dataIndex: number }) => (parts[params.dataIndex]?.on ? "#1E3A5F" : "#C8BEB2"),
            },
          },
        ],
      }),
    [parts],
  );
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">产值与人工成本</h2>
        <p className="text-sm text-mute">
          深色柱已计入成本率，灰色柱未计入。当前成本率 {formatPercentRatio(board.snapshot.laborCostRate)}，产值 {formatYuan(board.snapshot.output)}。
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <ChartView option={line} label="人工成本率走势" />
        </div>
        <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <ChartView option={output} label="人均产值走势" />
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
        <ChartView option={mix} label="人工成本构成" />
      </div>
    </section>
  );
}

export function HireSection({ board, rules }: { board: Dashboard; rules: Rules }) {
  const option = useMemo(
    () =>
      axis({
        xAxis: { type: "category", data: board.cycles.map((cell) => cell.department) },
        yAxis: { type: "value", name: "天", axisLabel: { formatter: "{value}" } },
        series: [
          {
            name: "平均招聘周期",
            type: "bar",
            animation: false,
            data: board.cycles.map((cell) => (cell.days === null ? null : Math.round(cell.days * 10) / 10)),
            itemStyle: {
              color: (params: { dataIndex: number }) =>
                board.cycles[params.dataIndex]?.light === "预警" ? "#D94343" : "#1E3A5F",
            },
            markLine: {
              silent: true,
              symbol: "none",
              lineStyle: { color: "#D94343", type: "dashed" },
              data: [
                {
                  yAxis: rules.thresholds.cycleRed,
                  label: {
                    formatter: `红线 ${rules.thresholds.cycleRed}天`,
                    color: "#D94343",
                    position: "insideStartTop",
                  },
                },
              ],
            },
          },
        ],
      }),
    [board.cycles, rules.thresholds.cycleRed],
  );
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">招聘补员效率</h2>
        <p className="text-sm text-mute">平均天数只统计填写了到岗周期的录用，空着的不按 1 天计入。</p>
      </div>
      <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
        <ChartView option={option} label="各部门招聘周期" />
      </div>
      <div className="table-scroll rounded-2xl border border-line bg-card shadow-card">
        <table className="sheet">
          <thead>
            <tr>
              <th>部门</th>
              <th>录用人数</th>
              <th>平均周期</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {board.cycles.map((cell) => (
              <tr key={cell.department}>
                <td>{cell.department}</td>
                <td>{cell.hires}</td>
                <td className={cell.light === "预警" ? "bg-signal text-white" : undefined}>{formatDays(cell.days)}</td>
                <td>{cell.light ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SummarySection({
  board,
  title,
  onCopied,
}: {
  board: Dashboard;
  title: string;
  onCopied: (ok: boolean) => void;
}) {
  const [ready, setReady] = useState(false);
  const blocks = [
    { name: "年度核心亮点", items: board.narrative.highlights },
    { name: "组织风险预警", items: board.narrative.risks },
    { name: "明年降本增效建议", items: board.narrative.suggestions },
  ];
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">老板年终汇报</h2>
          <p className="text-sm text-mute">按当前的全公司或单个部门，马上生成可上会的结论。</p>
        </div>
        <button type="button" className="biz-btn" onClick={() => setReady(true)}>
          ⚡ 一键生成老板年终汇报摘要
        </button>
      </div>
      {ready ? (
      <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="biz-btn light"
          onClick={() => {
            void copyText(narrativePlainText(board.narrative, title)).then(onCopied);
          }}
        >
          一键复制汇报文案
        </button>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {blocks.map((block) => (
          <article key={block.name} className="rounded-2xl border border-line bg-card p-4 shadow-card">
            <h3 className="text-sm font-semibold">{block.name}</h3>
            <ol className="mt-3 space-y-3">
              {block.items.map((item, index) => (
                <li key={item.text} className="wrap flex gap-2 text-sm">
                  <span
                    className={`keep mt-1 h-2 w-2 rounded-full ${item.tone === "bad" ? "bg-signal" : item.tone === "watch" ? "bg-clay" : "bg-jade"}`}
                  />
                  <span>
                    {index + 1}. {item.text}
                  </span>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>
      </div>
      ) : null}
    </section>
  );
}
