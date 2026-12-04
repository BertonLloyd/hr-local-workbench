import { describe, expect, it } from 'vitest'
import { parseSalary, parseYears } from './parse.ts'

describe('薪资数字', () => {
  it('不截断合法数字和小数', () => {
    expect(parseSalary(45001).value).toBe(45001)
    expect(parseSalary('45,001').value).toBe(45001)
    expect(parseSalary('45,001.25').value).toBe(45001.25)
    expect(parseSalary(123456789.25).value).toBe(123456789.25)
    expect(parseSalary('1,234,567.89').value).toBe(1234567.89)
  })

  it('识别万、千、全角和货币符号', () => {
    expect(parseSalary('3.2万').value).toBe(32000)
    expect(parseSalary('3.2万元').value).toBe(32000)
    expect(parseSalary('  32,000 元 ').value).toBe(32000)
    expect(parseSalary('３２，０００').value).toBe(32000)
    expect(parseSalary('8千').value).toBe(8000)
  })

  it('空值和无法识别的内容不当成 0', () => {
    expect(parseSalary('').ok).toBe(false)
    expect(parseSalary('面议').ok).toBe(false)
    expect(parseSalary('12%').ok).toBe(false)
    expect(parseSalary(Number.NaN).ok).toBe(false)
    expect(parseSalary(0)).toEqual({ ok: true, value: 0, reason: '' })
  })

  it('司龄可以带年', () => {
    expect(parseYears('5年').value).toBe(5)
    expect(parseYears(3).value).toBe(3)
  })
})
