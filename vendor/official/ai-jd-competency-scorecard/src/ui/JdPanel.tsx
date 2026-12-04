import { complianceBadge, scanText, type ComplianceHit } from "../domain/compliance";
import type { Position, Qualification } from "../domain/types";
import { rebalanceDisplayed, weightSum } from "../domain/weights";
import { PrimaryButton, TextField } from "./primitives";

function hitsOf(text: string, enabled: boolean): ComplianceHit[] {
  return enabled ? scanText(text) : [];
}

function QualGrid({
  title,
  value,
  enabled,
  onChange,
}: {
  title: string;
  value: Qualification;
  enabled: boolean;
  onChange: (next: Qualification) => void;
}) {
  const fields: { key: keyof Qualification; label: string }[] = [
    { key: "education", label: "学历" },
    { key: "years", label: "年限" },
    { key: "skill", label: "专业技能" },
    { key: "industry", label: "行业背景" },
  ];
  return (
    <div className="rounded-xl border border-line bg-paper p-3">
      <h3 className="mb-3 font-semibold text-navy">{title}</h3>
      <div className="space-y-3">
        {fields.map((field) => (
          <TextField
            key={field.key}
            label={field.label}
            value={value[field.key]}
            multiline
            hits={hitsOf(value[field.key], enabled)}
            onChange={(next) => onChange({ ...value, [field.key]: next })}
          />
        ))}
      </div>
    </div>
  );
}

