import { describe, expect, it } from 'vitest'
import { checkList, type KnownLines } from './list.ts'

const RIL = 'L17110MH1973PLC019786'
const OLA = 'U72900KA2010PTC086596'
const rows = (t: string) => checkList(t, 2026)
const values = (t: string) => rows(t).map((r) => r.value)

describe('tidying', () => {
  it.each([
    ['l17110mh1973plc019786', 'Changed to capital letters'],
    ['L17110 MH1973 PLC019786', 'Removed spaces'],
    ['L17110-MH-1973-PLC-019786', 'Removed dashes, dots or slashes'],
    ['L17110MH1973PLC\u200B019786', 'Removed invisible characters'],
    ['"L17110MH1973PLC019786",', undefined],
    ['CIN: L17110MH1973PLC019786', undefined],
    ['CIN No. L17110MH1973PLC019786', undefined],
    ['1. L17110MH1973PLC019786', undefined],
    ['Ｌ17110MH1973PLC019786', undefined],
  ])('%s', (typed, said) => {
    const [r, ...rest] = rows(typed)
    expect(rest).toHaveLength(0)
    expect(r).toMatchObject({ value: RIL, status: 'valid' })
    if (said) expect(r!.tidied).toContain(said)
  })
  it.each(['AAF6308', 'aaf 6308', 'AAF–6308', 'LLPIN: AAF-6308', 'AAF_6308', 'AAF/6308', 'AAF-6 308'])('LLPIN written as %s', (typed) => {
    expect(rows(typed)).toMatchObject([{ value: 'AAF-6308', status: 'valid' }])
  })
  it('says nothing was tidied when nothing was', () => expect(rows(RIL)[0]!.tidied).toEqual([]))
})

describe('a good CIN is found whatever touches it', () => {
  it.each([
    'https://www.filesure.in/company/x/@', '1.@', '(1) @', 'CIN(@)', '*@*', '@?', '@!', '@:', '@.', '[@]', '“@”', 'CIN @', 'CIN@', 'CIN - @',
    'CIN L17110 MH 1973 PLC 019786', 'L17110 MH 1973 PLC 019786 Reliance', 'L17110/MH/1973/PLC/019786', 'L17110\tMH\t1973\tPLC\t019786',
    '@, info@abc123.com', 'Tata,@,B-1204 Tower,A/203,Mumbai-400001', '@ 31-Mar-2024', '@ Rs.500000', '@, May 2015', '@ Companies Act 1956',
    '@ +91-9876543210', '@,ABCPX1234Z', '@ MAR-2024',
  ])('%s', (t) => {
    const r = rows(t.replace('@', RIL))
    expect(r.map((x) => [x.value, x.status])).toEqual([[RIL, 'valid']])
  })
  it.each(['/', '&', ':', '-', ' / ', ' and ', ' & ', ' | '])('two CINs joined by "%s"', (sep) => expect(values(RIL + sep + OLA)).toEqual([RIL, OLA]))
  it('two CINs with spaces inside', () => {
    expect(values('L17110 MH 1973 PLC 019786 U72900 KA 2010 PTC 086596')).toEqual([RIL, OLA])
  })
  it('does not cut a good CIN out of one that is too long', () => {
    expect(rows(RIL + '6')).toMatchObject([{ status: 'invalid' }])
    expect(rows('X' + RIL)).toMatchObject([{ status: 'invalid' }])
  })
})

