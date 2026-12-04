import { buildScheme, type SchemeMetrics } from './calc.ts'
import { HEALTH_TEXT, SCHEME_META, inversionBanner, triggerText } from './copy.ts'
import { formatPct, formatYuan } from './format.ts'
import type { CompanyMode, DemoCase, ExitMultiple, JobProfile, Person, Rules, SchemeInput } from './types.ts'

export interface Dashboard {
  mode: CompanyMode
  active: SchemeMetrics
  schemes: SchemeMetrics[]
  banner: string | null
  lightText: string
  lightTone: 'alert' | 'green' | 'amber'
  policyLine: string
}

export interface ViewInput {
  mode: CompanyMode
  job: JobProfile
  team: Person[]
  schemes: SchemeInput[]
  activeId: SchemeInput['id']
  rules: Rules
  priceScenario: number
  dilution: number
  exitMultiple: ExitMultiple
}

export function buildDashboard(input: ViewInput): Dashboard {
  const context = {
    mode: input.mode,
    grade: input.job.grade,
    band: input.job.band,
    team: input.team,
    rules: input.rules,
    priceScenario: input.priceScenario,
    dilution: input.dilution,
    exitMultiple: input.exitMultiple,
    valuation: input.job.valuation,
    fdShares: input.job.fdShares,
    cliffYears: input.job.cliffYears,
  }
  const schemes = input.schemes.map((scheme) => buildScheme(scheme, context))
  const active = schemes.find((item) => item.id === input.activeId) ?? schemes[0]
  if (!active) throw new Error('至少需要一套方案')
  const banner = active.inversionCount > 0 ? inversionBanner(active.inversionCount, formatYuan(active.inversionMaxGap)) : null
  const light = lightOf(active)
  return {
    mode: input.mode,
    active,
    schemes,
    banner,
    lightText: light.text,
    lightTone: light.tone,
    policyLine: `已生效口径：五险一金综合附加 ${formatPct(input.rules.siRate, 0)}，现金占比红线 ${formatPct(input.rules.cashRedLine, 0)}，美元汇率 ${input.rules.usdRate}，港币汇率 ${input.rules.hkdRate}。`,
  }
}

function lightOf(metrics: SchemeMetrics): { text: string; tone: 'alert' | 'green' | 'amber' } {
  if (metrics.inversionCount > 0) return { text: triggerText(metrics.inversionCount), tone: 'alert' }
  if (metrics.inHealthZone) return { text: HEALTH_TEXT, tone: 'green' }
  if (metrics.aboveP75) return { text: '高于 P75 红线', tone: 'alert' }
  return { text: '低于 P50', tone: 'amber' }
}

export function schemeName(id: SchemeInput['id']): string {
  return SCHEME_META[id].name
}

export function caseToInput(demo: DemoCase, rules: Rules, activeId = demo.activeId): ViewInput {
  return {
    mode: demo.mode,
    job: demo.job,
    team: demo.team,
    schemes: demo.schemes,
    activeId,
    rules,
    priceScenario: demo.priceScenario,
    dilution: demo.dilution,
    exitMultiple: demo.exitMultiple,
  }
}
