import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { readTable, workbookToBytes } from './workbook.ts'

describe('表格读入', () => {
  it('读回全部数据行，不截断月薪小数', () => {
    const rows: (string | number)[][] = [['姓名', '月薪', '发薪月数']]
    for (let index = 0; index < 40; index += 1) {
      rows.push([`同事${index + 1}`, index === 7 ? 45001.25 : 20000 + index * 100, 14])
    }
    rows.push(['空行', '', ''])
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), '名单')
    const table = readTable(workbookToBytes(workbook), '名单.xlsx')
    expect(table.error).toBe('')
    expect(table.rows).toHaveLength(41)
    expect(table.rows[7]?.[1]).toBe(45001.25)
    expect(table.rows[40]?.[0]).toBe('空行')
  })
})