describe('a damaged number beside a good one is still reported', () => {
  const SHORT = 'L17110MH1973PLC01978'
  it.each([
    ['@, L1711@MH1973PLC019786', ['L1711@MH1973PLC019786']],
    ['@, name:' + SHORT, [SHORT]],
    [`@, ${SHORT}/U72200KA2015PTC08298`, [SHORT, 'U72200KA2015PTC08298']],
    ['@, filesure.in/company/x/' + SHORT, [SHORT]],
    ['@, L17110 MH 73 PLC 019786', ['L17110MH73PLC019786']],
    ['@, AA-1234', ['AA-1234']],
    ['@, AAAA-1234', ['AAAA-1234']],
    ['@, AAA 123', ['AAA-123']],
    ['@, AAA 1O34', ['AAA-1O34']],
  ])('%s', (t, broken) => {
    const r = rows(t.replace('@', RIL))
    expect(r[0]!.value).toBe(RIL)
    expect(r.slice(1).map((x) => [x.value, x.status])).toEqual(broken.map((v) => [v, 'invalid']))
  })
  it('splits three CINs with nothing between them', () => expect(values(RIL + OLA + RIL)).toEqual([RIL, OLA, RIL]))
  it.each(['Apt 1204, Mumbai', 'Act 2013', '27ABCDE1234F1Z5', 'INE002A01018'])('but ignores %s', (t) => {
    expect(values(`${RIL}, ${t}`)).toEqual([RIL])
  })
  it('does not read an LLPIN inside a damaged CIN', () => {
    expect(rows('L17110 ABC 1973 PLC 019786')).toMatchObject([{ kind: 'CIN', status: 'invalid', value: 'L17110ABC1973PLC019786' }])
    expect(rows('U72200 AP 2015 ABC 0829 88')).toMatchObject([{ kind: 'CIN', problems: [{ title: 'Unknown company type' }] }])
  })
  it.each(['12 MG Road', 'B 10'])('does not absorb "%s" from an address', (after) => {
    expect(rows(`${SHORT} ${after}`)).toMatchObject([{ value: SHORT }])
  })
  it('ignores a date before or after an LLPIN', () => {
    expect(values('AAA-1234, Mar-2024')).toEqual(['AAA-1234'])
    expect(values('Mar-2024, AAA-1234')).toEqual(['AAA-1234'])
  })
  it('drops a label joined to the number', () => {
    expect(values('CIN' + SHORT)).toEqual([SHORT])
    expect(values('LLPINAAA-1234')).toEqual(['AAA-1234'])
  })
  it('does not call a bank code a CIN', () => expect(rows('IFSC HDFC0001234')).toMatchObject([{ kind: 'other', status: 'invalid' }]))
  it('handles a letter O in a CIN with spaces', () => {
    expect(rows('L1711O MH 1973 PLC 019786')).toMatchObject([{ status: 'invalid', suggestion: RIL }])
  })
})

describe('LLPINs beside other text', () => {
  it.each([
    [`AAA 1234 ${RIL}`, ['AAA-1234', RIL]],
    [`${RIL}, AAA 1234 Foo LLP`, [RIL, 'AAA-1234']],
    ['LLPIN AAA 1234', ['AAA-1234']],
    ['AAA 1234 AAB 5678', ['AAA-1234', 'AAB-5678']],
    [`${RIL}, AAA-1O2O`, [RIL, 'AAA-1O2O']],
    [`${RIL} AAA-12`, [RIL, 'AAA-12']],
    ['AAA--1234', ['AAA-1234']],
  ])('%s', (t, expected) => expect(values(t)).toEqual(expected))
  it.each(['AAAO123', 'AAA12345', 'AAA123'])('explains %s, typed without its dash', (t) => {
    expect(rows(t)).toMatchObject([{ kind: 'LLPIN', status: 'invalid' }])
  })
})

it('says so when it changes letters or digits that are not ordinary ones', () => {
  expect(rows('L१७११०MH1973PLC019786')[0]).toMatchObject({ value: RIL, tidied: ['Changed special letters or digits to ordinary ones'] })
})
it('suggests a lost zero even when a dash is there', () => {
  expect(rows('L17110MH1973PLC-19786')[0]!.suggestion).toBe(RIL)
})
it('points at the symbol when it stands in for a digit', () => {
  expect(rows('U7290-MH2003PTC138551')[0]!.problems[0]).toMatchObject({ start: 5, end: 6 })
})

