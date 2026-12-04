import { useEffect, useMemo, useState } from "react";
import { GuideDialog } from "./components/GuideDialog.tsx";
import { Charts } from "./components/Charts.tsx";
import { Button } from "./components/Button.tsx";
import { ConfigDialog } from "./components/ConfigDialog.tsx";
import { ImportDialog } from "./components/ImportDialog.tsx";
import { Modal } from "./components/Modal.tsx";
import { BANNER_TEXT } from "./content/guide.ts";
import { activeCity, DEPARTMENT_ORDER } from "./lib/cities.ts";
import { calculateAll, explainKind, kindLabel, passesDropFilter } from "./lib/calc.ts";
import { demoEmployees } from "./lib/demo.ts";
import {
  buildDepartmentWorkbook,
  buildPersonalWorkbook,
  DEPARTMENT_FILENAME,
  downloadWorkbook,
  PERSONAL_FILENAME,
} from "./lib/excel.ts";
import { formatMonthlyDelta, formatNumber, formatSignedYuan, formatYuan } from "./lib/format.ts";
import { clearPeople, loadGuideDismissed, loadPeople, loadRules, saveGuideDismissed, savePeople, saveRules } from "./lib/storage.ts";
import { hostBoot, hostPublish } from "./lib/hrHost.ts";
import type { Employee, EmployeeResult, RetroMonths, Rules } from "./types.ts";

function badgeClass(badge: EmployeeResult["badge"]): string {
  if (badge === "触顶") return "bg-cinnabar text-paper";
  if (badge === "托底") return "bg-amber text-paper";
  if (badge === "据实") return "bg-ink text-paper";
  return "border border-ink bg-paper text-ink";
}

