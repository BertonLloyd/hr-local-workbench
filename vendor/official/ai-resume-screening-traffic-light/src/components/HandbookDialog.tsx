import { useState } from "react";
import { FAQ, FIELD_GUIDE, HANDBOOK_TABS, LABELS } from "../content/copy";

export function HandbookDialog({
  onClose,
  onLoadDemo,
  onDownloadTemplate,
  onOpenImport,
}: {
  onClose: () => void;
  onLoadDemo: () => void;
  onDownloadTemplate: () => void;
  onOpenImport: () => void;
}) {
  const [tab, setTab] = useState<(typeof HANDBOOK_TABS)[number]>("3步上手");

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/35 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={LABELS.handbookTitle}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-card shadow-xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold">{LABELS.handbookTitle}</h2>
            <p className="text-xs text-muted">演示数据均为虚构脱敏，用来熟悉界面。</p>
          </div>
          <button type="button" className="whitespace-nowrap rounded-lg px-2 py-1 text-sm" onClick={onClose}>
            关闭
          </button>
        </header>
        <div className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2">
          {HANDBOOK_TABS.map((item) => (
            <button
              key={item}
              type="button"
              className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${tab === item ? "bg-navy text-white" : "bg-paper text-navy"}`}
              onClick={() => setTab(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="overflow-y-auto px-4 py-4 text-sm leading-7">
          {tab === "3步上手" ? (
            <ol className="space-y-4">
              <li>
                <p className="font-semibold">第 1 步 · 先看演示</p>
                <p>
                  点「{LABELS.loadDemo}」熟悉界面。打开页面时，这 15 份脱敏简历默认已经载入，可直接看红绿灯；如果您导入过其他数据，再点一次就能回到内置演示。
                </p>
                <button type="button" className="mt-2 rounded-lg bg-navy px-3 py-1.5 text-white" onClick={onLoadDemo}>
                  {LABELS.loadDemo}
                </button>
              </li>
              <li>
                <p className="font-semibold">第 2 步 · 换成本公司数据</p>
                <p>
                  点「{LABELS.downloadTemplate}」，填入本公司数据后，用「{LABELS.importResumes}」上传。表头和模板不一样时，会弹出「智能列映射」。也可以一次拖入多份 .txt 简历。
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="rounded-lg border border-navy px-3 py-1.5" onClick={onDownloadTemplate}>
                    {LABELS.downloadTemplate}
                  </button>
                  <button type="button" className="rounded-lg border border-line bg-white px-3 py-1.5" onClick={onOpenImport}>
                    {LABELS.importResumes}
                  </button>
                </div>
              </li>
              <li>
                <p className="font-semibold">第 3 步 · 导出或保存</p>
                <p>
                  在卡片上勾选「{LABELS.addPool}」，再点「{LABELS.exportList}」，得到含综合匹配分、风险点和定制面试题的 Excel。规则调整后，到「{LABELS.rules}」里保存或导出给同事。
                </p>
              </li>
            </ol>
          ) : null}
          {tab === "模板与字段说明" ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 pr-3 font-medium">列名</th>
                    <th className="py-2 pr-3 font-medium">是否必填</th>
                    <th className="py-2 pr-3 font-medium">格式示例</th>
                    <th className="py-2 font-medium">说明</th>
                  </tr>
                </thead>
                <tbody>
                  {FIELD_GUIDE.map((row) => (
                    <tr key={row.name} className="border-b border-line/80 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap">{row.name}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{row.required}</td>
                      <td className="py-2 pr-3">{row.example}</td>
                      <td className="py-2">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {tab === "自定义本公司规则" ? (
            <div className="space-y-3">
              <p>
                点右上角「{LABELS.rules}」。可以改学历、年限、薪资预算、必含词、一票否决词、五维权重、绿黄红分数线，以及「N 年内跳槽超过 M 次标红」「单段空窗超 X 个月标黄」。
              </p>
              <p>改完后，下方候选人会按草稿立刻重算。点「{LABELS.saveRules}」后，这份规则成为已生效版本，并写在本机。</p>
              <p>
                如果改到一半不想要，点「{LABELS.discardDraft}」，草稿会立刻回到当前已生效规则，不会被「{LABELS.resetRules}」直接打回出厂设置。
              </p>
              <p>
                想让同事用同一套口径，点「{LABELS.exportRules}」把文件发给对方，对方在同一位置点「{LABELS.importRules}」。
              </p>
            </div>
          ) : null}
          {tab === "常见问题 FAQ" ? (
            <div className="space-y-4">
              {FAQ.map((item) => (
                <section key={item.q}>
                  <h3 className="font-semibold">{item.q}</h3>
                  <p>{item.a}</p>
                </section>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
