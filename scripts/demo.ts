/** Shows the rules at work. Run `npm run demo`, or `npm run demo -- "your text"`. */
import { checkList } from '../src/cin/list.ts'

const SAMPLES = [
  'L17110MH1973PLC019786', 'AAA-1234', 'l17110 mh1973 plc019786', 'Reliance Industries, L17110MH1973PLC019786',
  'L85101GJ1989PTC058691', 'U99999MH9999PLC000067', 'U72200XX2010PTC012345', 'U72200KA2099PTC012345',
  'L1711OMH1973PLC019786', 'L17110MH1973PLC19786', 'U1111PMH1995PTC084504', 'L17110MH1973PCL019786',
  'AAF-63O8', 'F01518', 'Reliance Industries',
]
const typed = process.argv.slice(2).join('\n')
for (const r of checkList(typed || SAMPLES.join('\n'))) {
  const mark = { valid: 'VALID    ', unusual: 'UNUSUAL  ', invalid: 'NOT VALID' }[r.status]
  console.log(`\n${mark} ${r.raw}`)
  if (r.status !== 'invalid') console.log(`   ${Object.values(r.facts).join(' | ')}`)
  for (const p of r.problems) console.log(`   ${p.title}. ${p.detail}`)
  for (const n of r.notes) console.log(`   Note: ${n}`)
  if (r.suggestion) console.log(`   Did you mean ${r.suggestion}?`)
  if (r.tidied.length) console.log(`   Tidied: ${r.tidied.join(', ')}`)
  if (r.duplicateOf) console.log(`   Same as line ${r.duplicateOf}`)
}
