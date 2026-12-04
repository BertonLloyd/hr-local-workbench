import { toPng } from "html-to-image";
import { useEffect, useRef, useState } from "react";
import type { Dashboard } from "../engine/dashboard";
import { formatPercentPoint, formatYuan } from "../engine/format";
import { narrativePlainText } from "../engine/narrative";
import { resolvePeriod } from "../engine/metrics";
import { detailWorkbook } from "../engine/template";
import type { Ledger, Rules, ViewQuery } from "../engine/types";
import { COST_ITEM_LABELS } from "../engine/types";
import { copyText, downloadBlob, downloadDataUrl } from "../lib/download";

export function ExportDialog({
  open,
  board,
  ledger,
  rules,
  view,
  onClose,
  onNotice,
}: {
  open: boolean;
  board: Dashboard;
  ledger: Ledger;
  rules: Rules;
  view: ViewQuery;
  onClose: () => void;
  onNotice: (text: string) => void;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const title = `${rules.brand.companyName} · ${rules.brand.reportTitle}`;
  const included = COST_ITEM_LABELS.filter((item) => rules.costItems[item.key])
    .map((item) => item.label)
    .join("、");
  async function savePng() {
    const node = sheetRef.current;
    if (!node) return;
    setBusy(true);
    try {
      const url = await toPng(node, { pixelRatio: 2, backgroundColor: "#F8F6F1" });
      downloadDataUrl(url, "年度人效复盘.png");
      onNotice("高清图片已下载，数字与当前看板一致。");
    } catch {
      onNotice("图片没有生成，请换一个浏览器再试。摘要仍可复制。");
    } finally {
      setBusy(false);
    }
  }
  function saveDetail() {
    const period = resolvePeriod(ledger.year, view);
    const people = ledger.employees.filter(
      (employee) => view.department === "全公司" || employee.department === view.department,
    );
    const rows = people.flatMap((employee) => {
      const matched = employee.months.filter((month) => period.months.includes(month.month));
      const source = matched.length > 0 ? matched : [null];
      return source.map((month) => ({
        id: employee.id,
        name: employee.name,
        department: employee.department,
        role: employee.role,
        hireDate: employee.hireDate,
        leaveDate: employee.leaveDate ?? "",
        leaveType: employee.leaveType ?? "",
        month: month?.month ?? ("" as const),
        base: month?.base ?? 0,
        social: month?.social ?? 0,
        bonus: month?.bonus ?? 0,
        welfare: month?.welfare ?? 0,
        recruit: month?.recruit ?? 0,
        training: month?.training ?? 0,
        outsource: month?.outsource ?? 0,
        output: month?.output ?? 0,
        cycleDays: month?.cycleDays ?? ("" as const),
      }));
    });
    downloadBlob(
      detailWorkbook(ledger.year, rows),
      "年度人效明细.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    onNotice(
      ledger.source === "demo"
        ? `明细已下载，共 ${people.length} 人，表内是虚构原名。页面上仍显示脱敏称呼。`
        : `明细已下载，共 ${people.length} 人，姓名为表内原名。`,
    );
  }
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-3">
      <div className="mx-auto my-4 w-full max-w-3xl rounded-2xl bg-paper p-4 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">导出汇报图文</h2>
            <p className="text-sm text-mute">图片按当前部门和周期生成。明细表保留原名。</p>
          </div>
          <button type="button" className="biz-btn light" onClick={onClose}>
            关闭
          </button>
        </div>
        <article
          ref={sheetRef}
          className="mt-4 rounded-2xl border border-line p-5"
          style={{ background: "#F8F6F1", color: "#1E3A5F" }}
        >
          <p className="text-xs">{rules.brand.presenter || "人力资源部"}</p>
          <h3 className="mt-1 text-2xl font-semibold">{title}</h3>
          <p className="text-sm">{rules.brand.subtitle}</p>
          <p className="mt-1 text-sm">
            {board.snapshot.label} · {view.department}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(
              [
                ["人均产值提升", board.kpis.liftText],
                ["人工成本率", board.kpis.costText],
                ["主动离职率", board.kpis.turnoverText],
                ["平均招聘周期", board.kpis.cycleText],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-xl p-3" style={{ background: "#FFFCF7" }}>
                <p className="text-xs">{label}</p>
                <p className="text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          {board.kpis.turnoverSub ? <p className="mt-3 text-sm">需关注：{board.kpis.turnoverSub}</p> : null}
          {board.kpis.cycleSub ? <p className="text-sm">需关注：{board.kpis.cycleSub}</p> : null}
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {(
              [
                ["亮点", board.narrative.highlights],
                ["风险", board.narrative.risks],
                ["建议", board.narrative.suggestions],
              ] as const
            ).map(([name, items]) => (
              <div key={name}>
                <p className="text-sm font-semibold">{name}</p>
                <ol className="mt-1 list-decimal pl-4 text-sm">
                  {items.map((item) => (
                    <li key={item.text} className="wrap">
                      {item.text}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs">
            口径：{rules.turnoverBasis}。成本含：{included}。健康红线 {formatPercentPoint(rules.thresholds.laborCostRed)}。产值 {formatYuan(board.snapshot.output)}。
            {ledger.source === "demo"
              ? "本图来自脱敏台账，不附人名。"
              : "本图不附人名，明细另表保留原名。"}
            {rules.brand.footerNote}
          </p>
        </article>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="biz-btn" disabled={busy} onClick={() => void savePng()}>
            {busy ? "正在生成图片" : "下载高清图片"}
          </button>
          <button type="button" className="biz-btn light" onClick={saveDetail}>
            下载明细表
          </button>
          <button
            type="button"
            className="biz-btn light"
            onClick={() => {
              void copyText(narrativePlainText(board.narrative, title)).then((ok) =>
                onNotice(ok ? "摘要已复制。" : "复制没有成功，请直接选中摘要文字。"),
              );
            }}
          >
            复制摘要
          </button>
        </div>
      </div>
    </div>
  );
}
