import { useState } from "react";
import fontHref from "../../vendor/fonts/WenQuanYiMicroHei.ttf?url";
import { DOCUMENTS, LOADED_RISK_GAPS, buildDocx, buildPdf, documentFields, documentPlainText, fieldMap, type DocField } from "../domain/documents";
import { downloadBuffer } from "../domain/excel";
import { listOnJob } from "../domain/queries";
import { canHoldTraining, trainingSummary } from "../domain/training";
import type { DocumentKind, MasterData } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { displaySalary } from "./labels";
import { Button, DateField, Field, SelectField, readDate } from "./widgets";

async function fontBytes(): Promise<Uint8Array> {
  const response = await fetch(fontHref);
  if (!response.ok) throw new Error("本机字体没有装进页面，无法生成版式文件。");
  return new Uint8Array(await response.arrayBuffer());
}

export function DocumentsPage({ master, store, run }: { master: MasterData; store: WorkspaceStore; run: (work: () => Promise<string | void>) => Promise<void> }) {
  const people = listOnJob(master);
  const [empId, setEmpId] = useState(people[0]?.emp_id ?? "");
  const [kind, setKind] = useState<DocumentKind>("offer_terms");
  const person = people.find((item) => item.emp_id === empId);
  const fields: DocField[] = person ? documentFields(master, person) : [];
  const doc = DOCUMENTS.find((item) => item.kind === kind)!;
  const preview = person ? documentPlainText(kind, fields, LOADED_RISK_GAPS) : "";
  async function archiveAndDownload(mode: "docx" | "pdf") {
    if (!person) return;
    await run(async () => {
      const result = await store.commitDraft({
        event_type: "document_save",
        status: "confirmed",
        source: "document-kit",
        emp_id: person.emp_id,
        payload: {
          emp_id: person.emp_id,
          doc_kind: kind,
          title: doc.title,
          fields: fieldMap(fields),
          missing_evidence: LOADED_RISK_GAPS.map((item) => item.label),
        },
      });
      const filename = `${doc.title}-${person.emp_id}`;
      const copy = (bytes: Uint8Array) => {
        const out = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(out).set(bytes);
        return out;
      };
      if (mode === "docx") {
        downloadBuffer(`${filename}.docx`, copy(buildDocx(kind, fields, LOADED_RISK_GAPS)), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      } else {
        downloadBuffer(`${filename}.pdf`, copy(await buildPdf(kind, fields, LOADED_RISK_GAPS, await fontBytes())), "application/pdf");
      }
      return result.message;
    });
  }
  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">文书套打</h2>
        <p className="mt-1 text-sm leading-6">按工号套用花名册。缺的项目写「未填」。下载文书稿是办公软件可打开的文书，下载版式文件用于打印留存。生成稿不会办理解除，也不会清掉保护标记。离职风控台载入后，情形仍停在试用期不符合录用条件，当前检出的缺失项是下面这一条。</p>
        <SelectField label="人员" value={empId} onChange={(event) => setEmpId(event.target.value)}>
          {people.map((item) => <option key={item.emp_id} value={item.emp_id}>{item.name} {item.emp_id}</option>)}
        </SelectField>
        <div className="mt-3 flex flex-wrap gap-2">
          {DOCUMENTS.map((item) => (
            <Button key={item.kind} variant={kind === item.kind ? "primary" : "ghost"} onClick={() => setKind(item.kind)}>{item.title}</Button>
          ))}
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {LOADED_RISK_GAPS.map((item) => <li key={item.id} className="text-[#D94343]">缺失：{item.label}。{item.remedy}</li>)}
          {doc.attachments.map((item) => <li key={item}>本份文书待核对：{item}</li>)}
        </ul>
        {person?.protection.pregnancy || person?.protection.maternity || person?.protection.lactation || person?.protection.paternity || person?.protection.parental || person?.protection.medical_period ? (
          <p className="mt-2 text-sm text-[#D94343]">此人带有保护标记。协议稿可以生成，但不会自动解除。</p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void archiveAndDownload("docx")}>下载文书稿</Button>
          <Button variant="ghost" onClick={() => void archiveAndDownload("pdf")}>下载版式文件</Button>
        </div>
        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-[#F8F6F1] p-3 text-sm leading-6 text-[#1E3A5F]">{preview || "请选择人员。"}</pre>
      </section>
    </div>
  );
}

export function TrainingPage({ master, store, asOf, run }: { master: MasterData; store: WorkspaceStore; asOf: string; run: (work: () => Promise<string | void>) => Promise<void> }) {
  const people = listOnJob(master).filter((item) => canHoldTraining(item));
  const [empId, setEmpId] = useState("E00008");
  const [asOfDate, setAsOfDate] = useState(asOf);
  const person = people.find((item) => item.emp_id === empId) ?? people[0];
  const summary = person ? trainingSummary(master, person.emp_id, asOfDate) : null;
  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-semibold text-[#1E3A5F]">培训服务期</h2>
        <p className="mt-1 text-sm leading-6">只登记用人单位出资的专项培训。服务期按自然日分摊，测算日当天算已经履行。违约金上限等于费用乘以尚未履行天数再除以服务期总天数。普通入职培训不在这里计算，也不会自动扣款或解除。</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <SelectField label="人员" value={person?.emp_id ?? ""} onChange={(event) => setEmpId(event.target.value)}>
            {people.map((item) => <option key={item.emp_id} value={item.emp_id}>{item.name} {item.emp_id}</option>)}
          </SelectField>
          <Field label="测算日（年-月-日）" value={asOfDate} onChange={(event) => setAsOfDate(event.target.value)} />
        </div>
        {summary ? (
          <div className="mt-3 text-sm leading-6">
            <p>合计剩余 {summary.remainingDays} 天，违约金上限 {summary.cap.toFixed(2)} 元。月薪仍是 {person ? displaySalary(person.monthly_salary, person.status) : "—"}，这里不改工资。</p>
            {summary.lines.length === 0 ? <p>还没有专项培训。</p> : summary.lines.map((line) => (
              <p key={line.record.training_id}>{line.record.title}：费用 {line.record.fee.toFixed(2)} 元，服务期 {line.record.service_start} 至 {line.record.service_end}，共 {line.totalDays} 天，已履行 {line.servedDays} 天，剩余 {line.remainingDays} 天，上限 {line.cap.toFixed(2)} 元。</p>
            ))}
          </div>
        ) : null}
        <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await store.commitDraft({
              event_type: "training_save",
              status: "confirmed",
              source: "training-ledger",
              emp_id: person?.emp_id,
              payload: {
                emp_id: person?.emp_id,
                title: String(data.get("title") ?? ""),
                fee: Number(data.get("fee")),
                kind: "special",
                signed_on: readDate(data, "signed_on", "签订日期"),
                train_start: readDate(data, "train_start", "培训开始"),
                train_end: readDate(data, "train_end", "培训结束"),
                service_start: readDate(data, "service_start", "服务期开始"),
                service_end: readDate(data, "service_end", "服务期结束"),
              },
            });
            return result.message;
          });
        }}>
          <Field label="培训名称" name="title" />
          <Field label="实际支付费用（元）" name="fee" />
          <DateField label="签订日期" name="signed_on" />
          <DateField label="培训开始" name="train_start" />
          <DateField label="培训结束" name="train_end" />
          <DateField label="服务期开始" name="service_start" />
          <DateField label="服务期结束" name="service_end" />
          <div className="md:col-span-2"><Button type="submit">登记专项培训</Button></div>
        </form>
      </section>
    </div>
  );
}
