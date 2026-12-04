import type { CompanyMode, ExitMultiple, JobProfile, Person, Rules, SchemeInput } from './types.ts'

export interface PersistedState {
  version: 2
  caseId: string
  mode: CompanyMode
  job: JobProfile
  schemes: SchemeInput[]
  activeId: SchemeInput['id']
  team: Person[]
  appliedRules: Rules
  draftRules: Rules
  priceScenario: number
  dilution: number
  exitMultiple: ExitMultiple
  guideDismissed: boolean
}

export const STORAGE_KEY = 'offer-total-package-calculator-v2'

export function serializeState(state: PersistedState): string {
  return JSON.stringify(state)
}

export function deserializeState(raw: string): PersistedState | null {
  try {
    const data = JSON.parse(raw) as Partial<PersistedState>
    if (data.version !== 2) return null
    if (!data.job || !data.appliedRules || !data.draftRules) return null
    if (!Array.isArray(data.schemes) || data.schemes.length === 0) return null
    if (!Array.isArray(data.team)) return null
    if (data.mode !== 'traditional' && data.mode !== 'listed' && data.mode !== 'startup') return null
    if (!data.caseId || !data.activeId) return null
    return data as PersistedState
  } catch {
    return null
  }
}
