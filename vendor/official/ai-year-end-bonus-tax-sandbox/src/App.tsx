import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActionBar } from './components/ActionBar.tsx'
import { Charts } from './components/Charts.tsx'
import { EmployeeTable } from './components/EmployeeTable.tsx'
import { HandbookDialog } from './components/HandbookDialog.tsx'
import { Header } from './components/Header.tsx'
import { KpiCards } from './components/KpiCards.tsx'
import { RulesDrawer } from './components/RulesDrawer.tsx'
import { SAMPLE_100 } from './data/sample100.ts'
import { SAMPLE_25 } from './data/sample25.ts'
import { ColumnMapDialog } from './components/ColumnMapDialog.tsx'
import { applyColumnMap, buildOptimizedWorkbook, buildTemplateWorkbook, describeImport, previewPayrollSheet, workbookBytes, type SheetPreview } from './lib/excel.ts'
import { downloadBytes, downloadText } from './lib/download.ts'
import { formatYuan } from './lib/format.ts'
import {
  canOptimize,
  createRoster,
  displayOrder,
  resetRoster,
  rowPlan,
  setLocked,
  summarize,
  updateBonus,
  optimizeRoster,
  type PersonRecord,
} from './lib/payroll.ts'
import { DISCLAIMER, importRules, loadRules, saveRules, sanitizeRules, type TaxRules } from './lib/rules.ts'
import type { PlanView } from './lib/tax.ts'
import { hostBoot, hostPublish } from './lib/hrHost.ts'
import type { EmployeeInput } from './lib/payroll.ts'

type Notice = { tone: 'ok' | 'warn' | 'err'; text: string }

const GUIDE_KEY = 'nianzhongjiang-first-guide'

function guideDismissed(): boolean {
  try {
    return localStorage.getItem(GUIDE_KEY) === 'closed'
  } catch {
    return false
  }
}

function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

