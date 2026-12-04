import { describe, expect, it } from 'vitest'
import { demoCase } from './demo.ts'
import { defaultRules } from './rules.ts'
import { buildDashboard, caseToInput } from './view.ts'

describe('首屏结论', () => {
  it('案例 1 默认方案 A 点亮 2 人倒挂', () => {
    const view = buildDashboard(caseToInput(demoCase('case-1'), defaultRules()))
    expect(view.active.id).toBe('A')
    expect(view.lightText).toBe('⚠️ 触发 2 人倒挂')
    expect(view.banner).toContain('2 名同岗老员工')
    expect(view.banner).toContain('¥5,000/月')
  })
})
