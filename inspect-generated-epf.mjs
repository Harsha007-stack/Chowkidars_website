import { read, utils } from 'xlsx'
import fs from 'fs'

const workbook = read(fs.readFileSync('data/EPF_ECR_2026_05-f5d912.xlsx'))

console.log('Sheet names:', workbook.SheetNames)

// Get the sheet
const sheet = workbook.Sheets[workbook.SheetNames[0]]
const json = utils.sheet_to_json(sheet)

console.log('\n=== First 5 rows (generated file) ===')
console.log(JSON.stringify(json.slice(0, 5), null, 2))

console.log('\n=== Sample row details ===')
if (json.length > 0) {
  const row = json[0]
  console.log('Row 1:')
  Object.entries(row).forEach(([key, value]) => {
    console.log(`  ${key}: ${value}`)
  })
}

console.log('\n=== Total rows ===', json.length)
