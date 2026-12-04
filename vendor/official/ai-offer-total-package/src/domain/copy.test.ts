import { describe, expect, it } from 'vitest'
import { GUIDE_TEXT, MANUAL, MODE_OPTIONS, SCHEME_META, UI, collectCopyText } from './copy.ts'

describe('原文案', () => {
  it('引导写明默认案例，并只使用真实按钮', () => {
    expect(GUIDE_TEXT).toContain('默认已载入演示案例 1')
    expect(GUIDE_TEXT).toContain(UI.loadCase)
    expect(GUIDE_TEXT).toContain(UI.importTeam)
    expect(GUIDE_TEXT).toContain(UI.mapTitle)
    expect(GUIDE_TEXT).toContain(UI.rules)
    expect(GUIDE_TEXT).toContain(UI.apply)
    expect(GUIDE_TEXT).toContain(UI.abandon)
    expect(GUIDE_TEXT).toContain(UI.manual)
    expect(MANUAL.map((tab) => tab.label)).toEqual([
      '3步上手',
      '上市公司 RSU 与初创期权参数怎么填',
      '防倒挂谈薪思路',
      '常见问题 FAQ',
    ])
    expect(MODE_OPTIONS.map((item) => item.label)).toEqual(['传统/成长型企业', '上市公司(含RSU)', '初创公司(含期权)'])
    expect(SCHEME_META.A.name).toBe('方案 A · 稳健高现金版')
    expect(SCHEME_META.B.name).toBe('方案 B · 现金+签约奖防倒挂版')
    expect(SCHEME_META.C.name).toBe('方案 C · 高股权高杠杆版')
  })

  it('不写其他主题用语、外链和英文极客词', () => {
    const text = collectCopyText()
    for (const word of ['工资表', '简历', 'BertonLloyd', '二维码', 'http://', 'https://', 'Agent', 'Workflow', 'Demo', 'Prompt', 'LLM', '签字费']) {
      expect(text.includes(word), word).toBe(false)
    }
    expect(text).toContain('限制性股票(RSU)')
    expect(text).toContain('行权等待期(Cliff)')
    expect(text).toContain('放弃未生效修改')
  })
})
