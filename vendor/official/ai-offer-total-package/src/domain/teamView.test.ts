import { describe, expect, it } from 'vitest'
import { demoCase } from './demo.ts'
import { ALL_FILTER, visibleTeam } from './teamView.ts'

describe('名单筛选', () => {
  it('筛选不删除正在编辑的人', () => {
    const team = demoCase('case-1').team
    expect(visibleTeam(team, { grade: 'P8', keyword: '' })).toHaveLength(4)
    const editing = visibleTeam(team, { grade: 'P8', keyword: '' }, 'c1-e')
    expect(editing.map((item) => item.id)).toContain('c1-e')
    expect(visibleTeam(team, { grade: ALL_FILTER, keyword: '' })).toHaveLength(team.length)
  })
})
