export type CompanyMode = 'traditional' | 'listed' | 'startup'
export type SchemeId = 'A' | 'B' | 'C'
export type SignOnMode = 'once' | 'twoYears'
export type EquityInputMode = 'value' | 'shares'
export type QuoteCurrency = 'CNY' | 'HKD' | 'USD'
export type VestId = 'even' | 'back' | 'cliff' | 'custom'
export type ExitMultiple = 0.5 | 1 | 3 | 5

export interface Band {
  p25: number
  p50: number
  p75: number
  p90: number
}

export interface BandRow extends Band {
  grade: string
}

export interface Person {
  id: string
  name: string
  grade: string
  monthly: number
}

export interface SchemeInput {
  id: SchemeId
  monthly: number
  payMonths: number
  bonus: number
  allowanceMonthly: number
  signOn: number
  signOnMode: SignOnMode
  equityMode: EquityInputMode
  grantValue: number
  grantShares: number
  sharePrice: number
  quoteCurrency: QuoteCurrency
  vestId: VestId
  customVest: [number, number, number, number]
  optionShares: number
  ownershipPct: number
  strike: number
}

export interface JobProfile {
  title: string
  candidate: string
  city: string
  grade: string
  band: Band
  valuation: number
  fdShares: number
  cliffYears: number
}

export interface Rules {
  siRate: number
  usdRate: number
  hkdRate: number
  cashRedLine: number
  inversionTolerance: number
  bands: BandRow[]
}

export interface DemoCase {
  id: string
  title: string
  mode: CompanyMode
  job: JobProfile
  team: Person[]
  schemes: SchemeInput[]
  activeId: SchemeId
  dilution: number
  exitMultiple: ExitMultiple
  priceScenario: number
}
