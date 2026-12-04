import { useMemo, useState } from "react";
import { LABELS } from "../content/copy";
import {
  applyMapping,
  FIELD_DEFS,
  parseResumeText,
  readSpreadsheet,
  rowsForPreview,
  suggestMapping,
  type ColumnMapping,
} from "../engine/parse";
import type { Resume } from "../engine/types";

type SheetState = {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
  mapping: ColumnMapping;
};

type TextState = {
  resumes: Resume[];
  errors: string[];
  warnings: string[];
};

async function readBuffer(file: File): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}

export function ImportDialog({
  onClose,
  onDownloadTemplate,
  onImported,
  onMessage,
}: {
  onClose: () => void;
  onDownloadTemplate: () => void;
  onImported: (resumes: Resume[], warnings: string[]) => void;
  onMessage: (message: string) => void;
}) {
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [texts, setTexts] = useState<TextState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previewRows = useMemo(() => rowsForPreview(sheet?.rows ?? []), [sheet]);

  async function takeFiles(files: File[]) {
    setError("");
    if (files.length === 0) return;
    const txt = files.filter((file) => file.name.toLowerCase().endsWith(".txt"));
    const tables = files.filter((file) => /\.(xlsx|xls|csv)$/i.test(file.name));
    if (txt.length > 0 && tables.length > 0) {
      setError("请一次只上传一种：表格，或纯文本简历。");
      return;
    }
    if (txt.length === 0 && tables.length === 0) {
      setError("只支持 .xlsx、.csv 或 .txt。");
      return;
    }
    setBusy(true);
    try {
      if (txt.length > 0) {
        const resumes: Resume[] = [];
        const errors: string[] = [];
        const warnings: string[] = [];
        for (const file of txt) {
          const parsed = parseResumeText(await file.text(), file.name);
          if (parsed.resume) resumes.push(parsed.resume);
          if (parsed.error) errors.push(parsed.error);
          if (parsed.warning) warnings.push(parsed.warning);
        }
        setTexts({ resumes, errors, warnings });
        setSheet(null);
        return;
      }
      const file = tables[0];
      if (!file) return;
      if (tables.length > 1) onMessage("一次只读取第一份表格，其余文件请稍后再传。");
      const read = readSpreadsheet(await readBuffer(file));
      if (read.headers.length === 0 || read.rows.length === 0) {
        setError("这份表格是空的，或只有表头没有数据。");
        return;
      }
      setSheet({
        fileName: file.name,
        headers: read.headers,
        rows: read.rows,
        mapping: suggestMapping(read.headers),
      });
      setTexts(null);
    } catch {
      setError("文件没有读出来，请确认它没有损坏，并且是 Excel 或 CSV。");
    } finally {
      setBusy(false);
    }
  }

  function confirmSheet() {
    if (!sheet) return;
    const missing = FIELD_DEFS.filter((field) => field.required && !sheet.mapping[field.key]);
    if (missing.length > 0) {
      setError(`请先对应必填列：${missing.map((field) => field.label).join("、")}。`);
      return;
    }
    const imported = applyMapping(sheet.rows, sheet.mapping);
    if (imported.resumes.length === 0) {
      setError(imported.errors.join(" ") || "没有可导入的行。");
      return;
    }
    onImported(imported.resumes, [...imported.warnings, ...imported.errors]);
    onMessage(`已导入 ${imported.resumes.length} 人。${imported.errors.length ? `有 ${imported.errors.length} 行未导入。` : ""}`);
    onClose();
  }

  function confirmTexts() {
    if (!texts || texts.resumes.length === 0) {
      setError(texts?.errors.join(" ") || "没有解析出简历。");
      return;
    }
    onImported(texts.resumes, [...texts.warnings, ...texts.errors]);
    onMessage(`已导入 ${texts.resumes.length} 份文本简历。`);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/35 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={sheet ? "智能列映射" : LABELS.importResumes}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-card shadow-xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold">{sheet ? "智能列映射" : texts ? "确认导入文本简历" : LABELS.importResumes}</h2>
            <p className="text-xs text-muted">{LABELS.privacy}</p>
          </div>
          <button type="button" className="whitespace-nowrap text-sm" onClick={onClose}>
            关闭
          </button>
        </header>
        <div className="overflow-y-auto px-4 py-4">
          {!sheet && !texts ? (
            <div className="space-y-3">
              <button type="button" className="rounded-lg border border-navy px-3 py-2 text-sm" onClick={onDownloadTemplate}>
                {LABELS.downloadTemplate}
              </button>
              <label
                className="block cursor-pointer rounded-2xl border border-dashed border-navy/30 bg-paper px-4 py-8 text-center"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  void takeFiles(Array.from(event.dataTransfer.files));
                }}
              >
                <span className="block text-sm">把 Excel、CSV 或若干份 TXT 简历拖到这里</span>
                <span className="mt-1 block text-xs text-muted">也可以点此选择文件。日期用 2020-03，金额不要带单位。</span>
                <input
                  className="sr-only"
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt,text/plain"
                  multiple
                  onChange={(event) => {
                    void takeFiles(Array.from(event.target.files ?? []));
                    event.target.value = "";
                  }}
                />
              </label>
              {busy ? <p className="text-sm">正在读取文件…</p> : null}
            </div>
          ) : null}

          {sheet ? (
            <div className="space-y-3">
              <p className="text-sm">
                {sheet.fileName} 共 {previewRows.length} 行，下面全部列出。请把您的列对应到标准字段。
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {FIELD_DEFS.map((field) => (
                  <label key={field.key} className="text-sm">
                    <span className="mb-1 block text-muted">
                      {field.label}
                      {field.required ? "（必填）" : "（选填）"}
                    </span>
                    <select
                      className="w-full rounded-lg border border-line bg-white px-2 py-2"
                      value={sheet.mapping[field.key] ?? ""}
                      onChange={(event) => {
                        const value = event.target.value || null;
                        setSheet({ ...sheet, mapping: { ...sheet.mapping, [field.key]: value } });
                      }}
                    >
                      <option value="">不导入这一列</option>
                      {sheet.headers.map((header) => (
                        <option key={header} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <div className="max-h-80 overflow-auto rounded-xl border border-line" data-preview-count={previewRows.length}>
                <table className="min-w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-paper">
                    <tr>
                      <th className="px-2 py-2 whitespace-nowrap">行</th>
                      {sheet.headers.map((header) => (
                        <th key={header} className="px-2 py-2 whitespace-nowrap font-medium">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, index) => (
                      <tr key={`${row[sheet.mapping.name ?? ""] ?? "row"}-${index}`} className="border-t border-line">
                        <td className="px-2 py-1 whitespace-nowrap">{index + 1}</td>
                        {sheet.headers.map((header) => (
                          <td key={header} className="max-w-56 px-2 py-1 align-top">
                            {row[header]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="rounded-lg bg-navy px-3 py-2 text-sm text-white" onClick={confirmSheet}>
                  确认导入这 {previewRows.length} 行
                </button>
                <button type="button" className="rounded-lg border border-line px-3 py-2 text-sm" onClick={() => setSheet(null)}>
                  返回
                </button>
              </div>
            </div>
          ) : null}

          {texts ? (
            <div className="space-y-3 text-sm">
              <p>已解析 {texts.resumes.length} 份，下面全部列出。</p>
              <ul className="space-y-2">
                {texts.resumes.map((resume) => (
                  <li key={resume.id} className="rounded-xl border border-line px-3 py-2">
                    <span className="font-medium">{resume.name}</span>
                    <span className="text-muted">
                      {" "}
                      · {resume.education} · 期望月薪 {resume.expectedSalary ?? "未填"} 元 · {resume.stints.length} 段经历
                    </span>
                  </li>
                ))}
              </ul>
              {texts.errors.map((item) => (
                <p key={item} className="text-signal-red">
                  {item}
                </p>
              ))}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="rounded-lg bg-navy px-3 py-2 text-white" onClick={confirmTexts}>
                  确认导入这 {texts.resumes.length} 份
                </button>
                <button type="button" className="rounded-lg border border-line px-3 py-2" onClick={() => setTexts(null)}>
                  返回
                </button>
              </div>
            </div>
          ) : null}
          {error ? <p className="mt-3 text-sm text-signal-red">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}
