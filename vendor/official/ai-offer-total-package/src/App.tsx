import { useEffect, useMemo, useRef, useState } from 'react'
import { ColumnMapDialog } from './components/ColumnMapDialog.tsx'
import { DualCharts } from './components/DualCharts.tsx'
import { GuideBar } from './components/GuideBar.tsx'
import { KpiRow } from './components/KpiRow.tsx'
import { ManualDialog } from './components/ManualDialog.tsx'
import { RuleDrawer } from './components/RuleDrawer.tsx'
import { SchemeBoard } from './components/SchemeBoard.tsx'
import { Button, Modal, NumberField, SelectField, TextField } from './components/ui.tsx'
import { BAND_FIELDS, TEAM_FIELDS, autoMapColumns, type FieldSpec } from './domain/columns.ts'
import { CASH_WARNING, EXIT_OPTIONS, MODE_OPTIONS, PRICE_OPTIONS, UI } from './domain/copy.ts'
import { DEFAULT_CASE_ID, caseList, demoCase } from './domain/demo.ts'
import { bandsFromPreview, buildImportPreview, peopleFromPreview } from './domain/importPreview.ts'
import { bandForGrade, cloneRules, defaultRules, validateRules } from './domain/rules.ts'
import { bossSummary, candidateScript } from './domain/speech.ts'
import { STORAGE_KEY, deserializeState, serializeState, type PersistedState } from './domain/storage.ts'
import { ALL_FILTER, visibleTeam, type TeamFilter } from './domain/teamView.ts'
import type { CompanyMode, ExitMultiple, JobProfile, Person, Rules, SchemeId, SchemeInput } from './domain/types.ts'
import { formatYuan } from './domain/format.ts'
import { buildDashboard } from './domain/view.ts'
import { hostBoot, hostPublish } from './domain/hrHost.ts'
import { bandTemplate, downloadJson, downloadWorkbook, exportWorkbook, readTable, teamTemplate, type RawSheet } from './domain/workbook.ts'

interface DataState {
  caseId: string
  mode: CompanyMode
  job: JobProfile
  schemes: SchemeInput[]
  activeId: SchemeId
  team: Person[]
  appliedRules: Rules
  draftRules: Rules
  priceScenario: number
  dilution: number
  exitMultiple: ExitMultiple
  guideOpen: boolean
  restoreNote: string
}

function freshData(note = ''): DataState {
  const demo = demoCase(DEFAULT_CASE_ID)
  const rules = defaultRules()
  return {
    caseId: demo.id,
    mode: demo.mode,
    job: demo.job,
    schemes: demo.schemes,
    activeId: demo.activeId,
    team: demo.team,
    appliedRules: rules,
    draftRules: cloneRules(rules),
    priceScenario: demo.priceScenario,
    dilution: demo.dilution,
    exitMultiple: demo.exitMultiple,
    guideOpen: true,
    restoreNote: note,
  }
}

function readInitial(): DataState {
  const overlay = hostBoot<Partial<DataState>>('overlay')
  const base = readStored()
  if (!overlay) return base
  return { ...base, ...overlay, guideOpen: false, restoreNote: '已从主数据载入。' }
}