export default function App() {
  const [people, setPeople] = useState<PersonRecord[]>(() => {
    const seeded = hostBoot<EmployeeInput[]>('inputs')
    return createRoster(seeded ?? SAMPLE_25)
  })
  const [applied, setApplied] = useState<Record<string, PlanView>>({})
  const [rules, setRules] = useState<TaxRules>(() => loadRules())
  const [rulesOpen, setRulesOpen] = useState(false)
  const [handbookOpen, setHandbookOpen] = useState(false)
  const [importPreview, setImportPreview] = useState<SheetPreview | null>(null)
  const [showGuide, setShowGuide] = useState(() => !guideDismissed())
  const [notice, setNotice] = useState<Notice | null>(null)
  const rulesFileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [optimizedOnce, setOptimizedOnce] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const summary = useMemo(() => summarize(people, applied, rules), [people, applied, rules])
  useEffect(() => {
    hostPublish({
      people: people.map((person) => ({
        id: person.id,
        name: person.name,
        originBonus: person.originBonus,
        bonus: person.bonus,
      })),
    })
  }, [people])
  const runnable = canOptimize(people, rules)

  const replacePeople = useCallback((next: PersonRecord[], message: Notice) => {
    setPeople(next)
    setApplied({})
    setOptimizedOnce(false)
    setNotice(message)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const ingest = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase()
      if (!/\.(xlsx|xls|csv)$/.test(lower)) {
        setNotice({ tone: 'err', text: '请上传 Excel 工资表（.xlsx）或 csv 表格。' })
        return
      }
      try {
        const buffer = await file.arrayBuffer()
        const preview = previewPayrollSheet(buffer)
        if (!preview || preview.matrix.length < 2) {
          setNotice({ tone: 'err', text: '没有读到工资表。请确认表里有表头和至少一位员工。' })
          return
        }
        setImportPreview(preview)
      } catch {
        setNotice({ tone: 'err', text: '无法读取该文件，请确认它是未加密的工资表。' })
      }
    },
    [replacePeople],
  )

  useEffect(() => {
    let depth = 0
    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth += 1
      setDragging(true)
    }
    const onOver = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault()
    }
    const onLeave = () => {
      depth -= 1
      if (depth <= 0) {
        depth = 0
        setDragging(false)
      }
    }
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      depth = 0
      setDragging(false)
      const file = event.dataTransfer?.files?.[0]
      if (file) void ingest(file)
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [ingest])

  function changeRules(next: TaxRules) {
    const clean = sanitizeRules(next)
    setRules(clean)
    saveRules(clean)
    setApplied({})
    setOptimizedOnce(false)
  }

  function onOptimize() {
    const result = optimizeRoster(people, applied, rules)
    setPeople(result.people)
    setApplied(result.applied)
    setOptimizedOnce(true)
    setNotice({ tone: 'ok', text: '已按建议调整年终奖和计税方式。' })
  }

  function dismissGuide() {
    setShowGuide(false)
    try {
      localStorage.setItem(GUIDE_KEY, 'closed')
    } catch {
      // 浏览器不允许保存时，本次关闭即可。
    }
  }

  function exportRulesFile() {
    downloadText(JSON.stringify(sanitizeRules(rules), null, 2), '年终奖测算规则.json')
    setNotice({ tone: 'ok', text: '已导出规则文件。把它发给同事，或拷到另一台电脑后再导入。' })
  }

  function importRulesFile(file: File) {
    void file
      .text()
      .then((text) => {
        const next = importRules(JSON.parse(text) as unknown)
        changeRules(next)
        setNotice({ tone: 'ok', text: '已导入规则，本公司口径已对齐。' })
      })
      .catch(() => {
        setNotice({ tone: 'err', text: '这个规则文件读不了，请确认是从本工具导出的。' })
      })
  }

  function onExport() {
    const rows = displayOrder(people, rules).map((person) => ({
      person,
      plan: rowPlan(person, applied[person.id], rules),
    }))
    try {
      downloadBytes(workbookBytes(buildOptimizedWorkbook(rows, rules)), '年终奖优化方案.xlsx')
      setNotice({ tone: 'ok', text: '已导出优化后方案，文件保存在本机。' })
    } catch {
      setNotice({ tone: 'err', text: '导出失败，请稍后重试。' })
    }
  }

  const missingPrecise =
    rules.mode === 'precise' && summary.missingPreciseCount > 0
      ? `精确模式下有 ${summary.missingPreciseCount} 人缺少年应发工资，已改用年度剩余应纳税所得额预估。`
      : null

  return (
    <div className="min-h-screen">
      <Header
        onLoadHundred={() =>
          replacePeople(createRoster(SAMPLE_100), {
            tone: 'ok',
            text: '已切换为 100 人演示名单。盲区人数、无效多缴和可省税额都按这份名单重新计算。',
          })
        }
        onImport={() => fileRef.current?.click()}
        onExport={onExport}
        onOpenHandbook={() => setHandbookOpen(true)}
      />
      {showGuide ? (
        <div className="flex items-center justify-between gap-3 bg-[#e7eef6] px-3 py-2 text-[13px] leading-snug text-navy">
          <p>首次使用？点右上角 📖 查看3分钟手册。页面已载入 25 人演示，也可点 加载100人演示数据。</p>
          <button type="button" className="shrink-0 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-navy" onClick={dismissGuide}>
            关闭
          </button>
        </div>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void ingest(file)
        }}
      />
      {summary.overBudget !== null && rules.budgetLimit !== null ? (
        <div className="bg-crimson px-4 py-3 text-center text-[16px] font-bold leading-snug text-white" role="alert">
          拟发年终奖总额已超过公司年终奖总预算红线 {formatYuan(rules.budgetLimit)}，超出 {formatYuan(summary.overBudget)}。
        </div>
      ) : null}
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-3 py-4 min-[900px]:px-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            className="rounded-xl border border-navy/20 bg-white px-3 py-2 text-[14px] font-semibold text-navy"
            onClick={() => setRulesOpen(true)}
          >
            ⚙️ 规则配置
          </button>
          <p className="text-[13px] text-mist">{rules.mode === 'quick' ? '快捷模式' : '精确模式'}</p>
        </div>
        {notice ? (
          <p
            className={
              notice.tone === 'err'
                ? 'rounded-xl bg-[#fff1f1] px-3 py-2 text-[13px] leading-relaxed text-crimson'
                : notice.tone === 'warn'
                  ? 'rounded-xl bg-[#fff8e8] px-3 py-2 text-[13px] leading-relaxed text-[#8a5a12]'
                  : 'rounded-xl bg-[#eef8f3] px-3 py-2 text-[13px] leading-relaxed text-jade'
            }
          >
            {notice.text}
          </p>
        ) : null}
        {missingPrecise ? (
          <p className="rounded-xl bg-[#fff8e8] px-3 py-2 text-[13px] leading-relaxed text-[#8a5a12]">{missingPrecise}</p>
        ) : null}
        <KpiCards summary={summary} realized={optimizedOnce && !runnable} />
        <ActionBar
          summary={summary}
          rules={rules}
          canRun={runnable}
          realized={optimizedOnce}
          onOptimize={onOptimize}
          onReset={() => {
            setPeople(resetRoster(people))
            setApplied({})
            setOptimizedOnce(false)
            setNotice({ tone: 'ok', text: '已恢复到本次加载的原始方案。' })
          }}
        />
        <EmployeeTable
          people={people}
          applied={applied}
          rules={rules}
          onBonus={(id, bonus) => {
            setPeople((current) => updateBonus(current, id, bonus))
            setApplied((current) => {
              if (!(id in current)) return current
              const next = { ...current }
              delete next[id]
              return next
            })
            setOptimizedOnce(false)
          }}
          onLock={(id, locked) => {
            setPeople((current) => setLocked(current, id, locked))
            setApplied((current) => {
              if (!(id in current)) return current
              const next = { ...current }
              delete next[id]
              return next
            })
          }}
        />
        <Charts people={people} applied={applied} rules={rules} />
        <footer className="pb-6 text-center text-[12px] leading-relaxed text-mist">
          {DISCLAIMER}。默认税率执行至 2027 年底，不能替代税务机关的核定或专业判断。测算只在本机浏览器内完成。
        </footer>
      </main>
      <input
        ref={rulesFileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) importRulesFile(file)
        }}
      />
      <RulesDrawer
        open={rulesOpen}
        rules={rules}
        onClose={() => setRulesOpen(false)}
        onChange={changeRules}
        onExportRules={exportRulesFile}
        onImportRules={() => rulesFileRef.current?.click()}
      />
      {importPreview ? (
        <ColumnMapDialog
          preview={importPreview}
          onCancel={() => setImportPreview(null)}
          onConfirm={(mapping) => {
            const parsed = applyColumnMap(importPreview, mapping)
            const message = describeImport(parsed)
            setImportPreview(null)
            if (parsed.people.length === 0) {
              setNotice(message)
              return
            }
            replacePeople(createRoster(parsed.people), message)
          }}
        />
      ) : null}
      {handbookOpen ? (
        <HandbookDialog
          onClose={() => setHandbookOpen(false)}
          onOpenRules={() => {
            setHandbookOpen(false)
            setRulesOpen(true)
          }}
          onDownloadTemplate={() => downloadBytes(workbookBytes(buildTemplateWorkbook()), '年终奖工资表模板.xlsx')}
          onExportRules={exportRulesFile}
          onImportRules={() => rulesFileRef.current?.click()}
        />
      ) : null}
      {dragging ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy/80 px-6 text-center text-white">
          <div>
            <p className="text-[28px] font-bold">松开以导入工资表</p>
            <p className="mt-2 text-[14px] leading-relaxed text-white/80">
              表头需包含姓名、部门、岗位、月薪、年度剩余应纳税所得额预估、拟发年终奖。精确模式还可包含年应发工资、年度个人社保公积金、专项附加扣除和年度已预缴个税。
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
