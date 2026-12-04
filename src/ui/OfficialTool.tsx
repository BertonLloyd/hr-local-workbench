import { useMemo, useRef, useState } from "react";
import { unusedLeavePay } from "../domain/chains";
import { annualLeave } from "../domain/phase3";
import { listOnJob } from "../domain/queries";
import type { MasterData } from "../domain/types";
import type { WorkspaceStore } from "../store/store";
import { bootPayload, eventsFromSnapshot } from "../embed/masterBridge";
import { Button, SelectField } from "./widgets";

const pages = import.meta.glob("../embedded/html/*.html", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

function htmlFor(id: string): string | null {
  const key = Object.keys(pages).find((item) => item.endsWith(`/${id}.html`));
  return key ? pages[key] : null;
}

function withBoot(html: string, boot: Record<string, unknown> | null, mode: "demo" | "real"): string {
  const script = `<script>window.__HR_MODE=${JSON.stringify(mode)};window.__HR_BOOT=${JSON.stringify(boot ?? {}).replace(/</g, "\\u003c")};</script>`;
  if (html.includes("<head>")) return html.replace("<head>", `<head>${script}`);
  return script + html;
}

export function OfficialTool({
  tool,
  master,
  store,
  mode,
  asOf,
  run,
}: {
  tool: string;
  master: MasterData;
  store: WorkspaceStore;
  mode: "demo" | "real";
  asOf: string;
  run: (work: () => Promise<string | void>) => Promise<void>;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(true);
  const [tick, setTick] = useState(0);
  const [focusEmpId, setFocusEmpId] = useState("");
  const [linkCandidateId, setLinkCandidateId] = useState("");
  const html = htmlFor(tool);
  const people = listOnJob(master);
  const focus = focusEmpId ? people.find((item) => item.emp_id === focusEmpId) : people[0];
  const leaveDays = focus ? (annualLeave(focus, master, Number(asOf.slice(0, 4))).remaining ?? 0) : 0;
  const srcDoc = useMemo(() => {
    if (!html) return "";
    return withBoot(html, loaded ? bootPayload(tool, master, asOf, tool === "severance" ? focusEmpId : null) : null, mode);
  }, [html, loaded, tool, master, asOf, mode, tick, focusEmpId]);

  if (!html) {
    return <p className="rounded-2xl bg-white p-4 text-sm text-[#1E3A5F]">这个工具的页面还没有装进工作台。</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-card">
        <Button onClick={() => {
          setLoaded(true);
          setTick((value) => value + 1);
        }}>从主数据载入</Button>
        <Button variant="amber" onClick={() => void run(async () => {
          const win = frame.current?.contentWindow as (Window & { __HR_SNAPSHOT?: Record<string, unknown> }) | null;
          const snapshot = win?.__HR_SNAPSHOT ? { ...win.__HR_SNAPSHOT } : null;
          if (!snapshot) throw new Error("还没有可写回的结果。请先在工具里完成测算。");
          if ((tool === "offer" || tool === "scorecard") && linkCandidateId) snapshot.candidateId = linkCandidateId;
          const events = eventsFromSnapshot(tool, master, snapshot, asOf.slice(0, 7));
          if (!events.length) throw new Error("这次结果没有需要写回主数据的内容。");
          let last = "";
          for (const event of events) {
            const result = await store.commitDraft(event);
            last = result.message;
          }
          return events.length === 1 ? last : `已确认 ${events.length} 条写回。${last}`;
        })}>确认并写回主数据</Button>
        <Button variant="ghost" onClick={() => { setLoaded(false); setTick((value) => value + 1); }}>看工具自带演示</Button>
        <p className="text-xs leading-5 text-[#1E3A5F]/70">打开时已从主数据载入。只有点确认才会改主数据。试算不改已锁定账期。岗位评分卡仍用它自己的岗位库。指定候选人编号后，评分和录用结论才按编号写回。待入职不进入在职、考勤和体检名单。</p>
      </div>
      {tool === "severance" && focus ? (
        <div className="rounded-2xl bg-white p-3 text-sm leading-6 text-[#1E3A5F] shadow-card">
          <SelectField label="测算对象" value={focusEmpId} onChange={(event) => { setFocusEmpId(event.target.value); setTick((value) => value + 1); }}>
            <option value="">默认第一人 {people[0] ? `${people[0].name} ${people[0].emp_id}` : ""}</option>
            {people.map((item) => <option key={item.emp_id} value={item.emp_id}>{item.name} {item.emp_id}</option>)}
          </SelectField>
          <p className="mt-2">当前自动带出 {focus.name} {focus.emp_id}。未休年假 {leaveDays} 天，折算额 {unusedLeavePay(focus.monthly_salary, leaveDays).toFixed(2)} 元（月薪÷21.75×天数×200%）。近 12 个月均薪用已锁定应发，上月实发用已锁定实发；没有锁定月份时才用花名册月薪。调基不改这个均薪。培训违约金不进入补偿基数。</p>
          {focus.protection.pregnancy || focus.protection.medical_period ? <p className="text-[#D94343]">此人带有保护标记，载入后应出现禁止解除红线。不会自动办理解除。</p> : null}
        </div>
      ) : null}
      {(tool === "offer" || tool === "scorecard") ? (
        <div className="rounded-2xl bg-white p-3 text-sm shadow-card">
          <SelectField label="写回的候选人编号" value={linkCandidateId} onChange={(event) => setLinkCandidateId(event.target.value)}>
            <option value="">不指定。确认时不按姓名新建人员</option>
            {master.candidates.filter((item) => !item.emp_id).map((item) => (
              <option key={item.candidate_id} value={item.candidate_id}>{item.candidate_id} {item.name}</option>
            ))}
          </SelectField>
        </div>
      ) : null}
      {tool === "efficiency" ? (
        <p className="rounded-2xl bg-white p-3 text-sm leading-6 text-[#1E3A5F] shadow-card">打开时按当前花名册、已锁定工资、专项培训费和招聘需求重新载入。人效计算公式没有改。</p>
      ) : null}
      {tool === "bonus" ? (
        <p className="rounded-2xl bg-white p-3 text-sm leading-6 text-[#1E3A5F] shadow-card">累计应纳税所得额从已锁定工资自动带出。没有锁定月份时才暂用月薪乘发薪月数。这不是汇算清缴，也不写成预扣与汇算没有差异。</p>
      ) : null}
      {tool === "sibase" ? (
        <p className="rounded-2xl bg-white p-3 text-sm leading-6 text-[#1E3A5F] shadow-card">多城示例已从花名册的参保城市带入，费率仍是占位，不是真实核定。确认调基只改申报基数，不改经济补偿的月均应发。</p>
      ) : null}
      <iframe title="已接入工具" ref={frame} className="h-[78vh] w-full rounded-2xl border border-[#1E3A5F]/15 bg-white" srcDoc={srcDoc} />
    </div>
  );
}