describe('more than a number on a line', () => {
  it.each([
    `Reliance Industries Limited ${RIL}`,
    `1,Reliance Industries,${RIL},08-05-1973,Mumbai 400021`,
    `Reliance\t${RIL}\t₹4,900`,
  ])('finds the CIN in: %s', (t) => {
    expect(values(t)).toEqual([RIL])
    expect(rows(t)[0]!.tidied).toContain('Ignored the other text on this line')
  })
  it.each([`${RIL}, ${OLA}`, `${RIL} ${OLA}`, `${RIL};${OLA}`, RIL + OLA])('splits two on one line: %s', (t) =>
    expect(values(t)).toEqual([RIL, OLA]),
  )
  it('never drops a broken number that sits beside a good one', () => {
    const r = rows(`${RIL}, U7290KA2010PTC086596`)
    expect(r.map((x) => x.status)).toEqual(['valid', 'invalid'])
  })
  it.each(['Reliance Industries Ltd L17110 MH1973 PLC01978', 'L17110 MH 1973 PLC 01978 Reliance'])('finds a broken, spaced CIN beside a name: %s', (t) => {
    expect(rows(t)).toMatchObject([{ value: 'L17110MH1973PLC01978', kind: 'CIN', status: 'invalid' }])
  })
  it('handles a broken number with spaces inside', () => {
    expect(rows('L17110 MH1973 PLC01978')).toMatchObject([{ value: 'L17110MH1973PLC01978', status: 'invalid' }])
  })
})

describe('the list as a whole', () => {
  it('is empty for empty input', () => {
    for (const t of ['', '   ', '\n\n', '\u200B']) expect(rows(t)).toEqual([])
  })
  it('keeps the pasted line numbers and marks repeats', () => {
    const r = rows(`${RIL}\n\nAAA-1234\r\n${RIL.toLowerCase()}`)
    expect(r.map((x) => x.line)).toEqual([1, 3, 4])
    expect(r.map((x) => x.duplicateOf)).toEqual([undefined, undefined, 1])
  })
  it('explains plain text and hostile text without failing', () => {
    for (const t of ['Reliance Industries', '<img src=x onerror=alert(1)>', '🙂🙂', '-', ',,,']) {
      expect(rows(t).every((r) => r.status === 'invalid')).toBe(true)
    }
  })
  it('checks 10,000 lines and one enormous line quickly', () => {
    const start = performance.now()
    expect(rows(Array(10_000).fill(RIL).join('\n'))).toHaveLength(10_000)
    rows('A1'.repeat(200_000))
    rows('9'.repeat(200_000))
    rows('a' + '.'.repeat(200_000) + '1')
    rows('CIN' + ' '.repeat(200_000) + 'x')
    rows('AAA-'.repeat(50_000))
    rows('L17110 MH1973 PLC01978 '.repeat(3_000))
    rows('L17110 '.repeat(30_000))
    rows('OOOO '.repeat(40_000))
    rows(RIL.repeat(7_000))
    rows('a' + '-'.repeat(200_000))
    expect(performance.now() - start).toBeLessThan(6000)
  })
})

it('survives one enormous line of broken numbers', () => {
  expect(checkList('AAA-12 '.repeat(150_000), 2026)).toHaveLength(150_000)
})

it.each([
  ['AAA-1234 AAB-1234 AAC-1234', ['AAA-1234', 'AAB-1234', 'AAC-1234']],
  ['2015\tAAA-1234\t2019', ['AAA-1234']],
  ['560001 AAA-1234 2019', ['AAA-1234']],
  ['AAA-1234 of 2010 and 123456', ['AAA-1234']],
  ['AAF-6308 B-12 AAA-1234', ['AAF-6308', 'AAA-1234']],
  ['AAA 1234 AAB 1234 AAC 1234', ['AAA-1234', 'AAB-1234', 'AAC-1234']],
  ['2015 AAA 1234 2019', ['AAA-1234']],
  ['AAF-63O8, and 2010', ['AAF-63O8']],
  ['Foo Traders, ALL 1234', ['ALL-1234']],
  ['L1711O-MH-1973-PLC-019786', ['L1711OMH1973PLC019786']],
  ['L#17110MH1973PLC019786', ['L#17110MH1973PLC019786']],
])('finds each number in %j', (text, values) => expect(checkList(text, 2026).map((r) => r.value)).toEqual(values))