function readStored(): DataState {
  if (typeof localStorage === 'undefined') return freshData()
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return freshData()
  const saved = deserializeState(raw)
  if (!saved) return freshData('上次保存在本机的内容读不出来，已重新载入演示案例 1。')
  return {
    caseId: saved.caseId,
    mode: saved.mode,
    job: saved.job,
    schemes: saved.schemes,
    activeId: saved.schemes.some((item) => item.id === saved.activeId) ? saved.activeId : saved.schemes[0]!.id,
    team: saved.team,
    appliedRules: saved.appliedRules,
    draftRules: saved.draftRules,
    priceScenario: saved.priceScenario,
    dilution: saved.dilution,
    exitMultiple: saved.exitMultiple,
    guideOpen: !saved.guideDismissed,
    restoreNote: '',
  }
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export default function App() {
  const [data, setData] = useState(readInitial)
  useEffect(() => {
    const scheme = data.schemes.find((item) => item.id === data.activeId) ?? data.schemes[0]
    hostPublish({
      candidate: data.job.candidate,
      title: data.job.title,
      grade: data.job.grade,
      monthly: scheme?.monthly ?? 0,
      team: data.team.map((person) => ({ id: person.id, name: person.name, monthly: person.monthly })),
    })
  }, [data])
  const [manualOpen, setManualOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [caseOpen, setCaseOpen] = useState(false)
  const [speech, setSpeech] = useState<{ title: string; body: string } | null>(null)
  const [filter, setFilter] = useState<TeamFilter>({ grade: ALL_FILTER, keyword: '' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [mapKind, setMapKind] = useState<'team' | 'band' | null>(null)
  const [sheet, setSheet] = useState<RawSheet | null>(null)
  const [mapping, setMapping] = useState<Record<string, number | null>>({})
  const [importError, setImportError] = useState('')
  const [bandNote, setBandNote] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const jsonRef = useRef<HTMLInputElement>(null)
  const mapTarget = useRef<'team' | 'band'>('team')

  useEffect(() => {
    const payload: PersistedState = {
      version: 2,
      caseId: data.caseId,
      mode: data.mode,
      job: data.job,
      schemes: data.schemes,
      activeId: data.activeId,
      team: data.team,
      appliedRules: data.appliedRules,
      draftRules: data.draftRules,
      priceScenario: data.priceScenario,
      dilution: data.dilution,
      exitMultiple: data.exitMultiple,
      guideDismissed: !data.guideOpen,
    }
    localStorage.setItem(STORAGE_KEY, serializeState(payload))
  }, [data])

  const view = useMemo(
    () =>
      buildDashboard({
        mode: data.mode,
        job: data.job,
        team: data.team,
        schemes: data.schemes,
        activeId: data.activeId,
        rules: data.appliedRules,
        priceScenario: data.priceScenario,
        dilution: data.dilution,
        exitMultiple: data.exitMultiple,
      }),
    [data],
  )

  function loadCase(id: string) {
    const demo = demoCase(id)
    setData((current) => ({
      ...current,
      caseId: demo.id,
      mode: demo.mode,
      job: demo.job,
      schemes: demo.schemes,
      activeId: demo.activeId,
      team: demo.team,
      priceScenario: demo.priceScenario,
      dilution: demo.dilution,
      exitMultiple: demo.exitMultiple,
      restoreNote: '',
    }))
    setFilter({ grade: ALL_FILTER, keyword: '' })
    setEditingId(null)
    setCaseOpen(false)
  }

  function openFile(kind: 'team' | 'band') {
    mapTarget.current = kind
    fileRef.current?.click()
  }

  function onFile(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      const buffer = reader.result
      if (!(buffer instanceof ArrayBuffer)) {
        setImportError('这个文件没有读出来。')
        setSheet({ headers: [], rows: [], error: '这个文件没有读出来。' })
        setMapKind(mapTarget.current)
        return
      }
      const table = readTable(buffer, file.name)
      const fields = mapTarget.current === 'team' ? TEAM_FIELDS : BAND_FIELDS
      setSheet(table)
      setMapping(autoMapColumns(table.headers, fields))
      setImportError(table.error)
      setMapKind(mapTarget.current)
    }
    reader.readAsArrayBuffer(file)
  }

  function confirmMap() {
    if (!sheet || !mapKind) return
    const fields: FieldSpec[] = mapKind === 'team' ? TEAM_FIELDS : BAND_FIELDS
    const preview = buildImportPreview(sheet.rows, mapping, fields)
    if (mapKind === 'team') {
      const imported = peopleFromPreview(preview, () => newId('person'))
      setData((current) => ({ ...current, team: imported.people }))
    } else {
      const imported = bandsFromPreview(preview)
      setData((current) => ({ ...current, draftRules: { ...current.draftRules, bands: imported.bands } }))
      setRulesOpen(true)
    }
    setMapKind(null)
  }

  const fields = mapKind === 'band' ? BAND_FIELDS : TEAM_FIELDS
  const visible = visibleTeam(data.team, filter, editingId)
  const grades = Array.from(new Set(data.team.map((person) => person.grade)))

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold leading-snug sm:text-xl">{UI.title}</h1>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="企业模式">
              {MODE_OPTIONS.map((item) => (
                <Button key={item.id} variant={data.mode === item.id ? 'solid' : 'line'} pressed={data.mode === item.id} onClick={() => setData((current) => ({ ...current, mode: item.id }))}>
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="line" onClick={() => setCaseOpen(true)}>
              {UI.loadCase}
            </Button>
            <Button variant="line" onClick={() => openFile('team')}>
              {UI.importTeam}
            </Button>
            <Button variant="line" onClick={() => downloadWorkbook(teamTemplate(), '同岗月薪模板.xlsx')}>
              下载同岗模板
            </Button>
            <Button onClick={() => setManualOpen(true)}>{UI.manual}</Button>
            <Button variant="line" onClick={() => setRulesOpen(true)}>
              {UI.rules}
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-4 px-4 py-4">
        {data.guideOpen ? <GuideBar onDismiss={() => setData((current) => ({ ...current, guideOpen: false }))} /> : null}
        {data.restoreNote ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-alert bg-alert-soft px-4 py-3 text-sm">
            <p>{data.restoreNote}</p>
            <Button variant="line" onClick={() => setData((current) => ({ ...current, restoreNote: '' }))}>
              关闭提示
            </Button>
          </div>
        ) : null}
        {view.banner ? (
          <p data-testid="inversion-banner" className="rounded-xl border border-alert bg-alert-soft px-4 py-3 text-sm font-semibold leading-6 text-alert">
            {view.banner}
          </p>
        ) : null}
        {view.active.cashWarning ? (
          <p data-testid="cash-warning" className="rounded-xl border border-amber bg-amber-soft px-4 py-3 text-sm font-semibold leading-6 text-amber">
            {CASH_WARNING}
          </p>
        ) : null}
        <KpiRow view={view} />
        <p className="text-sm leading-6">{view.policyLine}</p>
        {bandNote ? <p className="rounded-xl border border-line bg-card px-4 py-3 text-sm leading-6">{bandNote}</p> : null}
        <SchemeBoard
          mode={data.mode}
          schemes={data.schemes}
          metrics={view.schemes}
          activeId={data.activeId}
          onActive={(id) => setData((current) => ({ ...current, activeId: id }))}
          onChange={(id, patch) =>
            setData((current) => ({
              ...current,
              schemes: current.schemes.map((item) => (item.id === id ? { ...item, ...patch } : item)),
            }))
          }
          onScript={(id) => {
            const metrics = view.schemes.find((item) => item.id === id)
            if (!metrics) return
            setSpeech({ title: UI.candidateScript, body: candidateScript(id, metrics, data.mode) })
          }}
          onBoss={(id) => {
            const metrics = view.schemes.find((item) => item.id === id)
            if (!metrics) return
            setSpeech({ title: UI.bossSummary, body: bossSummary(id, metrics) })
          }}
        />
        {data.mode === 'listed' ? (
          <section className="rounded-xl border border-line bg-card p-4">
            <h2 className="mb-2 text-base font-semibold">股价波动情景</h2>
            <p className="mb-3 text-sm leading-6">一键拖到 -30% / 基准 / +30% / +50%，重算 4 年实际可变现总包。当前为 {formatScenario(data.priceScenario)}，四年合计 {formatYuan(view.active.fourYearRealizable)} 元。</p>
            <div className="flex flex-wrap gap-2">
              {PRICE_OPTIONS.map((item) => (
                <Button key={item.label} variant={data.priceScenario === item.id ? 'solid' : 'line'} pressed={data.priceScenario === item.id} onClick={() => setData((current) => ({ ...current, priceScenario: item.id }))}>
                  {item.label}
                </Button>
              ))}
            </div>
            <input
              className="mt-3 w-full"
              type="range"
              min={0}
              max={3}
              step={1}
              value={PRICE_OPTIONS.findIndex((item) => item.id === data.priceScenario)}
              aria-label="股价波动情景"
              onChange={(event) => {
                const next = PRICE_OPTIONS[Number(event.target.value)]
                if (next) setData((current) => ({ ...current, priceScenario: next.id }))
              }}
            />
          </section>
        ) : null}
        {data.mode === 'startup' ? (
          <section className="rounded-xl border border-line bg-card p-4">
            <h2 className="mb-2 text-base font-semibold">融资稀释与退出倍数</h2>
            <p className="mb-3 text-sm leading-6">
              首年稳拿现金 {formatYuan(view.active.year1Cash)} 元，4 年期权预期净收益 {formatYuan(view.active.optionNet)} 元。净收益已扣除行权成本。
            </p>
            <label className="mb-3 block text-sm">
              <span className="whitespace-nowrap">预期稀释比例 {Math.round(data.dilution * 100)}%（建议 20%–40%）</span>
              <input
                className="mt-2 w-full"
                type="range"
                min={0}
                max={80}
                step={1}
                value={Math.min(80, Math.max(0, Math.round(data.dilution * 100)))}
                aria-label="预期稀释比例"
                onChange={(event) => setData((current) => ({ ...current, dilution: Number(event.target.value) / 100 }))}
              />
            </label>
            <div className="mb-3 max-w-xs">
              <NumberField
                label="稀释比例"
                suffix="%"
                value={Math.round(data.dilution * 1000) / 10}
                onChange={(value) => setData((current) => ({ ...current, dilution: Math.min(80, Math.max(0, value)) / 100 }))}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {EXIT_OPTIONS.map((item) => (
                <Button key={item.label} variant={data.exitMultiple === item.id ? 'solid' : 'line'} pressed={data.exitMultiple === item.id} onClick={() => setData((current) => ({ ...current, exitMultiple: item.id }))}>
                  {item.label}
                </Button>
              ))}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <NumberField label="最新轮次估值" suffix="元" value={data.job.valuation} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, valuation: value } }))} />
              <NumberField label="完全稀释总股本" suffix="股" value={data.job.fdShares} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, fdShares: value } }))} />
              <NumberField label="行权等待期(Cliff)" suffix="年" value={data.job.cliffYears} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, cliffYears: value } }))} />
              <p className="text-sm leading-6 sm:col-span-3">填 1 时第 1 年仍按曲线归属；填 2 则第 1 年股权为 0，漏掉的比例补进等待期结束的那一年。</p>
            </div>
          </section>
        ) : null}
        <DualCharts metrics={view.active} team={data.team} grade={data.job.grade} band={data.job.band} />
        <section className="rounded-xl border border-line bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">岗位与同岗月薪</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <TextField label="岗位" value={data.job.title} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, title: value } }))} />
            <TextField label="候选人" value={data.job.candidate} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, candidate: value } }))} />
            <TextField label="城市" value={data.job.city} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, city: value } }))} />
            <TextField label="职级" value={data.job.grade} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, grade: value } }))} />
            <NumberField label="P25" suffix="元/月" value={data.job.band.p25} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, band: { ...current.job.band, p25: value } } }))} />
            <NumberField label="P50" suffix="元/月" value={data.job.band.p50} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, band: { ...current.job.band, p50: value } } }))} />
            <NumberField label="P75" suffix="元/月" value={data.job.band.p75} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, band: { ...current.job.band, p75: value } } }))} />
            <NumberField label="P90" suffix="元/月" value={data.job.band.p90} onChange={(value) => setData((current) => ({ ...current, job: { ...current.job, band: { ...current.job.band, p90: value } } }))} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <SelectField
              label="职级筛选"
              value={filter.grade}
              onChange={(value) => setFilter({ ...filter, grade: value })}
              options={[{ value: ALL_FILTER, label: '全部' }, ...grades.map((item) => ({ value: item, label: item }))]}
            />
            <TextField label="查找" value={filter.keyword} onChange={(value) => setFilter({ ...filter, keyword: value })} />
          </div>
          <p className="my-2 text-sm">显示 {visible.length} 行，名单共 {data.team.length} 人。筛选不改变倒挂人数。</p>
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr>
                  {['姓名', '职级', '月薪', '操作'].map((label) => (
                    <th key={label} className="whitespace-nowrap border-b border-line px-2 py-2 text-left">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((person) => (
                  <tr
                    key={person.id}
                    onFocusCapture={() => setEditingId(person.id)}
                    onBlurCapture={(event) => {
                      const next = event.relatedTarget
                      if (!(next instanceof Node) || !event.currentTarget.contains(next)) setEditingId(null)
                    }}
                  >
                    <td className="px-2 py-2">
                      <TextField compact label="姓名" value={person.name} onChange={(value) => updatePerson(person.id, { name: value })} />
                    </td>
                    <td className="px-2 py-2">
                      <TextField compact label="职级" value={person.grade} onChange={(value) => updatePerson(person.id, { grade: value })} />
                    </td>
                    <td className="px-2 py-2">
                      <NumberField compact label="月薪" value={person.monthly} onChange={(value) => updatePerson(person.id, { monthly: value })} />
                    </td>
                    <td className="px-2 py-2">
                      <Button variant="line" onClick={() => setData((current) => ({ ...current, team: current.team.filter((item) => item.id !== person.id) }))}>
                        移除
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Button
              variant="line"
              onClick={() =>
                setData((current) => ({
                  ...current,
                  team: [...current.team, { id: newId('person'), name: '新同事', grade: current.job.grade, monthly: 10000 }],
                }))
              }
            >
              新增同岗
            </Button>
          </div>
        </section>
        <div className="flex flex-wrap gap-2">
          <Button variant="line" onClick={() => downloadWorkbook(exportWorkbook(view, data.team), '岗位定薪测算表.xlsx')}>
            导出测算表
          </Button>
        </div>
      </main>
      <footer className="mx-auto max-w-6xl space-y-2 px-4 py-8 text-sm leading-6">
        <p>著作权人：李维天</p>
        <p>测算结果只供内部研讨，不构成录用承诺、税务意见或法律意见。数据保存在这台电脑的浏览器里。</p>
      </footer>
      <input
        ref={fileRef}
        className="hidden"
        type="file"
        accept=".xlsx,.xls,.csv,text/csv"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onFile(file)
        }}
      />
      <input
        ref={jsonRef}
        className="hidden"
        type="file"
        accept="application/json,.json"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          const reader = new FileReader()
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result)) as Rules
              const errors = validateRules(parsed)
              if (errors.length > 0 || !parsed.bands) {
                setData((current) => ({ ...current, restoreNote: '这份规则文件读不出来，已保持当前口径。' }))
                return
              }
              setData((current) => ({ ...current, draftRules: parsed }))
              setRulesOpen(true)
            } catch {
              setData((current) => ({ ...current, restoreNote: '这份规则文件读不出来，已保持当前口径。' }))
            }
          }
          reader.readAsText(file)
        }}
      />
      <ManualDialog open={manualOpen} onClose={() => setManualOpen(false)} />
      <RuleDrawer
        open={rulesOpen}
        applied={data.appliedRules}
        draft={data.draftRules}
        onDraft={(draftRules) => setData((current) => ({ ...current, draftRules }))}
        onApply={(appliedRules) => {
          const next = cloneRules(appliedRules)
          const matched = bandForGrade(next, data.job.grade)
          if (!matched) {
            setBandNote(`宽带基准表里没有与当前职级「${data.job.grade}」同名的一行，主界面继续使用手填的 P25–P90。`)
            setData((current) => ({ ...current, appliedRules: next, draftRules: cloneRules(next) }))
            return
          }
          setBandNote(`已把职级「${data.job.grade}」的 P25–P90 写入主界面并重算。`)
          setData((current) => ({
            ...current,
            appliedRules: next,
            draftRules: cloneRules(next),
            job: { ...current.job, band: matched },
          }))
        }}
        onClose={() => setRulesOpen(false)}
        onExport={() => downloadJson('定薪规则.json', data.appliedRules)}
        onImportJson={() => jsonRef.current?.click()}
        onImportBands={() => openFile('band')}
        onDownloadBand={() => downloadWorkbook(bandTemplate(), '岗位宽带模板.xlsx')}
      />
      <ColumnMapDialog
        open={mapKind != null}
        headers={sheet?.headers ?? []}
        rows={sheet?.rows ?? []}
        fields={fields}
        mapping={mapping}
        onMapping={setMapping}
        onClose={() => setMapKind(null)}
        onConfirm={confirmMap}
        onTemplate={() => downloadWorkbook(mapKind === 'band' ? bandTemplate() : teamTemplate(), mapKind === 'band' ? '岗位宽带模板.xlsx' : '同岗月薪模板.xlsx')}
      />
      {importError ? <p className="sr-only">{importError}</p> : null}
      <Modal open={caseOpen} title={UI.loadCase} variant="confirm" onClose={() => setCaseOpen(false)}>
        <div className="flex flex-col gap-2">
          {caseList().map((item) => (
            <Button key={item.id} wrap variant={item.id === data.caseId ? 'solid' : 'line'} onClick={() => loadCase(item.id)}>
              {item.title}
            </Button>
          ))}
        </div>
      </Modal>
      <Modal open={speech != null} title={speech?.title ?? ''} onClose={() => setSpeech(null)}>
        <p className="text-sm leading-7">{speech?.body}</p>
      </Modal>
    </div>
  )

  function updatePerson(id: string, patch: Partial<Person>) {
    setData((current) => ({
      ...current,
      team: current.team.map((person) => (person.id === id ? { ...person, ...patch } : person)),
    }))
  }
}

function formatScenario(value: number): string {
  return PRICE_OPTIONS.find((item) => item.id === value)?.label ?? '基准'
}
