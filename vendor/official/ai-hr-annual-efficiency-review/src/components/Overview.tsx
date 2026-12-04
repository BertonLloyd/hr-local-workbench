import { QUARTER_NAME } from "../engine/calendar";
import type { Dashboard } from "../engine/dashboard";
import { formatYuan, lightLabel } from "../engine/format";
import type { Light, ViewQuery } from "../engine/types";

function pillClass(light: Light | null): string {
  if (light === "预警") return "bg-signal text-white";
  if (light === "关注") return "bg-clay text-white";
  if (light === "健康") return "bg-jade text-white";
  return "bg-line text-ink";
}

function Card({
  testId,
  label,
  value,
  light,
  note,
  sub,
  subClass = "text-signal",
}: {
  testId: string;
  label: string;
  value: string;
  light: Light | null;
  note: string;
  sub?: string | null;
  subClass?: string;
}) {
  return (
    <article className="rounded-2xl border border-line bg-card p-4 shadow-card" data-testid={testId}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-mute">{label}</h3>
        <span className={`keep rounded-full px-2 py-0.5 text-xs ${pillClass(light)}`}>{lightLabel(light)}</span>
      </div>
      <p className="keep mt-3 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <p className="mt-1 text-xs text-mute">{note}</p>
      {sub ? <p className={`keep mt-2 text-lg font-semibold ${subClass}`}>{sub}</p> : null}
    </article>
  );
}

export function Overview({
  board,
  view,
  onView,
}: {
  board: Dashboard;
  view: ViewQuery;
  onView: (view: ViewQuery) => void;
}) {
  const { snapshot, kpis, alerts } = board;
  const active = "bg-ink text-white";
  const idle = "bg-card text-ink";
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">年度人效总览</h2>
          <p className="text-sm text-mute">灯色、图表和摘要用的是同一套已生效规则。</p>
        </div>
        <p className="text-sm text-mute">
          产值 {formatYuan(snapshot.output)} · 计入成本 {formatYuan(snapshot.laborCost)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`keep rounded-full border border-line px-3 py-1 text-sm ${view.grain === "年" ? active : idle}`}
          onClick={() => onView({ ...view, grain: "年" })}
        >
          全年12个月
        </button>
        <button
          type="button"
          className={`keep rounded-full border border-line px-3 py-1 text-sm ${view.grain === "半年" && view.half !== 2 ? active : idle}`}
          onClick={() => onView({ ...view, grain: "半年", half: 1 })}
        >
          上半年
        </button>
        <button
          type="button"
          className={`keep rounded-full border border-line px-3 py-1 text-sm ${view.grain === "半年" && view.half === 2 ? active : idle}`}
          onClick={() => onView({ ...view, grain: "半年", half: 2 })}
        >
          下半年
        </button>
        {([1, 2, 3, 4] as const).map((quarter) => (
          <button
            key={quarter}
            type="button"
            className={`keep rounded-full border border-line px-3 py-1 text-sm ${view.grain === "季" && view.quarter === quarter ? active : idle}`}
            onClick={() => onView({ ...view, grain: "季", quarter })}
          >
            {QUARTER_NAME[quarter]}
          </button>
        ))}
        {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
          <button
            key={month}
            type="button"
            className={`keep rounded-full border border-line px-3 py-1 text-sm ${view.grain === "月" && view.month === month ? active : idle}`}
            onClick={() => onView({ ...view, grain: "月", month })}
          >
            {month}月
          </button>
        ))}
      </div>
      {alerts.length > 0 ? (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <p
              key={alert.text}
              className={`rounded-xl px-3 py-2 text-sm ${alert.tone === "bad" ? "bg-signal text-white" : "bg-clay text-white"}`}
            >
              {alert.text}
            </p>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-jade/10 px-3 py-2 text-sm text-jade">当前筛选下没有越过红线的项目。</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card
          testId="kpi-headcount"
          label={view.grain === "年" ? "年末在职人数" : "期末在职人数"}
          value={kpis.headcountText}
          light={snapshot.staffingRate !== null && snapshot.staffingRate >= 0.9 ? "健康" : "关注"}
          note={`编制达成率 ${kpis.staffingText}`}
          sub={`较年初 ${kpis.headcountArrow}`}
          subClass="text-ink"
        />
        <Card
          testId="kpi-cost"
          label="年度人工总成本"
          value={kpis.laborAmountText}
          light={kpis.costLight}
          note={kpis.costCompareText}
        />
        <Card
          testId="kpi-lift"
          label="年度人均产值"
          value={kpis.perCapitaText}
          light="健康"
          note={snapshot.liftCaption}
          sub={kpis.liftText === "—" ? null : `↑ ${kpis.liftText}`}
          subClass="text-jade"
        />
        <Card
          testId="kpi-turnover"
          label="年度主动离职率"
          value={kpis.turnoverText}
          light={kpis.turnoverLight}
          note={snapshot.label}
          sub={kpis.turnoverSub}
        />
        <Card
          testId="kpi-cycle"
          label="平均招聘到岗周期"
          value={kpis.cycleText}
          light={kpis.cycleLight}
          note={snapshot.hires > 0 ? `本期录用 ${snapshot.hires} 人` : "本期没有录用"}
          sub={kpis.cycleSub}
        />
      </div>
    </section>
  );
}
