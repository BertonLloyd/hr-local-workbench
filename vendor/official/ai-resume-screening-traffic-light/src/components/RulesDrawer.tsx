import { useRef } from "react";
import { LABELS } from "../content/copy";
import type { AppConfig, Education, JobProfile, ScoringRules } from "../engine/types";
import { adjustWeight, sumWeights, type WeightKey } from "../engine/weights";
import { KeywordField, NumberField, TextCommit } from "./Fields";

const EDUCATIONS: Education[] = ["高中", "中专", "大专", "本科", "硕士", "博士"];
const WEIGHTS: Array<{ key: WeightKey; label: string }> = [
  { key: "skill", label: "专业技能" },
  { key: "industry", label: "行业经验" },
  { key: "stability", label: "岗位稳定性" },
  { key: "salary", label: "薪资匹配度" },
  { key: "potential", label: "成长潜力" },
];

function blankJob(): JobProfile {
  return {
    id: `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: "新岗位",
    educationMin: "本科",
    minYears: 3,
    salaryMin: 10000,
    salaryMax: 20000,
    mustKeywords: [],
    bonusKeywords: [],
    vetoKeywords: [],
    relatedHints: [],
  };
}

export function RulesDrawer({
  draft,
  dirty,
  formKey,
  mode,
  onChange,
  onClose,
  onSave,
  onDiscard,
  onReset,
  onExport,
  onImportFile,
  onDownloadTemplate,
  onOpenImport,
  onMode,
  onMessage,
}: {
  draft: AppConfig;
  dirty: boolean;
  formKey: number;
  mode: "demo" | "real";
  onChange: (config: AppConfig) => void;
  onClose: () => void;
  onSave: () => void;
  onDiscard: () => void;
  onReset: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onDownloadTemplate: () => void;
  onOpenImport: () => void;
  onMode: (mode: "demo" | "real") => void;
  onMessage: (message: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const rules = draft.rules;
  const bandYellowEnd = Math.max(rules.yellowMin, rules.greenMin - 1);

  function patchRules(patch: Partial<ScoringRules>) {
    onChange({ ...draft, rules: { ...draft.rules, ...patch } });
  }

  function patchJob(id: string, patch: Partial<JobProfile>) {
    onChange({
      ...draft,
      jobs: draft.jobs.map((job) => (job.id === id ? { ...job, ...patch } : job)),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={LABELS.rules}
        className="flex h-full w-full max-w-2xl flex-col bg-card shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold">{LABELS.rules}</h2>
            <p className="text-xs text-muted">{dirty ? "草稿已改，下方名单已按草稿重算，尚未保存为生效版本。" : "草稿与已生效规则一致。"}</p>
          </div>
          <button type="button" className="whitespace-nowrap text-sm" onClick={onClose}>
            关闭
          </button>
        </header>
        <div key={formKey} className="flex-1 space-y-6 overflow-y-auto px-4 py-4 text-sm leading-6">
          <section className="space-y-3">
            <h3 className="font-semibold">1. 演示与真实数据</h3>
            <p className="rounded-xl bg-paper px-3 py-2 text-xs">{LABELS.privacy}</p>
            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2">
                <input type="radio" name="data-mode" checked={mode === "demo"} onChange={() => onMode("demo")} />
                <span className="whitespace-nowrap">演示数据</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="data-mode" checked={mode === "real"} onChange={() => onMode("real")} />
                <span className="whitespace-nowrap">真实导入数据</span>
              </label>
            </div>
            <p className="text-muted">演示数据默认已载入 15 份脱敏简历。真实数据只留在本机，可拖入表格或批量上传 txt。</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded-lg border border-navy px-3 py-2" onClick={onDownloadTemplate}>
                {LABELS.downloadTemplate}
              </button>
              <button type="button" className="rounded-lg border border-line bg-white px-3 py-2" onClick={onOpenImport}>
                {LABELS.importResumes}
              </button>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">2. 岗位 JD</h3>
              <button
                type="button"
                className="whitespace-nowrap rounded-lg bg-navy px-3 py-1.5 text-white"
                onClick={() => {
                  const job = blankJob();
                  onChange({ ...draft, jobs: [...draft.jobs, job], activeJobId: job.id });
                }}
              >
                {LABELS.newJob}
              </button>
            </div>
            {draft.jobs.map((job) => (
              <article key={job.id} className="space-y-3 rounded-2xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="radio"
                      name="active-job"
                      checked={draft.activeJobId === job.id}
                      onChange={() => onChange({ ...draft, activeJobId: job.id })}
                    />
                    当前岗位
                  </label>
                  <button
                    type="button"
                    className="text-signal-red disabled:opacity-40"
                    disabled={draft.jobs.length <= 1}
                    onClick={() => {
                      if (draft.jobs.length <= 1) return;
                      const jobs = draft.jobs.filter((item) => item.id !== job.id);
                      onChange({
                        ...draft,
                        jobs,
                        activeJobId: draft.activeJobId === job.id ? (jobs[0]?.id ?? "") : draft.activeJobId,
                      });
                    }}
                  >
                    删除岗位
                  </button>
                </div>
                <TextCommit label="岗位名称" value={job.name} onCommit={(name) => patchJob(job.id, { name: name || "未命名岗位" })} />
                <label className="block">
                  <span className="mb-1 block text-muted">学历门槛</span>
                  <select
                    className="w-full rounded-lg border border-line bg-white px-3 py-2"
                    value={job.educationMin}
                    onChange={(event) => patchJob(job.id, { educationMin: event.target.value as Education })}
                  >
                    {EDUCATIONS.map((item) => (
                      <option key={item} value={item}>
                        {item}及以上
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <NumberField
                    label="最低相关年限"
                    kind="years"
                    suffix="年"
                    value={job.minYears}
                    onCommit={(value) => {
                      patchJob(job.id, { minYears: value });
                      return true;
                    }}
                    onInvalid={onMessage}
                  />
                  <NumberField
                    label="预算下限"
                    kind="salary"
                    suffix="元/月"
                    value={job.salaryMin}
                    onCommit={(value) => {
                      if (value > job.salaryMax) {
                        onMessage("预算下限不能高于上限。");
                        return false;
                      }
                      patchJob(job.id, { salaryMin: value });
                      return true;
                    }}
                    onInvalid={onMessage}
                  />
                  <NumberField
                    label="预算上限"
                    kind="salary"
                    suffix="元/月"
                    value={job.salaryMax}
                    onCommit={(value) => {
                      if (value < job.salaryMin) {
                        onMessage("预算上限不能低于下限。");
                        return false;
                      }
                      patchJob(job.id, { salaryMax: value });
                      return true;
                    }}
                    onInvalid={onMessage}
                  />
                </div>
                <KeywordField
                  label="核心技能必含词"
                  hint="用顿号或换行分隔。简历里要能看到这些词。"
                  value={job.mustKeywords}
                  onCommit={(mustKeywords) => patchJob(job.id, { mustKeywords })}
                />
                <KeywordField label="加分关键词" value={job.bonusKeywords} onCommit={(bonusKeywords) => patchJob(job.id, { bonusKeywords })} />
                <KeywordField
                  label="一票否决关键词"
                  hint="命中后综合分压到红灯线以下。"
                  value={job.vetoKeywords}
                  onCommit={(vetoKeywords) => patchJob(job.id, { vetoKeywords })}
                />
                <KeywordField
                  label="相关经历识别词"
                  hint="任职头衔或工作内容里出现这些词，才计入相关年限。"
                  value={job.relatedHints}
                  onCommit={(relatedHints) => patchJob(job.id, { relatedHints })}
                />
              </article>
            ))}
          </section>

          <section className="space-y-3">
            <h3 className="font-semibold">3. 五维权重与分数线</h3>
            <p className="text-muted">拖动滑块后自动补成 100%。当前合计 {sumWeights(rules.weights)}%。</p>
            {WEIGHTS.map((item) => (
              <label key={item.key} className="block">
                <span className="flex justify-between">
                  <span className="whitespace-nowrap">{item.label}</span>
                  <span className="tabular-nums">{rules.weights[item.key]}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={rules.weights[item.key]}
                  onChange={(event) => patchRules({ weights: adjustWeight(rules.weights, item.key, Number(event.target.value)) })}
                />
              </label>
            ))}
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberField
                label="绿灯最低分"
                kind="score"
                value={rules.greenMin}
                onCommit={(value) => {
                  if (value <= rules.yellowMin) {
                    onMessage("绿灯线需要高于黄灯线。");
                    return false;
                  }
                  patchRules({ greenMin: value });
                  return true;
                }}
                onInvalid={onMessage}
              />
              <NumberField
                label="黄灯最低分"
                kind="score"
                value={rules.yellowMin}
                onCommit={(value) => {
                  if (value >= rules.greenMin) {
                    onMessage("黄灯线需要低于绿灯线。");
                    return false;
                  }
                  patchRules({ yellowMin: value });
                  return true;
                }}
                onInvalid={onMessage}
              />
            </div>
            <p>
              当前切分：绿灯 ≥{rules.greenMin}，黄灯 {rules.yellowMin}–{bandYellowEnd}，红灯 &lt;{rules.yellowMin}。
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-semibold">4. 稳定性红线</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <NumberField
                label="统计年限 N"
                kind="hopYears"
                suffix="年"
                value={rules.hopYears}
                onCommit={(value) => {
                  patchRules({ hopYears: value });
                  return true;
                }}
                onInvalid={onMessage}
              />
              <NumberField
                label="跳槽超过 M 次标红"
                kind="count"
                suffix="次"
                value={rules.hopMax}
                onCommit={(value) => {
                  patchRules({ hopMax: value });
                  return true;
                }}
                onInvalid={onMessage}
              />
              <NumberField
                label="空窗超过 X 个月标黄"
                kind="months"
                suffix="个月"
                value={rules.gapMonths}
                onCommit={(value) => {
                  patchRules({ gapMonths: value });
                  return true;
                }}
                onInvalid={onMessage}
              />
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={rules.ignoreIntern}
                onChange={(event) => patchRules({ ignoreIntern: event.target.checked })}
              />
              <span>自动忽略实习/应届生经历</span>
            </label>
            <p className="text-muted">
              近 {rules.hopYears} 年入职新雇主的次数超过 {rules.hopMax} 次，记为高频跳槽并标红。相邻两段正式任职之间空窗超过 {rules.gapMonths} 个月，记为稳定性风险并标黄。打开开关后，实习和应届段不计入跳槽与空窗。
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-semibold">5. 面试题库</h3>
            <p className="text-muted">下面的题目会自动拼到每位候选人的专属 STAR 追问后面，并一并导出。</p>
            <QuestionList
              title="价值观/文化匹配题"
              items={rules.valueQuestions}
              addLabel="添加价值观题"
              onChange={(valueQuestions) => patchRules({ valueQuestions })}
            />
            <QuestionList
              title="业务深挖题模板"
              items={rules.businessQuestions}
              addLabel="添加业务深挖题"
              onChange={(businessQuestions) => patchRules({ businessQuestions })}
            />
          </section>
        </div>
        <footer className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
          <button type="button" className="rounded-lg bg-navy px-3 py-2 text-white" onClick={onSave}>
            {LABELS.saveRules}
          </button>
          <button type="button" className="rounded-lg border border-navy px-3 py-2" onClick={onDiscard}>
            {LABELS.discardDraft}
          </button>
          <button type="button" className="rounded-lg border border-line px-3 py-2" onClick={onReset}>
            {LABELS.resetRules}
          </button>
          <button type="button" className="rounded-lg border border-line px-3 py-2" onClick={onExport}>
            {LABELS.exportRules}
          </button>
          <button type="button" className="rounded-lg border border-line px-3 py-2" onClick={() => fileRef.current?.click()}>
            {LABELS.importRules}
          </button>
          <input
            ref={fileRef}
            className="sr-only"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onImportFile(file);
            }}
          />
        </footer>
      </aside>
    </div>
  );
}

function QuestionList({
  title,
  items,
  addLabel,
  onChange,
}: {
  title: string;
  items: string[];
  addLabel: string;
  onChange: (items: string[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-medium">{title}</h4>
        <button type="button" className="whitespace-nowrap text-navy" onClick={() => onChange([...items, ""])}>
          {addLabel}
        </button>
      </div>
      {items.map((item, index) => (
        <div key={`${title}-${index}`} className="flex items-start gap-2">
          <div className="flex-1">
            <TextCommit
              multiline
              value={item}
              onCommit={(value) => onChange(items.map((current, currentIndex) => (currentIndex === index ? value : current)))}
            />
          </div>
          <button type="button" className="whitespace-nowrap pt-2 text-signal-red" onClick={() => onChange(items.filter((_, currentIndex) => currentIndex !== index))}>
            删除此题
          </button>
        </div>
      ))}
    </div>
  );
}