it('never loses a correct LLPIN, whatever stands beside it', () => {
  let seed = 7
  const pick = <T>(from: T[]): T => from[(seed = (seed * 48271) % 2147483647) % from.length]!
  const words = ['2015', '560001', 'B-12', 'of', 'and', '123456', 'CIN', 'LLPIN', 'L1711OMH1973PLC019786', 'U72900KA2010PTC086596', 'AAF 63O8', 'Reliance', '(old)', '12/03/2019']
  const llpins = ['AAA-1234', 'AAB-5678', 'ACX-0001']
  for (let i = 0; i < 5_000; i++) {
    const cells = Array.from({ length: 5 }, () => pick([...words, ...llpins]))
    const text = cells.join(pick([' ', '\t', ', ', ' / ', '  ']))
    const values = checkList(text, 2026).map((r) => r.value)
    const kept = (list: string[]) => list.filter((v) => llpins.includes(v))
    expect(kept(values), text).toEqual(kept(cells))
  }
})
it('reports later mistakes beside an extra character', () => {
  const row = checkList('L17110#XX2099ABC019786', 2026)[0]!
  expect(row.problems.map((p) => p.title)).toEqual(['One extra character', 'Unknown state code', 'Year is in the future', 'Unknown company type'])
  expect(row.problems[1]!.detail).toContain('Characters 8–9')
})

describe('a heading row', () => {
  it.each(['CIN', 'CIN / LLPIN', 'S.No,CIN,Company Name', 'Company\tCIN No.\tState', '\nLLPIN'])('is skipped and mentioned: %j', (heading) => {
    const found = checkList(`${heading}\nAAA-1234\nAAB-1234`, 2026)
    expect(found.map((r) => r.value)).toEqual(['AAA-1234', 'AAB-1234'])
    expect(found[0]!.tidied[0]).toMatch(/^Skipped the heading on line/)
    expect(found[1]!.tidied).toEqual([])
  })
  it.each(['CIN', 'Reliance Industries\nAAA-1234', 'CIN L1711OMH1973PLC019786\nAAA-1234', 'Please check the CIN of our company\nAAA-1234',
    'CIN: L१७११०MH१९७३PLC०१९७८६\nAAA-1234', 'CIN L１７１１０MH１９７３PLC０１９７８６\nAAA-1234', 'LLPIN: AAA-१२३४\nAAB-1234', 'LLPIN AAA-OOOO\nAAA-1234',
    'LLPIN,AAA-OOOO\nAAA-1234', 'CIN: LXXXXXMHXXXXPLCXXXXXX\nAAA-1234', 'CIN not available\nAAA-1234'])('is not assumed: %j', (text) => {
    expect(checkList(text, 2026)[0]!.line).toBe(1)
  })
})
it('reads what is there when a CIN is cut short', () => {
  const [row] = checkList('L17110MH1973PLC', 2026)
  expect(row!.facts).toMatchObject({ listing: 'Listed', state: 'Maharashtra', year: '1973', type: 'Public company' })
  expect(row!.problems[0]!.detail).toContain('It stops before the registration number.')
  expect(checkList('L17110MH197', 2026)[0]!.problems).toHaveLength(1)
  expect(checkList('L17110MH1973PL', 2026)[0]!.problems[0]!.detail).toContain('partway through the company type')
})
it('explains far too many digits, and two symbols after the first letter', () => {
  expect(checkList('L17110MH1973PLC0197860000000000', 2026)[0]!.summary).toBe('Registration number is too long')
  expect(checkList('L##17110MH1973PLC019786', 2026)[0]!).toMatchObject({ summary: 'Extra symbols', suggestion: 'L17110MH1973PLC019786', problems: [{ start: 1, end: 3 }] })
})
it('ignores a long ID beside a good CIN', () => {
  for (const id of ['https://a.co/x1234abc9876543210xyzabcdefg12', '12345abc4f8911d39a0c0305e82c3301']) {
    expect(checkList(`${RIL},${id}`, 2026).map((r) => r.value)).toEqual([RIL])
  }
})
it('names stray symbols even when something else is wrong too', () => {
  const short = checkList('L##17110MH1973PLC19786', 2026)[0]!
  expect(short).toMatchObject({ summary: 'Extra symbols', suggestion: RIL })
  expect(short.notes[0]).toContain('registration number is too short')
  const letterO = checkList('L##1711OMH1973PLC019786', 2026)[0]!
  expect(letterO).toMatchObject({ summary: 'Extra symbols', suggestion: RIL })
  expect(letterO.notes[0]).toContain('digit expected in the industry code')
})

