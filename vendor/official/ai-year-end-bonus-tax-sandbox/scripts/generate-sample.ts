import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SAMPLE_25 } from '../src/data/sample25.ts'
import { buildInputWorkbook, workbookBytes } from '../src/lib/excel.ts'

const target = resolve(dirname(fileURLToPath(import.meta.url)), '../samples/示例工资表.xlsx')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, workbookBytes(buildInputWorkbook(SAMPLE_25)))
console.log(`已写入 ${target}`)