export default function App() {
  const [rules, setRules] = useState<Rules>(() => hostBoot<Rules>("rules") ?? loadRules());
  const [employees, setEmployees] = useState<Employee[]>(() => hostBoot<Employee[]>("employees") ?? loadPeople() ?? demoEmployees());
  const [usingDemo, setUsingDemo] = useState(() => hostBoot<Employee[]>("employees") == null && loadPeople() == null);
  const [guideDismissed, setGuideDismissed] = useState(() => loadGuideDismissed());
  const [guideOpen, setGuideOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [onlyExtreme, setOnlyExtreme] = useState(false);
  const [onlyDrop, setOnlyDrop] = useState(false);
  const [notice, setNotice] = useState("");

  const result = useMemo(() => calculateAll(employees, rules), [employees, rules]);
  useEffect(() => {
    hostPublish({
      employees: result.rows.map((row) => ({
        id: row.employee.id,
        avgWage: row.employee.avgWage,
        newSiBase: row.newSiBase,
        newHfBase: row.newHfBase,
        cityId: row.employee.cityId ?? "",
      })),
    });
  }, [result]);
  const detail = result.rows.find((row) => row.employee.id === detailId) ?? null;
  const city = activeCity(rules);
  const visible = useMemo(() => {
    return result.rows
      .filter((row) => {
        if (onlyExtreme && row.badge !== "触顶" && row.badge !== "托底") return false;
        if (onlyDrop && !passesDropFilter(row.netPayDeltaCents)) return false;
        return true;
      })
      .sort((a, b) => {
        const ao = DEPARTMENT_ORDER.indexOf(a.employee.department);
        const bo = DEPARTMENT_ORDER.indexOf(b.employee.department);
        const left = ao === -1 ? 99 : ao;
        const right = bo === -1 ? 99 : bo;
        if (left !== right) return left - right;
        return b.employee.avgWage - a.employee.avgWage;
      });
  }, [onlyDrop, onlyExtreme, result.rows]);

  function persist(next: Rules) {
    setRules(next);
    if (!saveRules(next)) setNotice("规则没能写进本机，当前这次仍会按新规则计算，刷新后可能回到上次保存的版本。");
  }

  function loadDemo() {
    setEmployees(demoEmployees());
    setUsingDemo(true);
    clearPeople();
    setOnlyExtreme(false);
    setOnlyDrop(false);
    setNotice("已恢复 40 人调基演示数据。");
  }

  function exportBoth() {
    downloadWorkbook(buildDepartmentWorkbook(result, rules), DEPARTMENT_FILENAME);
    window.setTimeout(() => {
      downloadWorkbook(buildPersonalWorkbook(result, rules), PERSONAL_FILENAME);
    }, 350);
  }

  const summary = result.summary;

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-20 border-b border-ink bg-paper">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <h1 className="text-lg font-semibold leading-snug sm:text-xl">AI 社保公积金调基与成本测算器</h1>
            <label className="flex items-center gap-2 text-sm">
              <span className="shrink-0 font-medium">城市预设</span>
              <select
                value={rules.activeCityId}
                className="rounded-lg border border-ink bg-paper px-2 py-1"
                onChange={(event) => {
                  const next = { ...rules, activeCityId: event.target.value };
                  persist(next);
                  const name = next.cities.find((item) => item.id === event.target.value)?.name ?? "";
                  setNotice(`已切换到${name}，全员已按该城市参数重算。`);
                }}
              >
                {rules.cities.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
            <Button variant="primary" onClick={loadDemo}>
              加载40人调基演示数据
            </Button>
            <Button variant="navy" onClick={() => setImportOpen(true)}>
              导入上年度工资表
            </Button>
            <Button onClick={() => setGuideOpen(true)}>📖 使用手册</Button>
            <Button onClick={() => setConfigOpen(true)}>⚙️ 城市基数与比例配置</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full min-w-0 max-w-7xl flex-col gap-4 px-4 py-4">
        {usingDemo && !guideDismissed ? (
          <div className="flex flex-col gap-2 rounded-2xl border-2 border-jade bg-ink px-4 py-2 text-paper sm:flex-row sm:items-start">
            <p className="flex-1 text-sm leading-5">{BANNER_TEXT}</p>
            <Button
              onClick={() => {
                setGuideDismissed(true);
                saveGuideDismissed();
              }}
            >
              关闭引导
            </Button>
          </div>
        ) : null}
        {notice ? <p className="rounded-xl border border-jade bg-paper px-3 py-2 text-sm text-ink">{notice}</p> : null}

        <p className="text-sm text-ink">
          <span className="font-semibold">本地运行 · 工资数据不出本机</span>
          。当前按{city.name}已生效参数测算，追溯 {rules.retroMonths} 个月。工伤个人不缴。仅供演示，请按本地最新文件改上下限和比例。
        </p>

        <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-ink bg-paper p-3">
            <h2 className="text-sm font-medium text-ink">需调整基数人数</h2>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{summary.changed}</p>
            <p className="mt-1 text-sm leading-5">
              {summary.total} 人中 {summary.changed} 人基数变动｜{summary.cap} 人触顶、
              <span className="whitespace-nowrap">{summary.floor} 人被迫托底</span>
            </p>
          </article>
          <article className="rounded-2xl border-2 border-cinnabar bg-paper p-3">
            <h2 className="text-sm font-medium text-ink">公司每月新增社保公积金成本</h2>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-cinnabar">{formatMonthlyDelta(summary.erDeltaCents)}</p>
            <p className="mt-1 text-sm text-ink">企业五险一金月缴差额，增加为朱红。</p>
          </article>
          <article className="rounded-2xl border border-ink bg-paper p-3">
            <h2 className="text-sm font-medium text-ink">全年预计新增用工总成本</h2>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatSignedYuan(summary.annualErDeltaCents)}</p>
            <p className="mt-1 text-sm leading-5">含企业五险一金年化增量。按公司月增本 × 12，不含一次性追溯补缴。</p>
          </article>
          <article className={`rounded-2xl bg-paper p-3 ${summary.retroMonths > 0 ? "border-2 border-cinnabar" : "border border-ink"}`}>
            <h2 className="text-sm font-medium text-ink">追溯补缴总差额</h2>
            <div className="mt-2 flex flex-wrap gap-1">
              {([0, 1, 2, 3] as RetroMonths[]).map((months) => (
                <button
                  key={months}
                  type="button"
                  aria-pressed={rules.retroMonths === months}
                  onClick={() => persist({ ...rules, retroMonths: months })}
                  className={`rounded-md border border-ink px-2 py-1 text-xs ${rules.retroMonths === months ? "bg-amber text-paper" : "bg-paper text-ink"}`}
                >
                  {months} 个月
                </button>
              ))}
            </div>
            {summary.retroMonths > 0 ? (
              <div className="mt-3 space-y-1 text-sm font-medium">
                <p className="text-cinnabar">公司补缴 {formatSignedYuan(summary.retroErCents)}</p>
                <p className="text-ink">个人代扣 {formatSignedYuan(summary.retroEeCents)}</p>
                <p className="text-lg text-cinnabar">合计 {formatSignedYuan(summary.retroTotalCents)}</p>
              </div>
            ) : (
              <p className="mt-2 text-sm leading-5">当前追溯 0 个月，公司补缴与个人代扣均为 ¥0.00。7 月发文补 4–6 月差额时，改为 3 个月。</p>
            )}
          </article>
        </section>

        <Charts departments={result.departments} summary={summary} />

        <section className="min-w-0 max-w-full rounded-2xl border border-ink bg-paper p-3">
          <h2 className="text-base font-semibold">全员五险一金：企业缴纳与个人代扣</h2>
          <p className="mt-1 text-xs text-ink">养老、医疗（含大病/生育）、失业、工伤、住房公积金，左右对照公司与个人。</p>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-[860px] w-full text-sm">
              <thead>
                <tr className="text-left text-ink">
                  <th className="py-2 pr-3 font-medium">险种</th>
                  <th className="py-2 pr-3 font-medium">企业调基前</th>
                  <th className="py-2 pr-3 font-medium">企业调基后</th>
                  <th className="py-2 pr-3 font-medium">企业月增本</th>
                  <th className="py-2 pr-3 font-medium">个人调基前</th>
                  <th className="py-2 pr-3 font-medium">个人调基后</th>
                  <th className="py-2 font-medium">个人月增扣</th>
                </tr>
              </thead>
              <tbody>
                {result.lines.map((item) => (
                  <tr key={item.key} className="border-t border-ink">
                    <td className="py-2 pr-3">{item.label}</td>
                    <td className="py-2 pr-3 tabular-nums">{formatYuan(item.oldErCents)}</td>
                    <td className="py-2 pr-3 tabular-nums">{formatYuan(item.newErCents)}</td>
                    <td className={`py-2 pr-3 tabular-nums ${item.erDeltaCents > 0 ? "text-cinnabar" : ""}`}>{formatSignedYuan(item.erDeltaCents)}</td>
                    <td className="py-2 pr-3 tabular-nums">{formatYuan(item.oldEeCents)}</td>
                    <td className="py-2 pr-3 tabular-nums">{formatYuan(item.newEeCents)}</td>
                    <td className="py-2 tabular-nums">{formatSignedYuan(item.eeDeltaCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="min-w-0 max-w-full rounded-2xl border border-ink bg-paper p-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-base font-semibold">员工调基明细与个人到手影响</h2>
              <p className="mt-1 text-sm text-ink">显示 {visible.length} / {result.rows.length} 人。点一行可看这名员工的五险一金拆解。</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={exportBoth} disabled={!result.rows.length}>
                一键导出两份表
              </Button>
              <Button
                disabled={!result.rows.length}
                onClick={() => downloadWorkbook(buildDepartmentWorkbook(result, rules), DEPARTMENT_FILENAME)}
              >
                部门增本与补缴汇总表
              </Button>
              <Button
                disabled={!result.rows.length}
                onClick={() => downloadWorkbook(buildPersonalWorkbook(result, rules), PERSONAL_FILENAME)}
              >
                个人调基扣款变动告知明细
              </Button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={onlyExtreme}
              onClick={() => setOnlyExtreme((value) => !value)}
              className={`rounded-full border border-ink px-3 py-1.5 text-sm ${onlyExtreme ? "bg-amber text-paper" : "bg-paper text-ink"}`}
            >
              仅看托底/触顶
            </button>
            <button
              type="button"
              aria-pressed={onlyDrop}
              onClick={() => setOnlyDrop((value) => !value)}
              className={`rounded-full border border-ink px-3 py-1.5 text-sm ${onlyDrop ? "bg-cinnabar text-paper" : "bg-paper text-ink"}`}
            >
              仅看个人到手降幅超 200 元
            </button>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-[1240px] w-full text-sm">
              <thead>
                <tr className="text-left text-ink">
                  {["脱敏姓名", "部门", "原基数", "原公积金基数", "上年月均工资", "核定新社保基数", "核定新公积金基数", "状态", "公司月增本", "个人月实发变动", "追溯补扣额"].map((title) => (
                    <th key={title} className="py-2 pr-3 font-medium">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-ink">
                      {result.rows.length === 0
                        ? "还没有人员。点「加载40人调基演示数据」或「导入上年度工资表」。"
                        : "当前筛选下没有人。取消筛选即可看到全部人员。"}
                    </td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr
                      key={row.employee.id}
                      className="cursor-pointer border-t border-ink hover:bg-amber"
                      onClick={() => setDetailId(row.employee.id)}
                    >
                      <td className="py-2 pr-3">{row.employee.name}</td>
                      <td className="py-2 pr-3">{row.employee.department}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatNumber(row.employee.oldSiBase)}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatNumber(row.employee.oldHfBase)}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatNumber(row.employee.avgWage)}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatNumber(row.newSiBase)}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatNumber(row.newHfBase)}</td>
                      <td className="py-2 pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${badgeClass(row.badge)}`}>{row.badge}</span>
                      </td>
                      <td className={`py-2 pr-3 tabular-nums ${row.erDeltaCents > 0 ? "text-cinnabar" : ""}`}>{formatSignedYuan(row.erDeltaCents)}</td>
                      <td className={`py-2 pr-3 tabular-nums ${row.netPayDeltaCents < 0 ? "text-cinnabar" : "text-jade"}`}>
                        {formatSignedYuan(row.netPayDeltaCents)}
                      </td>
                      <td className="py-2 tabular-nums">{formatSignedYuan(row.retroEeCents)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 py-4 text-xs leading-5 text-ink">
        著作权人：李维天。测算只在本机浏览器完成，供企业内部沟通。正式申报以参保地人社、医保和公积金核定为准。
      </footer>

      <GuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
      <ConfigDialog
        open={configOpen}
        rules={rules}
        onClose={() => setConfigOpen(false)}
        onConfirm={(next) => {
          setRules(next);
          const saved = saveRules(next);
          setConfigOpen(false);
          setNotice(saved ? "城市基数与比例已生效，全员已重算。" : "规则已用于本次计算，但没能写入本机。");
        }}
      />
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={(people) => {
          setEmployees(people);
          setUsingDemo(false);
          if (!savePeople(people)) setNotice("人员已导入并完成重算，但没能写入本机，刷新后会回到演示数据。");
          else setNotice(`已导入 ${people.length} 人，并按当前城市规则重算。`);
          setImportOpen(false);
        }}
      />
      <Modal open={detail != null} title={detail ? `缴纳拆解 · ${detail.employee.name}` : "缴纳拆解"} onClose={() => setDetailId(null)} wide>
        {detail ? (
          <div className="space-y-3 text-sm">
            <p>
              {detail.employee.department} · {explainKind(detail.chartKind)}社保为{kindLabel(detail.siKind)}，公积金为{kindLabel(detail.hfKind)}。
            </p>
            <p>
              公司月增本 {formatSignedYuan(detail.erDeltaCents)}，个人月实发变动 {formatSignedYuan(detail.netPayDeltaCents)}，追溯补扣额 {formatSignedYuan(detail.retroEeCents)}，企业追溯补缴 {formatSignedYuan(detail.retroErCents)}。
            </p>
            <div className="overflow-x-auto">
              <table className="min-w-[720px] w-full">
                <thead>
                  <tr className="text-left text-ink">
                    <th className="py-1 pr-2 font-medium">险种</th>
                    <th className="py-1 pr-2 font-medium">原基数</th>
                    <th className="py-1 pr-2 font-medium">新基数</th>
                    <th className="py-1 pr-2 font-medium">企业调基前</th>
                    <th className="py-1 pr-2 font-medium">企业调基后</th>
                    <th className="py-1 pr-2 font-medium">个人调基前</th>
                    <th className="py-1 font-medium">个人调基后</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.lines.map((item) => (
                    <tr key={item.key} className="border-t border-ink">
                      <td className="py-1 pr-2">{item.label}</td>
                      <td className="py-1 pr-2 tabular-nums">{formatNumber(item.oldBase)}</td>
                      <td className="py-1 pr-2 tabular-nums">{formatNumber(item.newBase)}</td>
                      <td className="py-1 pr-2 tabular-nums">{formatYuan(item.oldErCents)}</td>
                      <td className="py-1 pr-2 tabular-nums">{formatYuan(item.newErCents)}</td>
                      <td className="py-1 pr-2 tabular-nums">{formatYuan(item.oldEeCents)}</td>
                      <td className="py-1 tabular-nums">{formatYuan(item.newEeCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
