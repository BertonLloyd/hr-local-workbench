import { useState, type ReactNode } from "react";
import { BASE_MODE_LABEL, BTN_ABANDON, BTN_SAVE_RULES } from "../content/copy.ts";
import { CALENDAR_YEAR, MONTH_LABELS, WEEKDAY_LABELS, holidayName, monthCells } from "../lib/calendar2027.ts";
import {
  applySpringPreset,
  dateKind,
  defaultRules,
  normalizeRules,
  setDateKind,
  validateRules,
  type SpringPreset,
} from "../lib/rules.ts";
import type { BaseMode, DateKind, Rules } from "../lib/types.ts";
import { Dialog } from "./ui.tsx";

export function RulesDialog({
  draft,
  effective,
  onReplaceDraft,
  onAbandon,
  onCommit,
  onClose,
}: {
  draft: Rules;
  effective: Rules;
  onReplaceDraft: (draft: Rules) => void;
  onAbandon: () => void;
  onCommit: (draft: Rules) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(2);
  const [note, setNote] = useState("修改先停在这里。点「保存并生效」后才参加计算，并记在这台浏览器里。");
  const [payDays, setPayDays] = useState(String(draft.payDays));
  const [hoursPerDay, setHoursPerDay] = useState(String(draft.hoursPerDay));
  const [ratio, setRatio] = useState(percentText(draft.sickPayRatio));
  const [minimum, setMinimum] = useState(String(draft.minimumWage));
  const [cap, setCap] = useState(String(draft.overtimeWarnHours));
  const [custom, setCustom] = useState(draft.customBase == null ? "" : String(draft.customBase));

  function syncNumbers(rules: Rules) {
    setPayDays(String(rules.payDays));
    setHoursPerDay(String(rules.hoursPerDay));
    setRatio(percentText(rules.sickPayRatio));
    setMinimum(String(rules.minimumWage));
    setCap(String(rules.overtimeWarnHours));
    setCustom(rules.customBase == null ? "" : String(rules.customBase));
  }

  function readDraft(): Rules {
    const ratioNumber = Number(ratio);
    return {
      ...draft,
      payDays: Number(payDays),
      hoursPerDay: Number(hoursPerDay),
      sickPayRatio: Number.isFinite(ratioNumber) ? (ratioNumber > 1 ? ratioNumber / 100 : ratioNumber) : Number.NaN,
      minimumWage: Number(minimum),
      overtimeWarnHours: Number(cap),
      customBase: custom.trim() === "" ? null : Number(custom),
    };
  }

  function save() {
    const next = readDraft();
    const error = validateRules(next);
    if (error) {
      setNote(error);
      return;
    }
    onCommit(next);
    setNote("已生效，并保存在这台浏览器。");
  }

  function abandon() {
    onAbandon();
    syncNumbers(effective);
    setNote("已放弃未生效修改，表单已恢复为当前生效的规则。");
  }

  function preset(kind: SpringPreset) {
    const next = applySpringPreset(readDraft(), kind);
    onReplaceDraft(next);
    syncNumbers(next);
    setMonth(2);
    setNote("春节勾选已改到草稿。尚未生效。");
  }

  function toggle(iso: string, kind: DateKind) {
    const current = dateKind(draft, iso);
    onReplaceDraft(setDateKind(readDraft(), iso, current === kind ? "normal" : kind));
  }

  const cells = monthCells(CALENDAR_YEAR, month);
  return (
    <Dialog title="考勤规则配置" titleId="rules-title" onClose={onClose} wide closeOnBackdrop={false}>
      <p className="text-sm leading-6 text-navy/80" role="status">{note}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="计薪天数" hint="默认 21.75">
          <input value={payDays} onChange={(event) => setPayDays(event.target.value)} inputMode="decimal" className="field" />
        </Field>
        <Field label="日工时" hint="默认 8 小时">
          <input value={hoursPerDay} onChange={(event) => setHoursPerDay(event.target.value)} inputMode="decimal" className="field" />
        </Field>
        <Field label="病假工资发放比例（%）" hint="默认 80，其余记入扣款">
          <input value={ratio} onChange={(event) => setRatio(event.target.value)} inputMode="decimal" className="field" />
        </Field>
        <Field label="地区月最低工资" hint="病假保底，默认 2740">
          <input value={minimum} onChange={(event) => setMinimum(event.target.value)} inputMode="decimal" className="field" />
        </Field>
        <Field label="月加班预警上限（小时）" hint="默认 36">
          <input value={cap} onChange={(event) => setCap(event.target.value)} inputMode="decimal" className="field" />
        </Field>
        <Field label="全员自定义基数" hint="只在自定义口径下使用，留空则按每人">
          <input value={custom} onChange={(event) => setCustom(event.target.value)} inputMode="decimal" className="field" />
        </Field>
      </div>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium text-navy">加班基数口径</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(BASE_MODE_LABEL) as BaseMode[]).map((mode) => (
            <label key={mode} className={`cursor-pointer rounded-full px-3 py-1.5 text-sm ${draft.baseMode === mode ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-navy/10"}`}>
              <input
                type="radio"
                name="base-mode"
                className="sr-only"
                checked={draft.baseMode === mode}
                onChange={() => onReplaceDraft({ ...readDraft(), baseMode: mode })}
              />
              {BASE_MODE_LABEL[mode]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5">
        <h3 className="text-base font-semibold">2027 年法定节假日</h3>
        <p className="mt-1 text-sm leading-6 text-navy/75">
          三薪日按 300%，可逐月勾选。春节初一至初四都能单独改。公休调休日按 200%，可与调休比较；调休工作日按工作日 150%。当前已勾选三薪 {draft.tripleDates.length} 天。
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-navy/10" onClick={() => preset("chuxi-to-chusi")}>默认：除夕至初四计三薪</button>
          <button type="button" className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-navy/10" onClick={() => preset("chuyi-to-chusi")}>只把初一至初四计三薪</button>
          <button type="button" className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-navy/10" onClick={() => preset("legal-chuxi-to-chusan")}>法定：除夕至初三计三薪</button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1">
          {MONTH_LABELS.map((label, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={month === index + 1}
              className={`rounded-full px-2.5 py-1 text-sm ${month === index + 1 ? "bg-navy text-white" : "bg-white text-navy"}`}
              onClick={() => setMonth(index + 1)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-3 overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-navy/60">
              {WEEKDAY_LABELS.map((label) => <div key={label}>{label}</div>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((cell, index) => cell ? (
                <div
                  key={cell.iso}
                  className={`rounded-lg border p-1.5 ${dateKind(draft, cell.iso) === "triple" ? "border-cinnabar bg-cinnabar/10" : dateKind(draft, cell.iso) === "rest" ? "border-amber bg-amber/10" : dateKind(draft, cell.iso) === "makeup" ? "border-navy bg-navy/5" : "border-navy/10 bg-white"}`}
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-sm font-semibold">{cell.day}</span>
                    <span className="truncate text-[10px] text-navy/60">{holidayName(cell.iso)}</span>
                  </div>
                  <div className="mt-1 space-y-0.5 text-[11px]">
                    <Check iso={cell.iso} label="三薪" kind="triple" draft={draft} onToggle={toggle} />
                    <Check iso={cell.iso} label="公休" kind="rest" draft={draft} onToggle={toggle} />
                    <Check iso={cell.iso} label="上班" kind="makeup" draft={draft} onToggle={toggle} />
                  </div>
                </div>
              ) : <div key={`empty-${index}`} />)}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="rounded-full bg-white px-3 py-2 text-sm ring-1 ring-navy/10" onClick={() => downloadJson(readDraft())}>导出 JSON</button>
        <label className="cursor-pointer rounded-full bg-white px-3 py-2 text-sm ring-1 ring-navy/10">
          导入 JSON
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void file.text().then((text) => {
                try {
                  const next = normalizeRules(JSON.parse(text) as unknown);
                  onReplaceDraft(next);
                  syncNumbers(next);
                  setNote("已读入规则文件，尚未生效。请点「保存并生效」，或点「放弃未生效修改」。");
                } catch {
                  setNote("这个规则文件读不出来，请确认是本工具导出的 JSON。");
                }
              });
            }}
          />
        </label>
        <button
          type="button"
          className="rounded-full bg-white px-3 py-2 text-sm ring-1 ring-navy/10"
          onClick={() => {
            const next = defaultRules();
            onReplaceDraft(next);
            syncNumbers(next);
            setNote("已填回出厂默认，尚未生效。要启用请点「保存并生效」。");
          }}
        >
          恢复默认
        </button>
      </div>
      <div className="sticky bottom-0 mt-4 flex flex-wrap gap-2 border-t border-navy/10 bg-paper py-3">
        <button type="button" className="rounded-full bg-jade px-4 py-2 text-sm font-medium text-white" onClick={save}>{BTN_SAVE_RULES}</button>
        <button type="button" className="rounded-full bg-white px-4 py-2 text-sm ring-1 ring-navy/10" onClick={abandon}>{BTN_ABANDON}</button>
      </div>
    </Dialog>
  );
}

function percentText(ratio: number): string {
  return String(Math.round(ratio * 1000) / 10);
}

function downloadJson(rules: Rules) {
  const blob = new Blob([JSON.stringify(rules, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "考勤规则.json";
  link.click();
  URL.revokeObjectURL(url);
}

function Field({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <label className="block rounded-2xl bg-white p-3 ring-1 ring-navy/5">
      <span className="text-sm font-medium">{label}</span>
      <span className="mt-0.5 block text-xs text-navy/55">{hint}</span>
      <span className="mt-2 block [&_.field]:w-full [&_.field]:rounded-xl [&_.field]:border [&_.field]:border-navy/15 [&_.field]:bg-paper [&_.field]:px-3 [&_.field]:py-2">{children}</span>
    </label>
  );
}

function Check({
  iso,
  label,
  kind,
  draft,
  onToggle,
}: {
  iso: string;
  kind: DateKind;
  label: string;
  draft: Rules;
  onToggle: (iso: string, kind: DateKind) => void;
}) {
  const checked = dateKind(draft, iso) === kind;
  return (
    <label className="flex items-center gap-1">
      <input type="checkbox" checked={checked} onChange={() => onToggle(iso, kind)} />
      {label}
    </label>
  );
}
