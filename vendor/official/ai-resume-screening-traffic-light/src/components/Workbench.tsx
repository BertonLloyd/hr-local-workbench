import { formatYears } from "../engine/dates";
import { LIGHT_LABEL, type Light, type Resume, type ScoreResult } from "../engine/types";
import { LABELS } from "../content/copy";

const LIGHT_TEXT: Record<Light, string> = {
  green: "text-signal-green",
  yellow: "text-signal-amber",
  red: "text-signal-red",
};

const LIGHT_BAR: Record<Light, string> = {
  green: "#1F8A5B",
  yellow: "#D9822B",
  red: "#D94343",
};

export function ReportCards({
  total,
  green,
  yellow,
  red,
  stabilityText,
  flashKey,
}: {
  total: number;
  green: number;
  yellow: number;
  red: number;
  stabilityText: string;
  flashKey: number;
}) {
  const cards = [
    { label: "已筛简历", value: `${total}份`, tone: "text-navy", extra: "" },
    { label: "绿灯推荐", value: `${green}人`, tone: "text-signal-green", extra: "" },
    { label: "黄灯待复核", value: `${yellow}人`, tone: "text-signal-amber", extra: "" },
    { label: "红灯预警", value: `${red}人`, tone: "text-signal-red", extra: stabilityText },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-live="polite">
      {cards.map((card) => (
        <article key={card.label} className="rounded-2xl border border-line bg-card px-4 py-3 shadow-sm">
          <p className="text-sm text-muted whitespace-nowrap">{card.label}</p>
          <p key={flashKey} className={`soft-flash mt-1 text-3xl font-bold tabular-nums ${card.tone}`}>
            {card.value}
          </p>
          {card.extra ? (
            <p className="mt-1 text-xs leading-5 text-signal-red">
              <span className="whitespace-nowrap">{card.extra.split("高频")[0]}</span>
              <span className="whitespace-nowrap">高频{card.extra.split("高频")[1]}</span>
            </p>
          ) : null}
        </article>
      ))}
    </section>
  );
}

export function CandidateBoard({
  groups,
  landing,
  scanning,
  pool,
  onOpen,
  onTogglePool,
}: {
  groups: Record<Light, Array<{ resume: Resume; result: ScoreResult }>>;
  landing: boolean;
  scanning: boolean;
  pool: string[];
  onOpen: (id: string) => void;
  onTogglePool: (id: string) => void;
}) {
  const columns: Array<{ light: Light; title: string }> = [
    { light: "green", title: "绿灯·强烈推荐" },
    { light: "yellow", title: "黄灯·待复核" },
    { light: "red", title: "红灯·建议淘汰" },
  ];
  return (
    <div className={`relative grid gap-3 lg:grid-cols-3 ${landing ? "landing" : ""}`}>
      {scanning ? <div className="scan-line" /> : null}
      {columns.map((column) => (
        <section key={column.light} className="rounded-2xl bg-paper/60 p-2">
          <header className="mb-2 flex items-center justify-between px-1">
            <h2 className={`text-sm font-semibold whitespace-nowrap ${LIGHT_TEXT[column.light]}`}>{column.title}</h2>
            <span className="text-sm tabular-nums">{groups[column.light].length}人</span>
          </header>
          <div className="space-y-2">
            {groups[column.light].length === 0 ? <p className="px-2 py-6 text-center text-sm text-muted">本列暂无候选人</p> : null}
            {groups[column.light].map((item, index) => (
              <article
                key={item.resume.id}
                className="candidate-card cursor-pointer rounded-2xl border border-line bg-card p-3 shadow-sm"
                style={{ borderLeft: `4px solid ${LIGHT_BAR[column.light]}`, animationDelay: `${index * 30}ms` }}
                onClick={() => onOpen(item.resume.id)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(item.resume.id);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`查看${item.resume.name}的深度评估`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold">{item.resume.name}</h3>
                    <span className={`text-xs font-medium whitespace-nowrap ${LIGHT_TEXT[column.light]}`}>{LIGHT_LABEL[column.light]}</span>
                  </div>
                  <p className={`text-3xl font-bold tabular-nums ${LIGHT_TEXT[column.light]}`}>{item.result.score}</p>
                </div>
                <p className="mt-2 text-sm leading-6">{item.result.advantage}</p>
                <p className="mt-1 text-xs text-muted">相关经历约 {formatYears(item.result.facts.relevantYears)} 年</p>
                {item.result.riskTags.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.result.riskTags.slice(0, 3).map((tag) => (
                      <span key={tag.text} className="rounded-full bg-signal-red/10 px-2 py-0.5 text-xs whitespace-nowrap text-signal-red">
                        {tag.text}
                      </span>
                    ))}
                  </div>
                ) : null}
                <label className="mt-3 flex items-center gap-2 text-sm" onClick={(event) => event.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={pool.includes(item.resume.id)}
                    onChange={() => onTogglePool(item.resume.id)}
                  />
                  <span className="whitespace-nowrap">{LABELS.addPool}</span>
                </label>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function PoolBar({
  names,
  onExport,
  onClear,
  onRemove,
}: {
  names: Array<{ id: string; name: string }>;
  onExport: () => void;
  onClear: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card">
      <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-3 py-2 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5">
            已选入围约面名单
            <span className="ml-2 font-normal text-muted">{names.length} 人</span>
          </p>
          {names.length === 0 ? <p className="text-xs leading-5 text-muted">勾选「加入约面池」后再导出</p> : null}
          {names.length > 0 ? (
            <div className="mt-1 flex gap-1 overflow-x-auto">
              {names.map((item) => (
                <button key={item.id} type="button" className="whitespace-nowrap rounded-full bg-paper px-2 py-1 text-xs" onClick={() => onRemove(item.id)}>
                  {item.name} ×
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {names.length > 0 ? (
          <button type="button" className="whitespace-nowrap text-sm text-muted" onClick={onClear}>
            清空
          </button>
        ) : null}
        <button type="button" className="shrink-0 whitespace-nowrap rounded-lg bg-navy px-3 py-2 text-sm text-white" onClick={onExport}>
          {LABELS.exportList}
        </button>
      </div>
    </div>
  );
}
