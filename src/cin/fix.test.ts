import { expect, it } from 'vitest'
import { applyFix, lineAt, nextAfterFix, withLine } from './fix.ts'
import { checkList } from './list.ts'

const GOOD = 'L17110MH1973PLC019786'
const fixAll = (text: string) => {
  const rows = checkList(text, 2026)
  return applyFix(text, rows.find((r) => r.suggestion)!, rows)
}

it.each([
  ['L1711OMH1973PLC019786', GOOD],
  [`AAA-1234\r\nl1711omh1973plc019786\nx`, `AAA-1234\r\n${GOOD}\nx`],
  ['Reliance, L1711OMH1973PLC019786, Mumbai', `Reliance, ${GOOD}, Mumbai`],
  ['L1711O MH1973 PLC019786', GOOD],
  ['L17110MH1973PLC19786', GOOD],
  ['L1711O\u200BMH1973PLC019786', GOOD],
  ['L17110MH1973PLC019786, AAF–63O8', `${GOOD}, AAF-6308`],
  ['AAA-1234 L1711O\u200BMH1973PLC019786 U72900KA2010PTC086596', `AAA-1234 ${GOOD} U72900KA2010PTC086596`],
  ['Foo Traders AAF  63O8', 'Foo Traders AAF-6308'],
  ['ACME™ ½ १२ – №5, L1711OMH1973PLC019786, ½™ १२', `ACME™ ½ १२ – №5, ${GOOD}, ½™ १२`],
  ['𝐀cme é\u0301 L१७११OMH1973PLC019786 é', `𝐀cme é\u0301 ${GOOD} é`],
  ['x/AAF-63O8 AAF-63O8', 'x/AAF-63O8 AAF-6308'],
  ['https://x.com/AAF-63O8 AAF-63O8', 'https://x.com/AAF-63O8 AAF-6308'],
  ['CIN: L1711OMH1973PLC019786 (old)', `CIN: ${GOOD} (old)`],
])('fixes %j in place', (text, expected) => expect(fixAll(text)).toBe(expected))

const only = (text: string) => {
  const rows = checkList(text, 2026)
  return [rows[0]!, rows] as const
}

it('changes the right number when a longer one contains it', () => {
  expect(applyFix('XAAF-63O8 AAF-63O8', ...only('AAF-63O8'))).toBe('XAAF-63O8 AAF-6308')
})
it.each([
  'Foo-L1711OMH1973PLC019786, AAF-63O8, L1711OMH1973PLC019786',
  'L1711OMH1973PLC019786-Foo, AAF-63O8, L1711OMH1973PLC019786',
  'https://x.com/foo-L1711OMH1973PLC019786 AAF-63O8 L1711OMH1973PLC019786',
])('changes only the chosen number, whichever it is, in %j', (text) => {
  const rows = checkList(text, 2026)
  expect(rows.length).toBeGreaterThan(1)
  for (const row of rows) {
    const after = checkList(applyFix(text, row, rows), 2026).map((r) => r.value)
    expect(after).toEqual(rows.map((r) => (r === row ? r.suggestion : r.value)))
  }
})
it('fixes only the chosen number when a web address holds the same one', () => {
  const text = 'https://x.com/L1711OMH1973PLC019786 L1711OMH1973PLC019786'
  const rows = checkList(text, 2026)
  expect(applyFix(text, rows[1]!, rows)).toBe(`https://x.com/L1711OMH1973PLC019786 ${GOOD}`)
})
it('can put a fixed line back exactly as it was', () => {
  const text = 'AAA-1234\r\nACME ½, L1711OMH1973PLC019786\rx\n'
  const rows = checkList(text, 2026)
  const fixed = applyFix(text, rows[1]!, rows)
  expect(fixed).not.toBe(text)
  expect(withLine(fixed, 2, lineAt(text, 2))).toBe(text)
})
it('changes nothing without a suggestion', () => {
  expect(applyFix('AAA-123', ...only('AAA-123'))).toBe('AAA-123')
})
it('fixes the second of two identical numbers when that one is chosen', () => {
  const text = 'L1711OMH1973PLC019786 L1711OMH1973PLC019786'
  const rows = checkList(text, 2026)
  expect(applyFix(text, rows[1]!, rows)).toBe(`L1711OMH1973PLC019786 ${GOOD}`)
  const mixed = checkList(text.toLowerCase().slice(0, 22) + text.slice(22), 2026)
  expect(applyFix('l1711omh1973plc019786 L1711OMH1973PLC019786', mixed[1]!, mixed)).toBe(`l1711omh1973plc019786 ${GOOD}`)
})
it('never loses another number, whatever stands around the mistake', () => {
  const wrong = ['L1711OMH1973PLC019786', 'AAF–63O8', 'AAF  63O8', 'l1711o mh1973 plc019786', 'L17110MH1973PLC19786', 'L1711O\u200BMH1973PLC019786', 'Ｌ1711OMH1973PLC019786']
  const good = ['AAA-1234', 'U72900KA2010PTC086596', 'L85101GJ1989PLC058691']
  const joins = [' ', ', ', '\t', ' | ', ' - ', ' and ', '; CIN no. ']
  for (const w of wrong) for (const g of good) for (const j of joins) for (const text of [w + j + g, g + j + w]) {
    const rows = checkList(text, 2026)
    const row = rows.find((r) => r.suggestion)
    if (!row) continue
    const after = checkList(applyFix(text, row, rows), 2026).map((r) => r.value)
    expect(after, text).toEqual(rows.map((r) => (r === row ? r.suggestion : r.value)))
  }
})
it('opens the next problem, even when the fix hides other rows', () => {
  const text = 'L1711OMH1973PLC019786, ABCPX1234Z\nAAA-1234\nAAA-12'
  const rows = checkList(text, 2026)
  const after = checkList(applyFix(text, rows[0]!, rows), 2026)
  expect(after[nextAfterFix(after, rows[0]!)]!.value).toBe('AAA-12')
})

it.each([
  ['AAF-63O8, AAF 63O8', 1, 'AAF-63O8, AAF-6308'],
  ['AAF-63O8-5 AAF-63O8', 0, 'AAF-63O8-5 AAF-6308'],
])('fixes the copy that was chosen in %j', (text, at, expected) => {
  const rows = checkList(text, 2026)
  expect(applyFix(text, rows[at]!, rows)).toBe(expected)
})