it('gives the same answer when earlier lines are remembered', () => {
  const text = 'CIN\nL1711OMH1973PLC019786\nAAA-1234\nAAA-1234'
  const known: KnownLines = new Map()
  const first = checkList(text, 2026, known)
  expect(checkList(text, 2026, known)).toEqual(first)
  expect(checkList(text.replace('1711O', '17110'), 2026, known)).toEqual(checkList(text.replace('1711O', '17110'), 2026))
})

describe('tricky text around numbers', () => {
  const read = (text: string) => checkList(text, 2026).map((r) => `${r.status} ${r.value}`)

  it('reads a CIN with one space or dash at any place', () => {
    for (let i = 1; i < RIL.length; i++) for (const gap of [' ', '-']) {
      expect(read(RIL.slice(0, i) + gap + RIL.slice(i)), `${gap} after ${i}`).toEqual([`valid ${RIL}`])
    }
  })
  it.each(['1001 ', 'Mumbai 400021 ', 'Ref 2015 ', '1. ', ''])('does not join %j to a damaged CIN', (before) => {
    expect(read(`${before}L17110 MH1973 PLC 01978`)).toEqual(['invalid L17110MH1973PLC01978'])
  })
  it('keeps a damaged CIN after a damaged LLPIN', () => {
    expect(read('AAF-63O8 L17110 MH1973 PLC O86596')).toEqual(['invalid AAF-63O8', 'invalid L17110MH1973PLCO86596'])
  })
  it.each(['amy1987@example.com', 'INV/ABC/2019/001', 'https://x.com/abc2015', 'www.x.com/AAB-2015'])('finds no LLPIN in %j', (text) => {
    expect(checkList(text, 2026)[0]!).toMatchObject({ status: 'invalid', kind: 'other' })
    expect(read(`${RIL} ${text}`)).toEqual([`valid ${RIL}`])
    expect(read(`${text}, ${RIL}`)).toEqual([`valid ${RIL}`])
  })
  it.each(['AGM 2015', 'AMT 2015', 'Flat 3, CTS-1814, Pune'])('ignores %j beside a CIN', (text) => {
    expect(read(`${RIL} ${text}`)).toEqual([`valid ${RIL}`])
  })
  it.each([
    [`${RIL}, XYZ-5678`, [`valid ${RIL}`, 'unusual XYZ-5678']],
    [`${RIL} AAB 2015`, [`valid ${RIL}`, 'valid AAB-2015']],
    ['LLPIN/AAA1234', ['valid AAA-1234']],
    ['AAA1234.', ['valid AAA-1234']],
    ['amy@x.com AAA-1234', ['valid AAA-1234']],
    ['AAA-1234(foo@bar.com)', ['valid AAA-1234']],
    ['<foo@bar.com>AAA-1234', ['valid AAA-1234']],
    ['LLPIN:AAA-1234/Email:foo@x.com', ['valid AAA-1234']],
    ['AAA 1234/AAB 5678', ['valid AAA-1234', 'valid AAB-5678']],
    ['AAA.1234/AAB.5678', ['valid AAA-1234', 'valid AAB-5678']],
    ['ABJ-1825/AAJ 7419/Foo LLP', ['valid ABJ-1825', 'valid AAJ-7419']],
    ['https://x.com/L1711OMH1973PLC019786', ['invalid L1711OMH1973PLC019786']],
    [`https://x.com/company/${RIL}`, [`valid ${RIL}`]],
  ])('still finds every number in %j', (text, expected) => expect(read(text)).toEqual(expected))
  it.each([
    '1. L17110MH1973PLC01978. 2. U72900KA2010PTC086596',
    'L17110MH1973PLC0197. 12 Nehru Road',
    'L17110MH1973PLC01978/2',
    'L 1 7 1 1 0 M H 1 9 7 3 P L C 0 1 9 7 8 6 7',
  ])('does not complete a CIN from the text after it in %j', (text) => {
    expect(checkList(text, 2026)[0]!.status).toBe('invalid')
  })
  it.each(['1. 72900KA2010PTC086596', '1 72900KA2010PTC086596', 'Sr 1 72900KA2010PTC086596'])('does not read the list number in %j as an L', (text) => {
    expect(checkList(text, 2026)[0]!).toMatchObject({ value: '72900KA2010PTC086596', summary: 'First letter is missing' })
    expect(checkList(text, 2026)[0]!.suggestion).toBeUndefined()
  })
  it('stays fast on one long line without spaces', () => {
    for (const piece of ['(', '<td>x</td>', 'a@', 'a.', 'www.']) {
      const start = performance.now()
      checkList(piece.repeat(200_000 / piece.length), 2026)
      expect(performance.now() - start, piece).toBeLessThan(2000)
    }
  })
  it.each([
    ['L17110MH1973P1C019786', RIL],
    ['117110MH1973PLC019786', RIL],
    ['U72200D12010PTC012345', 'U72200DL2010PTC012345'],
  ])('suggests L for the 1 in %j', (text, expected) => expect(checkList(text, 2026)[0]!.suggestion).toBe(expected))
  it('still leaves a 1 alone when no code fits', () => {
    expect(checkList('L17110MH1973P1X019786', 2026)[0]!.suggestion).toBeUndefined()
  })
})

