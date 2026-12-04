import { useEffect, useMemo, useState } from "react";
import {
  BATCH_FIELDS,
  draftEvidence,
  draftToEmployee,
  emptyMapping,
  filterDrafts,
  guessMapping,
  mapAllRows,
  scenarioLabel,
  type BatchDraft,
  type ColumnMapping,
  type MappedPreviewRow,
} from "../engine/batch";
import { calculate } from "../engine/calculate";
import { emptyExposure } from "../engine/exposure";
import { CASES } from "../engine/cases";
import { formatYuan, savedPhrase, sumYuan } from "../engine/money";
import { SCENARIOS } from "../engine/scenarios";
import { findCity } from "../engine/rules";
import type { Rules, ScenarioId } from "../engine/types";
import { downloadTemplate, readMatrix } from "../export/files";
import { CityPicker } from "./CityPicker";
import { NumericField } from "./NumericField";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Input } from "./ui";

function newId() {
  return `row-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function fromPreset(id: "A" | "B" | "C"): BatchDraft {
  const preset = CASES[id];
  const notice = preset.evidence.notice_30 === true;
  const requiredOk = Object.entries(preset.evidence)
    .filter(([key]) => key !== "notice_30")
    .every(([, value]) => value);
  return {
    id: newId(),
    name: preset.employee.name,
    cityId: preset.employee.cityId,
    hireDate: preset.employee.hireDate,
    leaveDate: preset.employee.leaveDate,
    avgWage: preset.employee.avgWage,
    lastMonthPay: preset.employee.lastMonthPay,
    monthlySalary: preset.employee.monthlySalary,
    unusedLeaveDays: preset.employee.unusedLeaveDays,
    scenarioId: preset.scenarioId,
    contractSigned: preset.employee.contractSigned,
    notice30: notice,
    evidenceComplete: requiredOk,
    protectedFlags: { ...preset.protectedFlags },
  };
}

export function BatchWorkbench({ rules, importFile, onConsumedImport }: { rules: Rules; importFile: File | null; onConsumedImport: () => void }) {
  const [rows, setRows] = useState<BatchDraft[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [headers, setHeaders] = useState<string[]>([]);
  const [matrix, setMatrix] = useState<unknown[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping());
  const [message, setMessage] = useState("还没有人员。可以下载模板，或载入三条脱敏演示案例。");

  useEffect(() => {
    if (!importFile) return;
    let cancelled = false;
    void readMatrix(importFile)
      .then((parsed) => {
        if (cancelled) return;
        setHeaders(parsed.headers);
        setMatrix(parsed.rows);
        setMapping(guessMapping(parsed.headers));
        setOpen(true);
        setMessage(`已读到 ${parsed.rows.length} 行，请先核对栏目对应。预览会列出全部行。`);
      })
      .catch(() => {
        if (!cancelled) setMessage("这个文件打不开。请使用下载的标准模板，或另存为 xlsx 后再试。");
      })
      .finally(() => {
        if (!cancelled) onConsumedImport();
      });
    return () => {
      cancelled = true;
    };
  }, [importFile, onConsumedImport]);

  const preview = useMemo(() => mapAllRows(matrix, headers, mapping, rules), [matrix, headers, mapping, rules]);
  const visible = filterDrafts(rows, query, (cityId) => findCity(rules, cityId).name);

  const summary = useMemo(() => {
    const results = rows.map((row) =>
      calculate({
        employee: draftToEmployee(row),
        scenarioId: row.scenarioId,
        evidence: draftEvidence(row),
        protectedFlags: row.protectedFlags,
        exposure: emptyExposure(),
        city: findCity(rules, row.cityId),
        payDays: rules.payDays,
        unionIsRedLine: rules.unionIsRedLine,
        negotiateLowExtra: rules.negotiateLowExtra,
        negotiateHighExtra: rules.negotiateHighExtra,
      }),
    );
    const ok = results.filter((item) => item.ok);
    return {
      results,
      risk: sumYuan(ok.map((item) => (item.ok ? item.risk.total : 0))),
      compliant: sumYuan(ok.map((item) => (item.ok ? item.compliant.total : 0))),
      saved: sumYuan(ok.map((item) => (item.ok ? item.saved : 0))),
      danger: ok.filter((item) => item.ok && item.illegal).length,
    };
  }, [rows, rules]);

  function patch(id: string, partial: Partial<BatchDraft>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...partial } : row)));
  }

  function confirmImport() {
    const accepted = preview.flatMap((row) => (row.draft ? [{ ...row.draft, id: newId() }] : []));
    const rejected = preview.filter((row) => row.error);
    setRows((current) => [...current, ...accepted]);
    setOpen(false);
    setMessage(
      rejected.length
        ? `已加入 ${accepted.length} 人。第 ${rejected.map((row) => row.rowNumber).join("、")} 行有问题，没有加入，预览里仍能看到原因。`
        : `已加入 ${accepted.length} 人。`,
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => downloadTemplate(rules)}>📥 下载标准 Excel 模板</Button>
          <Button
            variant="outline"
            onClick={() => {
              setRows([fromPreset("A"), fromPreset("B"), fromPreset("C")]);
              setMessage("已载入案例甲、案例乙、案例丙。金额与单人页的三条演示案例同一套规则。");
            }}
          >
            载入三条演示案例
          </Button>
          <Button variant="ghost" onClick={() => setRows([])}>
            清空列表
          </Button>
        </div>
        <p className="mt-3 text-sm leading-6 text-[#5c6b7e]">{message}</p>
        <label className="mt-3 block max-w-sm">
          <span className="mb-1 block text-sm text-[#1E3A5F]">在当前列表中查找</span>
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="按代号、城市或情形查找" />
        </label>
        <p className="mt-1 text-xs text-[#6d6256]">查找只影响下面表格显示哪些人，不会把人从列表里删掉，上面的合计仍按全部人员计算。</p>
      </section>

      <section className="grid gap-3 md:grid-cols-4">
        <Summary label="全部人数" value={String(rows.length)} />
        <Summary label="其中违法解除风险" value={String(summary.danger)} />
        <Summary label="仲裁敞口合计" value={formatYuan(summary.risk)} />
        <Summary label="可止损合计" value={savedPhrase(summary.saved)} />
      </section>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#d9d0c3] bg-white px-4 py-10 text-center text-sm text-[#6d6256]">
          列表是空的。下载模板填好后，用右上角「批量导入测算表」选文件。
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#e4dccf] bg-white shadow-card">
          <table className="min-w-[1100px] w-full border-collapse text-sm">
            <thead className="bg-[#F8F6F1] text-left text-[#1E3A5F]">
              <tr>
                {["代号", "城市", "情形", "仲裁敞口", "合规成本", "可止损", "操作"].map((title) => (
                  <th key={title} className="px-3 py-2 font-medium">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const index = rows.findIndex((item) => item.id === row.id);
                const result = summary.results[index];
                return (
                  <tr key={row.id} className="border-t border-[#efe8dc] align-top">
                    <td className="px-3 py-2">
                      <Input value={row.name} onChange={(event) => patch(row.id, { name: event.target.value })} aria-label="员工代号" />
                      <div className="mt-2 grid gap-2">
                        <NumericField label="平均工资" value={row.avgWage} onCommit={(avgWage) => patch(row.id, { avgWage })} />
                        <NumericField label="上月实发" value={row.lastMonthPay} onCommit={(lastMonthPay) => patch(row.id, { lastMonthPay })} />
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <CityPicker cities={rules.cities} value={row.cityId} onChange={(cityId) => patch(row.id, { cityId })} />
                      <label className="mt-2 block text-xs text-[#6d6256]">
                        入职
                        <Input type="date" value={row.hireDate} onChange={(event) => patch(row.id, { hireDate: event.target.value })} />
                      </label>
                      <label className="mt-2 block text-xs text-[#6d6256]">
                        离职
                        <Input type="date" value={row.leaveDate} onChange={(event) => patch(row.id, { leaveDate: event.target.value })} />
                      </label>
                    </td>
                    <td className="px-3 py-2">
                      <select
                        className="h-10 w-full rounded-lg border border-[#d9d0c3] px-2"
                        value={row.scenarioId}
                        onChange={(event) => patch(row.id, { scenarioId: event.target.value as ScenarioId })}
                      >
                        {SCENARIOS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                      <label className="mt-2 flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={row.contractSigned} onChange={(event) => patch(row.id, { contractSigned: event.target.checked })} />
                        已签合同
                      </label>
                      <label className="mt-1 flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={row.notice30} onChange={(event) => patch(row.id, { notice30: event.target.checked })} />
                        已提前 30 日书面通知
                      </label>
                      <label className="mt-1 flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={row.evidenceComplete} onChange={(event) => patch(row.id, { evidenceComplete: event.target.checked })} />
                        关键证据齐全
                      </label>
                    </td>
                    <td className="tabular px-3 py-2 text-[#D94343]">{result?.ok ? formatYuan(result.risk.total) : "—"}</td>
                    <td className="tabular px-3 py-2 text-[#1F8A5B]">{result?.ok ? formatYuan(result.compliant.total) : "—"}</td>
                    <td className="tabular px-3 py-2">{result?.ok ? savedPhrase(result.saved) : result && !result.ok ? result.message : "—"}</td>
                    <td className="px-3 py-2">
                      <Button variant="ghost" onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}>
                        移除
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visible.length === 0 ? <p className="px-4 py-6 text-sm text-[#6d6256]">没有符合查找条件的人。清空查找框后，原来的人都还在。</p> : null}
        </div>
      )}
      <p className="text-xs text-[#6d6256]">合规成本合计 {formatYuan(summary.compliant)}。关键证据不齐时，按该情形的必备材料缺失升为 2N。</p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent wide>
          <DialogTitle>智能列映射</DialogTitle>
          <DialogDescription>把表格里的列对应到测算栏目。下面列出本次文件的全部 {preview.length} 行，不是抽样。</DialogDescription>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BATCH_FIELDS.map((field) => (
              <label key={field.key} className="text-xs text-[#1E3A5F]">
                {field.label}
                {field.required ? "（需要）" : ""}
                <select
                  className="mt-1 h-10 w-full rounded-lg border border-[#d9d0c3] bg-white px-2 text-sm"
                  value={mapping[field.key]}
                  onChange={(event) => setMapping({ ...mapping, [field.key]: event.target.value })}
                >
                  <option value="">不对应</option>
                  {headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="mt-4 max-h-[45vh] overflow-auto rounded-xl border border-[#e4dccf]">
            <table className="min-w-full border-collapse text-xs">
              <thead className="bg-[#F8F6F1] text-left">
                <tr>
                  <th className="px-2 py-2">行</th>
                  <th className="px-2 py-2">代号</th>
                  <th className="px-2 py-2">情形</th>
                  <th className="px-2 py-2">平均工资</th>
                  <th className="px-2 py-2">结果</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row) => (
                  <PreviewLine key={row.rowNumber} row={row} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={confirmImport}>把能识别的行加入测算</Button>
            <Button variant="outline" onClick={() => setOpen(false)}>
              先不加入
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PreviewLine({ row }: { row: MappedPreviewRow }) {
  return (
    <tr className="border-t border-[#efe8dc]">
      <td className="px-2 py-2">{row.rowNumber}</td>
      <td className="px-2 py-2">{row.draft?.name ?? "—"}</td>
      <td className="px-2 py-2">{row.draft ? scenarioLabel(row.draft.scenarioId) : "—"}</td>
      <td className="tabular px-2 py-2">{row.draft ? formatYuan(row.draft.avgWage) : "—"}</td>
      <td className={`px-2 py-2 ${row.error ? "text-[#D94343]" : "text-[#1F8A5B]"}`}>{row.error || "可以加入"}</td>
    </tr>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
      <p className="text-xs text-[#6d6256]">{label}</p>
      <p className="tabular mt-2 text-xl font-semibold text-[#1E3A5F]">{value}</p>
    </article>
  );
}
