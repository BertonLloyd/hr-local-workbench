import { useEffect, useRef } from "react";
import { BTN_SUMMARY } from "../content/copy";
import type { Summary } from "../lib/summary";
import { Button } from "./ui/button";

const ORDER = ["bloat", "officers", "overload", "advice"] as const;

function fitPanel(panel: HTMLElement, fill: boolean) {
  const top = panel.getBoundingClientRect().top;
  const available = Math.max(320, window.innerHeight - Math.max(top, 8) - 8);
  panel.style.maxHeight = `${available}px`;
  panel.style.height = fill ? `${available}px` : "";
}

export function SummaryPanel({
  summary,
  open,
  onGenerate,
  onPng,
  onExcel,
  disabled,
}: {
  summary: Summary;
  open: boolean;
  onGenerate: () => void;
  onPng: () => void;
  onExcel: () => void;
  disabled: boolean;
}) {
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const fit = () => fitPanel(panel, panel.dataset.open === "1");
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, true);
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit, true);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const top = panel.getBoundingClientRect().top;
    if (top > 12) window.scrollBy(0, top - 8);
    const timer = window.setTimeout(() => fitPanel(panel, true), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <aside
      ref={panelRef}
      data-testid="summary-panel"
      data-open={open ? "1" : "0"}
      className={`rounded-xl border border-ink/20 bg-card p-4 xl:sticky xl:top-2 ${open ? "xl:flex xl:flex-col xl:overflow-hidden" : "xl:overflow-auto"}`}
    >
      <div className="shrink-0">
        <Button
          variant={open ? "jade" : "ink"}
          aria-pressed={open}
          className="h-auto w-full whitespace-normal px-3 py-3 text-left leading-6"
          onClick={onGenerate}
        >
          {open ? "已生成老板级摘要" : BTN_SUMMARY}
        </Button>
        <div className="mt-3 grid gap-2">
          <Button variant="ghost" disabled={disabled} onClick={onPng}>
            导出高清架构图 PNG
          </Button>
          <Button variant="ghost" disabled={disabled} onClick={onExcel}>
            导出 Excel 诊断明细
          </Button>
        </div>
      </div>
      {open ? (
        <div data-testid="summary-blocks" className="mt-3 grid gap-2 xl:min-h-0 xl:flex-1 xl:grid-rows-4">
          {ORDER.map((key) => {
            const block = summary[key];
            const accent = key === "advice" ? "border-jade" : key === "officers" ? "border-amber" : "border-seal";
            return (
              <section key={key} className={`min-h-0 overflow-y-auto rounded-lg border border-ink/15 border-l-4 ${accent} bg-paper p-3`}>
                <h2 className="text-sm font-semibold">{block.title}</h2>
                <div className="mt-2 space-y-1.5 text-sm leading-6 text-ink/85">
                  {block.lines.map((line, index) => (
                    <p key={`${key}-${index}`}>{line}</p>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm leading-6 text-ink/70">摘要会按当前花名册和已生效红线写成四段，供汇报使用。</p>
      )}
    </aside>
  );
}
