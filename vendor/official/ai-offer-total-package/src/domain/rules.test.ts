import { describe, expect, it } from 'vitest'
import { abandonRules, bandForGrade, defaultRules, rulesEqual, validateRules } from './rules.ts'

describe('规则草稿', () => {
  it('放弃未生效修改立刻回到已生效规则', () => {
    const applied = defaultRules()
    const restored = abandonRules(applied)
    expect(rulesEqual(restored, applied)).toBe(true)
    expect(restored).not.toBe(applied)
    expect(applied.cashRedLine).toBe(0.6)
    expect(validateRules(applied)).toEqual([])
    expect(bandForGrade(applied, 'P8')).toEqual({ p25: 30000, p50: 36000, p75: 44000, p90: 56000 })
    expect(bandForGrade(applied, '没有这个职级')).toBeNull()
  })
})
