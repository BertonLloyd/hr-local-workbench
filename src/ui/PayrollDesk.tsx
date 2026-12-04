import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { buildPayrollDraft, missingLockedMonths, rowsForExport, settlementGapNotes, toPayrollRows, type DeductionInput, type PayMethod, type PayrollLine } from "../domain/payroll";
import { downloadBuffer } from "../domain/excel";
import { zipStored } from "../domain/zipStore";
import type { MasterData } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { yuan } from "./labels";
import { Button, Field, SelectField } from "./widgets";

const PARTS: Array<{ key: keyof DeductionInput; label: string }> = [
  { key: "children", label: "子女教育" },
  { key: "education", label: "继续教育" },
  { key: "illness", label: "大病医疗" },
  { key: "mortgage", label: "住房贷款利息" },
  { key: "rent", label: "住房租金" },
  { key: "elder", label: "赡养老人" },
  { key: "personal_pension", label: "个人养老金" },
];

export function PayrollDesk({
  master,
  store,
  run,
}: {
  master: MasterData;
  store: WorkspaceStore;
  run: (work: () => Promise<string | void>) => Promise<void>;
}) {
  const [period, setPeriod] = useState("2026-12");
  const [entity, setEntity] = useState("");
  const [method, setMethod] = useState<PayMethod>("forward");
  const [scheduled, setScheduled] = useState(String(master.rules_global.pay_days));
  const [extrasByPeriod, setExtrasByPeriod] = useState<Record<string, Record<string, DeductionInput>>>({});
  const extras = extrasByPeriod[period] ?? {};
  const [draft, setDraft] = useState<ReturnType<typeof buildPayrollDraft> | null>(null);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const entities = master.legal_entities;
  const saved = useMemo(
    () => master.monthly_payroll.filter((row) => row.period === period && (!entity || row.legal_entity_id === entity)),
    [master, period, entity],
  );

  function collect(nextExtras = extras, nextMethod = method) {
    if (!/^\d{4}-\d{2}$/.test(period)) {
      void run(() => Promise.reject(new Error("账期请按年-月填写，例如 2026-12。")));
      return;
    }
    const days = Number(scheduled);
    setDraft(buildPayrollDraft(master, period, entity || undefined, nextExtras, {
      method: nextMethod,
      scheduledDays: Number.isFinite(days) && days > 0 ? days : master.rules_global.pay_days,
    }));
  }

  function patchExtra(empId: string, key: keyof DeductionInput, raw: string) {
    const value = raw.trim() === "" ? undefined : Number(raw);
    const next = {
      ...extras,
      [empId]: { ...extras[empId], [key]: value != null && Number.isFinite(value) ? value : undefined },
    };
    setExtrasByPeriod((current) => ({ ...current, [period]: next }));
    if (draft?.period === period) collect(next, method);
  }

  const missingMonths = /^\d{4}-\d{2}$/.test(period) ? missingLockedMonths(master, period) : [];
  const exportLines = draft ? rowsForExport(master, draft.period, entity, draft.lines) : [];

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">月度算薪账期</h2>
        <p className="mt-1 text-sm leading-6 text-[#1E3A5F]/80">
          这里做正式发薪和累计预扣。点归集时，加班费和考勤扣款从三薪核对已写回的当月考勤自动带入，申报基数从花名册带入，到期的待发项自动计入应发，不必把同一张表再导一遍。薪酬结构试算在薪酬设计沙盘里完成，不会改已锁定的月份。待入职和未填月薪不进这张表。城市费率和社平仍是示例。预扣只对已录入项目负责，不等于全年汇算清缴。
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <Field label="账期（年-月）" value={period} onChange={(event) => { setPeriod(event.target.value); setDraft(null); }} placeholder="2026-12" />
          <SelectField label="用工主体" value={entity} onChange={(event) => setEntity(event.target.value)}>
            <option value="">全部主体</option>
            {entities.map((item) => <option key={item.legal_entity_id} value={item.legal_entity_id}>{item.legal_entity_name}</option>)}
          </SelectField>
          <SelectField label="折算方式" value={method} onChange={(event) => setMethod(event.target.value as PayMethod)}>
            <option value="forward">正算法：日薪 = 月薪 / {master.rules_global.pay_days}</option>
            <option value="reverse">反算法：按本月应出勤天数扣缺勤</option>
          </SelectField>
          <Field label={method === "reverse" ? "本月应出勤天数" : "计薪天数（全局，只读）"} value={method === "reverse" ? scheduled : String(master.rules_global.pay_days)} readOnly={method !== "reverse"} onChange={(event) => setScheduled(event.target.value)} />
          <div className="md:col-span-4"><Button onClick={() => collect()}>归集并试算</Button></div>
        </div>
        <p className="mt-2 text-xs leading-5 text-[#1E3A5F]/70">
          正算法用全局计薪天数，要改请打开全局规则。反算法用上面的本月应出勤天数。缺勤和调薪都按该账期生效日分段后的月薪计算，不用以后才生效的月薪。专项附加、个人养老金和缺勤按账期分开记，换月份不会把另一个月没保存的数字带过来。
        </p>
        {missingMonths.length ? (
          <p className="mt-3 rounded-xl bg-[#D9822B]/15 px-3 py-2 text-sm leading-6 text-[#1E3A5F]">
            {period} 往前数，{missingMonths.join("、")} 还没有锁定工资。累计减除费用仍按这是第 {Number(period.slice(5, 7))} 个月计算，累计收入却只加上已锁定的月份，所以本月预扣会偏低，甚至显示 0.00 元。请先在下方补录这些月份的历史工资并锁定，再归集本月。
          </p>
        ) : null}
      </section>
      <section className="rounded-2xl border border-[#D9822B]/40 bg-[#D9822B]/10 p-4 text-sm leading-6 text-[#1E3A5F]">
        <p className="font-medium">本系统按已录入的扣除和税率做预扣，不等于全年汇算清缴。</p>
        <ul className="mt-2 list-disc pl-5">
          {settlementGapNotes().map((item) => <li key={item}>{item}</li>)}
        </ul>
      </section>
      {draft ? (
        <section className="rounded-2xl bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-[#1E3A5F]">{draft.period} 试算 {draft.lines.length} 人 · {method === "forward" ? "正算法" : "反算法"}</h3>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void run(async () => {
                const result = await store.commitDraft({
                  event_type: "payroll_batch_save",
                  status: "confirmed",
                  source: "payroll-desk",
                  payload: { rows: toPayrollRows(draft.lines) },
                });
                return result.message;
              })}>保存草稿</Button>
              <Button variant="amber" onClick={() => void run(async () => {
                const result = await store.commitDraft({
                  event_type: "payroll_lock_period",
                  status: "confirmed",
                  source: "payroll-desk",
                  payload: { period, legal_entity_id: entity || null },
                });
                return result.message;
              })}>确认锁账</Button>
              <Button variant="ghost" onClick={() => exportPack(exportLines)}>导出四张表</Button>
              <Button variant="ghost" onClick={() => exportStubs(exportLines)}>按人导出工资条</Button>
            </div>
          </div>
          {draft.locked_unchanged.length ? <p className="mt-2 text-sm text-[#1F8A5B]">已锁定、本次试算未改，导出仍会带上：{draft.locked_unchanged.join("、")}</p> : null}
          <p className="mt-2 text-xs leading-5 text-[#1E3A5F]/70">导出四张表依次是：月度工资总表、人工成本计提、银行代发报盘、个人工资条。按人导出工资条是把每个人再拆成单独文件。两种导出都包含本账期已锁定的人员。</p>
          {draft.skipped.length ? (
            <ul className="mt-2 text-sm text-[#D9822B]">
              {draft.skipped.map((item) => <li key={item.emp_id}>{item.name} {item.emp_id}：{item.reason}</li>)}
            </ul>
          ) : null}
          <div className="mt-3 overflow-auto">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="text-[#1E3A5F]/70">
                <tr>
                  <th className="py-2 pr-2">姓名</th>
                  <th className="py-2 pr-2">工号</th>
                  <th className="py-2 pr-2">折算工资</th>
                  <th className="py-2 pr-2">应发</th>
                  <th className="py-2 pr-2">累计应纳税所得额</th>
                  <th className="py-2 pr-2">本月预扣</th>
                  <th className="py-2 pr-2">实发</th>
                  <th className="py-2">工资条</th>
                </tr>
              </thead>
              <tbody>
                {draft.lines.map((line) => (
                  <tr key={line.emp_id} className="border-t border-[#1E3A5F]/10 align-top">
                    <td className="py-2 pr-2">{line.name}{line.fluctuation_flag ? " · 复核" : ""}</td>
                    <td className="py-2 pr-2 tabular">{line.emp_id}</td>
                    <td className="py-2 pr-2 tabular">{yuan(line.base_pay)}</td>
                    <td className="py-2 pr-2 tabular">{yuan(line.gross_pay)}</td>
                    <td className="py-2 pr-2 tabular">{yuan(line.ytd_taxable_income)}</td>
                    <td className="py-2 pr-2 tabular">{yuan(line.tax_withheld)}</td>
                    <td className={`py-2 pr-2 tabular ${line.fluctuation_flag ? "text-[#D9822B]" : ""}`}>{yuan(line.net_pay)}</td>
                    <td className="py-2"><Button variant="ghost" onClick={() => downloadStub(line)}>这一人</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 space-y-3">
            {draft.lines.map((line) => (
              <div key={`${line.emp_id}-deduction`} className="rounded-xl border border-[#1E3A5F]/10 p-3">
                <p className="text-sm font-medium text-[#1E3A5F]">{line.name} {line.emp_id} 的本月扣除</p>
                <div className="mt-2 grid gap-2 md:grid-cols-4">
                  {PARTS.map((part) => (
                    <Field
                      key={part.key}
                      label={part.label}
                      value={extras[line.emp_id]?.[part.key] ?? ""}
                      onChange={(event) => patchExtra(line.emp_id, part.key, event.target.value)}
                    />
                  ))}
                  <Field label="额外缺勤天数" value={extras[line.emp_id]?.absence_days ?? ""} onChange={(event) => patchExtra(line.emp_id, "absence_days", event.target.value)} />
                </div>
                <p className="mt-2 text-xs leading-5 text-[#1E3A5F]/70">
                  子女教育 {yuan(line.special_children)}，继续教育 {yuan(line.special_education)}，大病医疗 {yuan(line.special_illness)}，住房贷款利息 {yuan(line.special_mortgage)}，住房租金 {yuan(line.special_rent)}，赡养老人 {yuan(line.special_elder)}。合计计入专项附加扣除 {yuan(line.special_additional)}，个人养老金 {yuan(line.personal_pension)}。
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <section className="rounded-2xl bg-white p-4 text-sm shadow-card">
        <h3 className="font-semibold text-[#1E3A5F]">补录过去 1 到 12 个月历史工资</h3>
        <p className="mt-1 leading-6 text-[#1E3A5F]/80">表头用：账期、工号、应发、实发。可选：个税、个人五险一金、用工主体编码。一次 1 到 12 个账期。确认后直接锁定，已经锁定的月份不会被盖掉。</p>
        <Button variant="ghost" className="mt-2" onClick={downloadHistoryTemplate}>下载导入模板</Button>
        <input
          className="mt-3 block text-sm"
          type="file"
          accept=".xlsx,.xls"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void file.arrayBuffer().then((buffer) => {
              const book = XLSX.read(buffer, { type: "array" });
              const sheet = book.Sheets[book.SheetNames[0]];
              const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
              setHistory(rows.map((row) => ({
                period: String(row["账期"] ?? row["期间"] ?? "").trim(),
                emp_id: String(row["工号"] ?? "").trim(),
                gross_pay: Number(row["应发"] ?? row["应发工资"] ?? 0),
                net_pay: Number(row["实发"] ?? row["实发工资"] ?? 0),
                tax_withheld: Number(row["个税"] ?? row["本月预扣"] ?? 0),
                ee_si_hf: Number(row["个人五险一金"] ?? 0),
                legal_entity_id: String(row["用工主体编码"] ?? ""),
              })));
            });
          }}
        />
        {history.length ? (
          <div className="mt-3">
            <p>读到 {history.length} 行，涉及 {[...new Set(history.map((row) => String(row.period)))].filter(Boolean).length} 个账期。</p>
            <Button className="mt-2" onClick={() => void run(async () => {
              const result = await store.commitDraft({
                event_type: "payroll_import_history",
                status: "confirmed",
                source: "payroll-desk",
                payload: { rows: history },
              });
              setHistory([]);
              return result.message;
            })}>确认导入并锁定</Button>
          </div>
        ) : null}
      </section>
      <section className="rounded-2xl bg-white p-4 text-sm shadow-card">
        <h3 className="font-semibold text-[#1E3A5F]">本账期已保存</h3>
        {saved.length === 0 ? <p className="mt-2 text-[#1E3A5F]/70">还没有保存。</p> : (
          <ul className="mt-2 space-y-1">
            {saved.map((row) => (
              <li key={row.emp_id}>{row.emp_id} · {row.status === "locked" ? "已锁定" : "草稿"} · 应发 {yuan(row.gross_pay)} · 实发 {yuan(row.net_pay)} · 专项附加 {yuan(row.special_additional ?? 0)} · 个人养老金 {yuan(row.personal_pension ?? 0)}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function downloadHistoryTemplate() {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ["账期", "工号", "应发", "实发", "个税", "个人五险一金", "用工主体编码"],
    ["2026-01", "E00001", 10000, 8000, 100, 1500, "LE-CW"],
  ]), "历史工资");
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  downloadBuffer("历史工资导入模板.xlsx", bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

function stubSheet(line: PayrollLine) {
  return XLSX.utils.aoa_to_sheet([
    ["个人电子工资条"],
    ["账期", line.period],
    ["工号", line.emp_id],
    ["姓名", line.name],
    ["用工主体", line.legal_entity_name],
    ["折算工资", line.base_pay],
    ["应发", line.gross_pay],
    ["个人五险一金", line.ee_si_hf],
    ["子女教育", line.special_children],
    ["继续教育", line.special_education],
    ["大病医疗", line.special_illness],
    ["住房贷款利息", line.special_mortgage],
    ["住房租金", line.special_rent],
    ["赡养老人", line.special_elder],
    ["专项附加扣除合计", line.special_additional],
    ["个人养老金", line.personal_pension],
    ["本月预扣个税", line.tax_withheld],
    ["累计应纳税所得额", line.ytd_taxable_income],
    ["累计已预缴", line.ytd_tax_withheld],
    ["实发", line.net_pay],
  ]);
}

function downloadStub(line: PayrollLine) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, stubSheet(line), "工资条");
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  downloadBuffer(`工资条-${line.period}-${line.emp_id}.xlsx`, bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

function exportStubs(lines: PayrollLine[]) {
  const files = lines.map((line) => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, stubSheet(line), "工资条");
    const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    return { name: `工资条-${line.period}-${line.emp_id}.xlsx`, data: new Uint8Array(bytes) };
  });
  const zip = zipStored(files);
  downloadBuffer(`个人工资条-${lines[0]?.period ?? "导出"}.zip`, zip.buffer as ArrayBuffer, "application/zip");
}

function exportPack(lines: PayrollLine[]) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(lines.map((line) => ({
    账期: line.period,
    工号: line.emp_id,
    姓名: line.name,
    用工主体: line.legal_entity_name,
    折算方式: line.pay_method === "forward" ? "正算法" : "反算法",
    折算工资: line.base_pay,
    加班: line.overtime_pay,
    扣款: line.attendance_deduction,
    待发项: line.deferred_bonus_payout,
    应发: line.gross_pay,
    个人五险一金: line.ee_si_hf,
    子女教育: line.special_children,
    继续教育: line.special_education,
    大病医疗: line.special_illness,
    住房贷款利息: line.special_mortgage,
    住房租金: line.special_rent,
    赡养老人: line.special_elder,
    专项附加扣除: line.special_additional,
    个人养老金: line.personal_pension,
    本月预扣: line.tax_withheld,
    累计应纳税所得额: line.ytd_taxable_income,
    累计已预缴: line.ytd_tax_withheld,
    实发: line.net_pay,
    复核: line.fluctuation_flag ? "是" : "否",
  }))), "月度工资总表");
  const cost = new Map<string, { name: string; gross: number; employer: number }>();
  for (const line of lines) {
    const current = cost.get(line.legal_entity_id) ?? { name: line.legal_entity_name, gross: 0, employer: 0 };
    current.gross += line.gross_pay;
    current.employer += line.employer_cost;
    cost.set(line.legal_entity_id, current);
  }
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([...cost.entries()].map(([id, row]) => ({
    用工主体编码: id,
    用工主体: row.name,
    应发合计: Math.round(row.gross * 100) / 100,
    单位五险一金: Math.round(row.employer * 100) / 100,
    人工成本合计: Math.round((row.gross + row.employer) * 100) / 100,
  }))), "人工成本计提");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(lines.map((line) => ({
    工号: line.emp_id,
    姓名: line.name,
    用工主体: line.legal_entity_name,
    实发: line.net_pay,
    账号: "未采集",
  }))), "银行代发报盘");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(lines.map((line) => ({
    工号: line.emp_id,
    姓名: line.name,
    账期: line.period,
    用工主体: line.legal_entity_name,
    应发: line.gross_pay,
    个人五险一金: line.ee_si_hf,
    专项附加扣除: line.special_additional,
    个人养老金: line.personal_pension,
    本月预扣: line.tax_withheld,
    累计应纳税所得额: line.ytd_taxable_income,
    实发: line.net_pay,
  }))), "个人工资条");
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  downloadBuffer(`工资账期-${lines[0]?.period ?? "导出"}.xlsx`, bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
