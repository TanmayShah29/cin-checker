import { describe, expect, it } from 'vitest'
import { check } from '../cin/check.ts'
import { cellView, factsLine, fixLabel, reason, RESULT_WORDS, messages, numberRuns, partViews } from './present.ts'

const at = (v: string) => check(v, 2026)
const wrongText = (v: string) => numberRuns(at(v)).filter((r) => r.wrong).map((r) => r.text)
const parts = (v: string) => partViews(at(v)).map((p) => `${p.runs.map((r) => r.text).join('')}:${p.meaning}`)

describe('the number', () => {
  it('marks only what is wrong', () => {
    expect(wrongText('L17110MH1973PLC019786')).toEqual([])
    expect(wrongText('L1711OMH1973PLC019786')).toEqual(['O'])
    expect(wrongText('U72200XX2050PTC012345')).toEqual(['XX', '2050'])
    expect(wrongText('17110MH1973PLC019786')).toEqual(['?'])
  })
  it('cuts very long text short', () => expect(numberRuns(at('x'.repeat(5000))).map((r) => r.text).join('')).toHaveLength(41))
})

describe('the parts', () => {
  it('names each part and what it means', () => {
    expect(parts('L17110MH1973PLC019786')).toEqual(['L:Listed', '17110:', 'MH:Maharashtra', '1973:', 'PLC:Public company', '019786:'])
  })
  it('follows the rules when parts have the wrong size', () => {
    expect(parts('L1711MH1973PLC0197866')).toEqual(['L:Listed', '1711:Wrong', 'MH:Maharashtra', '1973:', 'PLC:Public company', '0197866:Wrong'])
    expect(parts('17110MH1973PLC019786')[0]).toBe('?:Missing')
    expect(parts('L1711OMH1973PLC01978')[1]).toBe('1711O:Wrong')
  })
  it('gives none when they cannot be told apart', () => expect(parts('Reliance')).toEqual([]))
})

describe('table cells', () => {
  it('says Wrong only for the part that is wrong', () => {
    const r = at('U72200XX2050PTC012345')
    expect(cellView(r, 'state').text).toBe('Wrong')
    expect(cellView(r, 'type').text).toBe('Private company')
  })
  it('still reads a number with one extra character', () => {
    const r = at('L17110MH1973PLC019786X')
    expect(cellView(r, 'state').text).toBe('Maharashtra')
    expect(parts(r.value).at(-1)).toBe('019786X:Wrong')
    expect(parts('L17110MH1973PLC#019786').map((p) => p.split(':')[0])).toEqual(['L', '17110', 'MH', '1973', 'PLC#', '019786'])
  })
  it('says Missing for a missing first letter', () => {
    expect(cellView(at('17110MH1973PLC019786'), 'listing').text).toBe('Missing')
  })
  it('shows a damaged LLPIN as an LLP without a state', () => {
    expect(cellView(at('AAF-63O8'), 'type').text).toBe('Limited liability partnership')
    expect(cellView(at('AAF-63O8'), 'state').title).toBe('Not part of an LLPIN')
  })
})

describe('the second line of a row', () => {
  it('says why a number is not valid', () => {
    expect(reason(at('L1711OMH1973PLC019786'))).toBe('Digit expected in the industry code')
    expect(reason(at('U72200XX2050PTC012345'))).toBe('Unknown state code, and 1 more problem')
    expect(reason(at('L17110MH1973PLC019786'))).toBeNull()
  })
  it('calls an unusual number valid, and says what is unusual', () => {
    const r = at('L85101GJ1989PTC058691')
    expect(RESULT_WORDS[r.status]).toBe('Valid')
    expect(reason(r)).toMatch(/^Unusual: it says listed/)
  })
  it.each([
    ['L17110MH1973PLC019786', 'Listed · Maharashtra · 1973 · Public company'],
    ['L85101GJ1989PTC058691', 'Unusual · Listed · Gujarat · 1989 · Private company'],
    ['U99999MH9999PLC000067', 'Unusual · Unlisted · Maharashtra · Year not recorded · Public company'],
    ['AAA-1234', 'Limited liability partnership'],
  ])('%s: %s', (v, line) => expect(factsLine(at(v))).toBe(line))
})

describe('the fix button', () => {
  it.each([
    ['L1711OMH1973PLC019786', 'Change letter O to digit 0'],
    ['L17110MH1973PLC19786', 'Use L17110MH1973PLC019786'],
    ['L1711ОMH1973PLC019786', 'Change to digit 0'],
    ['L17110МH1973PLC019786', 'Change to an English M'],
  ])('%s: %s', (v, label) => expect(fixLabel(at(v))).toBe(label))
})

it('always says that a correct number may not exist', () => {
  for (const v of ['L17110MH1973PLC019786', 'AAA-1234', 'U99999MH9999PLC000067']) expect(messages(at(v))[0]!.detail).toContain('does not confirm that it exists')
})
