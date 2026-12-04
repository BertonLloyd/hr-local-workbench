import { describe, expect, it } from 'vitest'
import { demoCase } from './demo.ts'

describe('演示金额', () => {
  it('三个案例的金额是整数，且不以 01 结尾', () => {
    for (const id of ['case-1', 'case-2', 'case-3']) {
      const demo = demoCase(id)
      const amounts = [
        demo.job.band.p25,
        demo.job.band.p50,
        demo.job.band.p75,
        demo.job.band.p90,
        demo.job.valuation,
        ...demo.team.map((person) => person.monthly),
        ...demo.schemes.flatMap((scheme) => [
          scheme.monthly,
          scheme.bonus,
          scheme.allowanceMonthly,
          scheme.signOn,
          scheme.grantValue,
          scheme.sharePrice,
          scheme.strike,
        ]),
      ]
      for (const value of amounts) {
        expect(Number.isInteger(value), `${id}:${value}`).toBe(true)
        expect(String(Math.abs(value)), `${id}:${value}`).not.toMatch(/01$/)
        if (value >= 100) expect(value % 100, `${id}:${value}`).toBe(0)
      }
    }
  })
})
