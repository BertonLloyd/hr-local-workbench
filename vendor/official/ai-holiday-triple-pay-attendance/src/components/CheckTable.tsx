import { useMemo, useState, type ReactNode } from "react";
import { BTN_EXPORT_ANOMALY, BTN_EXPORT_DETAIL, FILTER_ALL, FILTER_ANOMALY, FILTER_TRIPLE } from "../content/copy.ts";
import { classifyDate, filterRows, tagLabel } from "../lib/calculate.ts";
import { holidayName } from "../lib/calendar2027.ts";
import { formatHours, formatYuan } from "../lib/money.ts";
import type { PayRow, RowFilter, Rules } from "../lib/types.ts";

type SortKey = "default" | "payable" | "net" | "hours" | "name";

const KIND_LABEL = {
  statutory: "法定三薪 300%",
  rest: "休息日 200%",
  work: "工作日 150%",
} as const;

export function CheckTable({
  rows,
  rules,
  filter,
  query,
  onFilter,
  onQuery,
  onExportDetail,
  onExportAnomaly,
}: {
  rows: PayRow[];
  rules: Rules;
  filter: RowFilter;
  query: string;
  onFilter: (filter: RowFilter) => void;
  onQuery: (query: string) => void;
  onExportDetail: () => void;
  onExportAnomaly: () => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [openId, setOpenId] = useState<string | null>(null);
  const visible = useMemo(() => {
    const filtered = filterRows(rows, filter, query);
    if (sortKey === "default") return filtered;
    return [...filtered].sort((left, right) => {
      if (sortKey === "name") return left.name.localeCompare(right.name, "zh-CN");
      if (sortKey === "hours") return right.totalOtHours - left.totalOtHours;
      if (sortKey === "net") return right.net - left.net;
      return right.payable - left.payable;
    });
  }, [filter, query, rows, sortKey]);
  const payable = visible.reduce((total, row) => total + row.payable, 0);
  const deduct = visible.reduce((total, row) => total + row.absenceDeduct, 0);
  const net = visible.reduce((total, row) => total + row.net, 0);
  return (
    <section className="min-w-0 max-w-full rounded-2xl bg-white p-4 ring-1 ring-navy/5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy">异常考勤一键排雷表</h2>
          <p className="mt-1 text-sm text-navy/70">默认把漏算、超时和缺卡排在前面。缺卡不计入首屏那句人数。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full bg-navy px-3 py-2 text-sm text-white" onClick={onExportDetail}>{BTN_EXPORT_DETAIL}</button>
          <button type="button" className="rounded-full bg-cinnabar px-3 py-2 text-sm text-white" onClick={onExportAnomaly}>{BTN_EXPORT_ANOMALY}</button>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="筛选">
          <FilterChip active={filter === "all"} onClick={() => onFilter("all")}>{FILTER_ALL}（{rows.length}）</FilterChip>
          <FilterChip active={filter === "anomaly"} onClick={() => onFilter("anomaly")}>{FILTER_ANOMALY}（{rows.filter((row) => row.tags.length > 0).length}）</FilterChip>
          <FilterChip active={filter === "triple"} onClick={() => onFilter("triple")}>{FILTER_TRIPLE}（{rows.filter((row) => row.statutoryHours > 0).length}）</FilterChip>
        </div>
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="搜索姓名或部门"
          aria-label="搜索姓名或部门"
          className="w-full rounded-full border border-navy/15 bg-paper px-4 py-2 text-sm sm:w-56"
        />
      </div>
      <div className="mt-3 max-w-full overflow-x-auto">
        <table className="w-full min-w-[1080px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-navy/10 text-left text-xs text-navy/70">
              <th className="px-2 py-2 font-medium">脱敏姓名</th>
              <th className="px-2 py-2 font-medium">部门</th>
              <th className="px-2 py-2 font-medium">加班基数</th>
              <th className="px-2 py-2 font-medium">工作日加班小时</th>
              <th className="px-2 py-2 font-medium">休息日加班小时</th>
              <th className="px-2 py-2 font-medium">法定三薪加班小时</th>
              <th className="px-2 py-2 font-medium">病事假天数</th>
              <th className="px-2 py-2 font-medium">异常标签</th>
              <SortHeader label="应付加班费" active={sortKey === "payable"} onClick={() => setSortKey(sortKey === "payable" ? "default" : "payable")} />
              <th className="px-2 py-2 font-medium">缺勤扣款</th>
              <SortHeader label="净增减额" active={sortKey === "net"} onClick={() => setSortKey(sortKey === "net" ? "default" : "net")} />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-2 py-8 text-center text-navy/60">这个筛选下没有人。可以改筛选，或点「加载春节30人演示考勤」。</td>
              </tr>
            ) : visible.map((row) => {
              const open = openId === row.employee.id;
              return (
                <FragmentRow
                  key={row.employee.id}
                  row={row}
                  rules={rules}
                  open={open}
                  onToggle={() => setOpenId(open ? null : row.employee.id)}
                />
              );
            })}
          </tbody>
          {visible.length > 0 ? (
            <tfoot>
              <tr className="border-t border-navy/10 font-semibold">
                <td className="px-2 py-2" colSpan={8}>当前列表合计 {visible.length} 人</td>
                <td className="px-2 py-2 tabular-nums">{formatYuan(payable)}</td>
                <td className="px-2 py-2 tabular-nums">{formatYuan(deduct)}</td>
                <td className={`px-2 py-2 tabular-nums ${net < 0 ? "text-cinnabar" : ""}`}>{formatYuan(net)}</td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </section>
  );
}

function FragmentRow({
  row,
  rules,
  open,
  onToggle,
}: {
  row: PayRow;
  rules: Rules;
  open: boolean;
  onToggle: () => void;
}) {
  const abnormal = row.tags.length > 0;
  return (
    <>
      <tr className={`border-b border-navy/5 ${abnormal ? "bg-cinnabar/5" : ""}`}>
        <td className="px-2 py-2">
          <button type="button" className="font-medium text-navy underline-offset-2 hover:underline" onClick={onToggle}>
            {row.name}
          </button>
          <div className="text-xs text-navy/50">{row.employee.id}</div>
        </td>
        <td className="px-2 py-2">{row.department}</td>
        <td className="px-2 py-2 tabular-nums">
          {formatYuan(row.base)}
          <div className="text-xs text-navy/50">时薪 {formatHours(row.hourly)}</div>
        </td>
        <td className="px-2 py-2 tabular-nums">{formatHours(row.workHours)}</td>
        <td className="px-2 py-2 tabular-nums">{formatHours(row.restHours)}</td>
        <td className="px-2 py-2 tabular-nums">
          {formatHours(row.statutoryHours)}
          {row.tags.includes("missed-triple") ? <div className="text-xs text-cinnabar">已认定 {formatHours(row.recognizedStatutoryHours)}</div> : null}
        </td>
        <td className="px-2 py-2">病 {formatHours(row.employee.sickLeaveDays)} · 事 {formatHours(row.employee.personalLeaveDays)}</td>
        <td className="px-2 py-2">
          <div className="flex flex-wrap gap-1">
            {row.tags.length === 0 ? <Tag tone="jade">正常</Tag> : row.tags.map((tag) => (
              <Tag key={tag} tone="cinnabar">{tagLabel(tag, rules.overtimeWarnHours)}</Tag>
            ))}
          </div>
        </td>
        <td className="px-2 py-2 tabular-nums">{formatYuan(row.payable)}</td>
        <td className="px-2 py-2 tabular-nums">{formatYuan(row.absenceDeduct)}</td>
        <td className={`px-2 py-2 tabular-nums ${row.net < 0 ? "text-cinnabar" : ""}`}>{formatYuan(row.net)}</td>
      </tr>
      {open ? (
        <tr className="border-b border-navy/5 bg-paper/80">
          <td colSpan={11} className="px-3 py-3 text-sm">
            {row.employee.daily.length === 0 ? (
              <p>这行是月汇总，没有按日明细。改三薪日期不会把已经分好类的小时搬家。</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {[...row.employee.daily].sort((left, right) => left.date.localeCompare(right.date)).map((line) => {
                  const kind = classifyDate(line.date, rules);
                  return (
                    <li key={`${row.employee.id}-${line.date}`} className="rounded-full bg-white px-3 py-1 ring-1 ring-navy/10">
                      {line.date.slice(5)} {holidayName(line.date)} {KIND_LABEL[kind]} {formatHours(line.hours)} 小时
                    </li>
                  );
                })}
              </ul>
            )}
            {row.sickFloorApplied ? <p className="mt-2 text-jade">病假工资已按地区最低工资保底。</p> : null}
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Tag({ children, tone }: { children: string; tone: "jade" | "cinnabar" }) {
  const className = tone === "jade"
    ? "bg-jade/10 text-jade"
    : "bg-cinnabar text-white";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${className} ${tone === "cinnabar" ? "warn-blink" : ""}`}>
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${tone === "jade" ? "bg-jade" : "bg-white"}`} aria-hidden="true" />
      {children}
    </span>
  );
}

function FilterChip({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-full px-3 py-1.5 text-sm ${active ? "bg-navy text-white" : "bg-paper text-navy"}`}>
      {children}
    </button>
  );
}

function SortHeader({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <th className="px-2 py-2 font-medium">
      <button type="button" className={active ? "text-navy" : ""} onClick={onClick}>{label}</button>
    </th>
  );
}