describe('digits of other scripts', () => {
  it.each([
    ['Arabic', 'L17110MH1973PLC٠١٩٧٨٦'],
    ['Persian', 'L17110MH1973PLC۰۱۹۷۸۶'],
    ['Gujarati', 'L17110MH1973PLC૦૧૯૭૮૬'],
    ['Tamil', 'L17110MH1973PLC௦௧௯௭௮௬'],
    ['Hindi', 'L17110MH1973PLC०१९७८६'],
  ])('reads %s digits and says so', (_, typed) => {
    expect(rows(typed)).toMatchObject([{ value: RIL, status: 'valid', tidied: ['Changed special letters or digits to ordinary ones'] }])
  })
  it('leaves letters of those scripts alone', () => expect(rows('شركة ગુજરાત')).toMatchObject([{ kind: 'other', value: 'شركة ગુજરાત', tidied: [] }]))
})

describe('a CIN and an LLPIN with nothing between them', () => {
  it.each([
    [RIL + 'AAA-1234', [RIL, 'AAA-1234']],
    ['AAA-1234' + RIL, ['AAA-1234', RIL]],
    [RIL + 'AAB1234' + OLA, [RIL, 'AAB-1234', OLA]],
  ])('%s', (typed, expected) => {
    expect(values(typed)).toEqual(expected)
    expect(rows(typed).every((r) => r.status === 'valid')).toBe(true)
  })
  it.each([RIL + 'AAA-12345', RIL + 'AAA-1234-5', RIL + 'XYZ-1234'])('does not cut %s', (typed) =>
    expect(rows(typed).every((r) => r.status === 'invalid')).toBe(true),
  )
})