export function JdPanel({
  position,
  complianceOn,
  onCompliance,
  onChange,
  onRestore,
}: {
  position: Position;
  complianceOn: boolean;
  onCompliance: (value: boolean) => void;
  onChange: (mutator: (position: Position) => Position) => void;
  onRestore: () => void;
}) {
  const texts = [
    position.title,
    position.reportTo,
    position.span,
    position.decision,
    position.value,
    position.workScope,
    position.outputHeadline,
    ...position.duties.flatMap((duty) => [duty.name, duty.deliverable]),
    ...Object.values(position.hard),
    ...Object.values(position.plus),
  ];
  const badge = complianceBadge(complianceOn ? texts.flatMap((text) => scanText(text)) : []);
  const dutyTotal = weightSum(position.duties.map((duty) => duty.weight));

  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-emerald">模块一</p>
          <h2 className="text-xl font-semibold">结构化岗位说明书</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-sm ${badge.ok ? "bg-emerald/10 text-emerald" : "bg-alert/10 text-alert"}`}>
            {badge.text}
          </span>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={complianceOn} onChange={(event) => onCompliance(event.target.checked)} />
            合规校验
          </label>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-line bg-paper p-4">
        <h3 className="font-semibold">岗位基本信息卡</h3>
        <p className="mt-1 text-sm text-navy/80">所属序列与职级：{position.trackName} · {position.levelLadder} · {position.levelCode}</p>
        <div className="mt-3 grid gap-3">
          <TextField label="岗位名称" value={position.title} hits={hitsOf(position.title, complianceOn)} onChange={(title) => onChange((item) => ({ ...item, title }))} />
          <TextField label="汇报对象" value={position.reportTo} hits={hitsOf(position.reportTo, complianceOn)} onChange={(reportTo) => onChange((item) => ({ ...item, reportTo }))} />
          <TextField label="管辖范围" value={position.span} multiline hits={hitsOf(position.span, complianceOn)} onChange={(span) => onChange((item) => ({ ...item, span }))} />
          <TextField label="核心价值一句话定位" value={position.value} multiline hits={hitsOf(position.value, complianceOn)} onChange={(value) => onChange((item) => ({ ...item, value }))} />
          <TextField label="决策权限" value={position.decision} multiline hits={hitsOf(position.decision, complianceOn)} onChange={(decision) => onChange((item) => ({ ...item, decision }))} />
          <TextField label="工作范围" value={position.workScope} multiline hits={hitsOf(position.workScope, complianceOn)} onChange={(workScope) => onChange((item) => ({ ...item, workScope }))} />
          <TextField label="核心产出" value={position.outputHeadline} multiline hits={hitsOf(position.outputHeadline, complianceOn)} onChange={(outputHeadline) => onChange((item) => ({ ...item, outputHeadline }))} />
        </div>
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">权责边界与核心职责</h3>
          <span className={`rounded-full px-3 py-1 text-sm ${dutyTotal === 100 ? "bg-emerald/10 text-emerald" : "bg-amber/15 text-amber"}`}>
            合计 {dutyTotal}%{dutyTotal === 100 ? "" : "，正式说明书应为 100%"}
          </span>
        </div>
        <p className="mt-1 text-sm text-navy/75">每条职责写清可量化的交付物和产出标准。占比按百分比填写，合计 100%。</p>
        <div className="mt-3 space-y-3">
          {position.duties.map((duty, index) => (
            <div key={duty.id} className="rounded-xl border border-line p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                <TextField
                  label={`职责 ${index + 1}`}
                  value={duty.name}
                  hits={hitsOf(duty.name, complianceOn)}
                  onChange={(name) =>
                    onChange((item) => ({
                      ...item,
                      duties: item.duties.map((row, rowIndex) => (rowIndex === index ? { ...row, name } : row)),
                    }))
                  }
                />
                <label className="block">
                  <span className="mb-1 block text-sm font-medium">占比 %</span>
                  <input
                    className="w-full rounded-lg border border-line bg-white px-3 py-2"
                    inputMode="decimal"
                    value={String(duty.weight)}
                    onChange={(event) => {
                      const weight = Number(event.target.value);
                      onChange((item) => ({
                        ...item,
                        duties: item.duties.map((row, rowIndex) =>
                          rowIndex === index ? { ...row, weight: Number.isFinite(weight) ? weight : 0 } : row,
                        ),
                      }));
                    }}
                  />
                </label>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-emerald" style={{ width: `${Math.max(0, Math.min(100, duty.weight))}%` }} />
              </div>
              <div className="mt-3">
                <TextField
                  label="交付物与产出标准"
                  value={duty.deliverable}
                  multiline
                  hits={hitsOf(duty.deliverable, complianceOn)}
                  onChange={(deliverable) =>
                    onChange((item) => ({
                      ...item,
                      duties: item.duties.map((row, rowIndex) => (rowIndex === index ? { ...row, deliverable } : row)),
                    }))
                  }
                />
              </div>
              <div className="mt-2">
                <PrimaryButton
                  tone="alert"
                  onClick={() => onChange((item) => ({ ...item, duties: item.duties.filter((_, rowIndex) => rowIndex !== index) }))}
                >
                  删除这条职责
                </PrimaryButton>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <PrimaryButton
            tone="ghost"
            onClick={() =>
              onChange((item) => ({
                ...item,
                duties: [
                  ...item.duties,
                  { id: `duty-${Date.now()}`, name: "", weight: 0, baseWeight: 0, deliverable: "", affinity: {} },
                ],
              }))
            }
          >
            添加一条职责
          </PrimaryButton>
          <PrimaryButton tone="navy" onClick={() => onChange((item) => ({ ...item, duties: rebalanceDisplayed(item.duties, item.appliedTags) }))}>
            按整数补齐到 100%
          </PrimaryButton>
        </div>
      </div>

      <div className="mt-5">
        <h3 className="font-semibold">任职资格</h3>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <QualGrid title="硬性门槛" value={position.hard} enabled={complianceOn} onChange={(hard) => onChange((item) => ({ ...item, hard }))} />
          <QualGrid title="优先加分项" value={position.plus} enabled={complianceOn} onChange={(plus) => onChange((item) => ({ ...item, plus }))} />
        </div>
      </div>
      <div className="mt-4">
        <PrimaryButton tone="ghost" onClick={onRestore}>
          恢复此岗位标准表述
        </PrimaryButton>
      </div>
    </section>
  );
}

export function PrintJd({ position }: { position: Position }) {
  const dutyTotal = weightSum(position.duties.map((duty) => duty.weight));
  return (
    <article className="print-only mx-auto max-w-3xl px-8 py-8 text-navy">
      <p className="text-sm text-emerald">标准岗位说明书(JD)</p>
      <h1 className="mt-1 text-3xl font-semibold">{position.title}</h1>
      <p className="mt-2">
        {position.trackName} · {position.levelLadder} · {position.levelCode}
      </p>
      <p className="mt-4 border-l-4 border-emerald pl-3 text-lg">{position.value}</p>
      <h2 className="mt-6 text-xl font-semibold">岗位基本信息</h2>
      <p className="mt-2">汇报对象：{position.reportTo}</p>
      <p className="mt-1">管辖范围：{position.span}</p>
      <p className="mt-1">决策权限：{position.decision}</p>
      <p className="mt-1">工作范围：{position.workScope}</p>
      <h2 className="mt-6 text-xl font-semibold">权责边界与核心职责（合计 {dutyTotal}%）</h2>
      <ol className="mt-2 list-decimal space-y-2 pl-5">
        {position.duties.map((duty) => (
          <li key={duty.id}>
            <strong>
              {duty.name}（{duty.weight}%）
            </strong>
            <div>交付物与产出标准：{duty.deliverable}</div>
          </li>
        ))}
      </ol>
      <h2 className="mt-6 text-xl font-semibold">任职资格</h2>
      <h3 className="mt-2 font-semibold">硬性门槛</h3>
      <p>学历：{position.hard.education}</p>
      <p>年限：{position.hard.years}</p>
      <p>专业技能：{position.hard.skill}</p>
      <p>行业背景：{position.hard.industry}</p>
      <h3 className="mt-3 font-semibold">优先加分项</h3>
      <p>学历：{position.plus.education}</p>
      <p>年限：{position.plus.years}</p>
      <p>专业技能：{position.plus.skill}</p>
      <p>行业背景：{position.plus.industry}</p>
      <p className="mt-6">核心产出：{position.outputHeadline}</p>
    </article>
  );
}
