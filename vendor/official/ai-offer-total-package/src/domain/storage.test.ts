import { describe, expect, it } from 'vitest'
import { deserializeState } from './storage.ts'

describe('本机保存', () => {
  it('旧版本和坏数据都不会套用', () => {
    expect(deserializeState('')).toBeNull()
    expect(deserializeState(JSON.stringify({ version: 1 }))).toBeNull()
  })
})