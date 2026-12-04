import type { Person } from './types.ts'

export interface TeamFilter {
  grade: string
  keyword: string
}

export const ALL_FILTER = '全部'

export function visibleTeam(team: Person[], filter: TeamFilter, editingId?: string | null): Person[] {
  const keyword = filter.keyword.trim()
  return team.filter((person) => {
    if (editingId && person.id === editingId) return true
    if (filter.grade !== ALL_FILTER && person.grade !== filter.grade) return false
    if (keyword && !`${person.name}${person.grade}`.includes(keyword)) return false
    return true
  })
}
