import { buildJdHtml, buildJdText } from "../domain/exportJd";
import type { AppConfig, Position } from "../domain/types";
import { buildScorecardWorkbook, workbookToArray } from "../domain/workbook";
import { downloadPoster } from "./poster";
import { PrimaryButton } from "./primitives";

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function ExportBar({
  position,
  lower,
  upper,
  config,
  onStatus,
}: {
  position?: Position;
  lower?: Position;
  upper?: Position;
  config: AppConfig;
  onStatus: (message: string) => void;
}) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <h2 className="text-xl font-semibold">一键导出</h2>
      <p className="mt-1 text-sm text-navy/75">
        说明书和评分卡按当前岗位{position ? `「${position.title}」` : ""}导出。对比一页纸按正在对照的两个相邻职级导出。
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl bg-paper p-3">
          <h3 className="font-semibold">《标准岗位说明书(JD)》</h3>
          <p className="mt-1 text-sm leading-6">复制排版文本，或导出 Word。打印版可在浏览器中另存为 PDF。</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <PrimaryButton
              onClick={() => {
                if (!position) return;
                void copyText(buildJdText(position)).then((ok) => onStatus(ok ? "已复制岗位说明书。" : "复制没有成功，请再试一次。"));
              }}
            >
              复制排版文本
            </PrimaryButton>
            <PrimaryButton
              tone="navy"
              onClick={() => {
                if (!position) return;
                const blob = new Blob([buildJdHtml(position)], { type: "application/msword;charset=utf-8" });
                downloadBlob(`标准岗位说明书-${position.title}.doc`, blob);
                onStatus("已导出 Word 兼容的岗位说明书。");
              }}
            >
              导出 Word
            </PrimaryButton>
            <PrimaryButton
              tone="ghost"
              onClick={() => {
                onStatus("已打开打印窗口。在 Chrome 或 Edge 中选择「另存为 PDF」。");
                window.print();
              }}
            >
              导出打印版 PDF
            </PrimaryButton>
          </div>
        </div>
        <div className="rounded-xl bg-paper p-3">
          <h3 className="font-semibold">《面试官/晋升答辩胜任力评分卡.xlsx》</h3>
          <p className="mt-1 text-sm leading-6">表内已写好权重公式。填入 1–5 分后，加权总分和结论会自动算出。</p>
          <div className="mt-3">
            <PrimaryButton
              onClick={() => {
                if (!position) return;
                const bytes = workbookToArray(buildScorecardWorkbook(position, config));
                downloadBlob(`面试官-晋升答辩胜任力评分卡-${position.title}.xlsx`, new Blob([bytes]));
                onStatus("已导出胜任力评分卡。");
              }}
            >
              导出 Excel
            </PrimaryButton>
          </div>
        </div>
        <div className="rounded-xl bg-paper p-3">
          <h3 className="font-semibold">《职级对比一页纸.png》</h3>
          <p className="mt-1 text-sm leading-6">高清图片，可直接贴进晋升制度材料。</p>
          <div className="mt-3">
            <PrimaryButton
              tone="navy"
              onClick={() => {
                if (!lower || !upper) {
                  onStatus("请先在相邻职级阶梯对比中选好两档。");
                  return;
                }
                onStatus("正在生成职级对比一页纸，请稍候。");
                const lowerJob = lower;
                const upperJob = upper;
                window.setTimeout(() => {
                  void downloadPoster(lowerJob, upperJob)
                    .then(() => onStatus("已导出职级对比一页纸。"))
                    .catch(() => onStatus("暂时无法生成图片，请换用 Chrome 或 Edge 再试一次。"));
                }, 40);
              }}
            >
              导出 PNG
            </PrimaryButton>
          </div>
        </div>
      </div>
    </section>
  );
}
