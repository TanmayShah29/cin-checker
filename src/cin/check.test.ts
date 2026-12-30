import { describe, expect, it } from 'vitest'
import { check } from './check.ts'

const at = (v: string) => check(v, 2026)
const bad = (v: string) => {
  const r = at(v)
  expect(r.status, v).toBe('invalid')
  return r
}

describe('valid numbers', () => {
  it('reads the example from the brief', () => {
    expect(at('L17110MH1973PLC019786')).toMatchObject({
      kind: 'CIN',
      status: 'valid',
      facts: { entity: 'Company', listing: 'Listed', state: 'Maharashtra', year: '1973', type: 'Public company' },
    })
  })
  it.each([
    ['U63999DD2023OPC010031', 'Daman and Diu', 'One-person company'],
    ['U74999LH2021GOI011282', 'Ladakh', 'Central government company'],
    ['U64199GJ2023PLN142390', 'Gujarat', 'Nidhi company'],
    ['U72200UW2014PTC256827', 'Uttar Pradesh (Noida office)', 'Private company'],
    ['U22210GJ1880PLC000002', 'Gujarat', 'Public company'],
  ])('reads the real company %s', (cin, state, type) => {
    expect(at(cin)).toMatchObject({ status: 'valid', facts: { state, type } })
  })
  it('does not invent a state or year for an LLP', () => {
    const r = at('AAA-1234')
    expect(r).toMatchObject({ kind: 'LLPIN', status: 'valid', facts: { entity: 'LLP' } })
    expect(r.facts.state).toBe('Not part of an LLPIN')
    expect(r.facts.year).toBe('Not part of an LLPIN')
  })
  it('accepts this year and rejects next year', () => {
    expect(at('U72200KA2026PTC012345').status).toBe('valid')
    expect(bad('U72200KA2027PTC012345').problems[0]!.title).toBe('Year is in the future')
  })
})

describe('real but unusual numbers are accepted with a note', () => {
  it.each([
    ['L85101GJ1989PTC058691', 'private companies cannot be listed'],
    ['U27100GJ2005NIL045428', 'no company type was recorded'],
    ['U72900PN2014SFC151895', 'not a documented company type'],
    ['U99999MH9999PLC000067', 'real year is unknown'],
  ])('%s', (cin, note) => {
    const r = at(cin)
    expect(r.status).toBe('unusual')
    expect(r.notes.join(' ')).toContain(note)
  })
})

it.each([['MAR-2024', 'month and year'], ['INR-5000', 'starts with I']])('%s has the right format but gets a note', (v, note) => {
  expect(at(v)).toMatchObject({ kind: 'LLPIN', status: 'unusual' })
  expect(at(v).notes[0]).toContain(note)
})

describe('says exactly what is wrong in a 21-character number', () => {
  it.each([
    ['X17110MH1973PLC019786', 'Wrong first letter', 0, 1],
    ['U72200XX2010PTC012345', 'Unknown state code', 6, 8],
    ['U72200KA2099PTC012345', 'Year is in the future', 8, 12],
    ['U72200KA1700PTC012345', 'Year is too early', 8, 12],
    ['U72200KA2010ABC012345', 'Unknown company type', 12, 15],
    ['U1111PMH1995PTC084504', 'Digit expected in the industry code', 5, 6],
    ['U7290-MH2003PTC138551', 'Digit expected in the industry code', 5, 6],
  ])('%s: %s', (cin, title, start, end) => {
    const r = bad(cin)
    expect(r.problems).toHaveLength(1)
    expect(r.problems[0]).toMatchObject({ title, start, end })
  })
  it('reports every problem, in reading order, and still reads the good parts', () => {
    const r = bad('X72200XX2099PTC012345')
    expect(r.problems.map((p) => p.start)).toEqual([0, 6, 8])
    expect(r.facts).toMatchObject({ listing: null, state: null, year: null, type: 'Private company' })
  })
})

it('warns that the register itself has slips at character 6, but only there', () => {
  expect(bad('U1111PMH1995PTC084504').notes.join()).toContain('26 old, struck-off companies')
  expect(bad('U111P1MH1995PTC084504').notes).toEqual([])
  expect(bad('L1711OMH1973PLC019786').notes).toEqual([])
})

describe('suggestions', () => {
  it.each([
    ['L1711OMH1973PLC019786', 'L17110MH1973PLC019786'],
    ['L17110MH1973PCL019786', 'L17110MH1973PLC019786'],
    ['L17110HM1973PLC019786', 'L17110MH1973PLC019786'],
    ['U72200KA2010PVT012345', 'U72200KA2010PTC012345'],
    ['L17110MH1973PLC19786', 'L17110MH1973PLC019786'],
    ['L17110МH1973PLC019786', 'L17110MH1973PLC019786'],
    ['AAF-63O8', 'AAF-6308'],
    ['ААА-1234', 'AAA-1234'],
  ])('%s gives %s', (typed, expected) => {
    expect(bad(typed).suggestion).toBe(expected)
  })
  it('offers nothing when the right character cannot be known', () => {
    expect(bad('U1111PMH1995PTC084504').suggestion).toBeUndefined()
    expect(bad('U72200XX2010PTC012345').suggestion).toBeUndefined()
  })
})

describe('wrong length', () => {
  it('names the part that is short', () => {
    const p = bad('L17110MH1973PLC01978').problems
    expect(p).toHaveLength(1)
    expect(p[0]!.title).toBe('Registration number is too short')
    expect(p[0]!.detail).toContain('20 characters')
    expect(p[0]!.detail).toContain('has 5 digits but needs 6')
  })
  it('names the part that is long', () => {
    expect(bad('L171100MH1973PLC019786').problems[0]!.title).toBe('Industry code is too long')
  })
  it('reports the other errors too, and reads the good parts', () => {
    const r = bad('L17110XX2050ABC01978')
    expect(r.problems.map((p) => p.title)).toEqual([
      'Unknown state code', 'Year is in the future', 'Unknown company type', 'Registration number is too short',
    ])
    expect(bad('17110MH1973PLC19786').problems.map((p) => p.title)).toEqual(['First letter is missing', 'Registration number is too short'])
    expect(bad('L17110MH1973PLC01978').facts).toMatchObject({ listing: 'Listed', state: 'Maharashtra', year: '1973' })
  })
  it('explains 21 characters whose parts are the wrong size', () => {
    expect(bad('L1711MH1973PLC0197866').problems.map((p) => p.title)).toEqual(['Industry code is too short', 'Registration number is too long'])
  })
  it.each([['L17110MH1973PLC019786X', 21], ['L17110MH1973PLC#019786', 15]])('points at the extra character in %s', (v, start) => {
    expect(bad(v)).toMatchObject({ problems: [{ title: 'One extra character', start }], suggestion: 'L17110MH1973PLC019786' })
  })
  it.each([['L1711OMH1973PLC01978', 'Digit expected in the industry code', 5], ['L17110МH1973PLC01978', 'Letter from another alphabet', 6]])(
    'explains both a wrong character and a missing digit in %s',
    (v, title, start) => {
      expect(bad(v).problems).toMatchObject([{ title, start }, { title: 'Registration number is too short', start: 15 }])
    },
  )
  it('does not blame a lost zero when the zero is there', () => {
    expect(bad('L17110MH1973PLC01978').suggestion).toBeUndefined()
  })
  it('spots a missing first letter', () => {
    expect(bad('17110MH1973PLC019786').problems[0]!.title).toBe('First letter is missing')
  })
  it('counts LLPIN letters and digits', () => {
    expect(bad('AAA-123').problems[0]!.detail).toContain('ends with 4 digits')
    expect(bad('AA-1234').problems[0]!.detail).toContain('starts with 3 letters')
  })
})

describe('other numbers are named, not just rejected', () => {
  it.each([
    ['F01518', 'an FCRN'],
    ['ABCPX1234Z', 'a PAN'],
    ['27ABCPX1234Z1Z5', 'a GSTIN'],
    ['01234567', 'probably a DIN'],
  ])('%s is %s', (v, what) => expect(bad(v).problems[0]!.title).toContain(what))
  it.each(['Reliance Industries', 'hello', '12345'])('%s is explained', (v) => {
    expect(bad(v).problems[0]!.detail).toContain('A CIN has 21 characters')
  })
})

describe('one extra letter or digit inside a part', () => {
  it.each([
    ['LL17110MH1973PLC019786', 'L17110MH1973PLC019786'],
    ['L17110MMH1973PLC019786', 'L17110MH1973PLC019786'],
    ['U72200KA2010PPTC012345', 'U72200KA2010PTC012345'],
    ['U999999MH2010PTC012345', 'U99999MH2010PTC012345'],
  ])('%s has one likely fix', (typed, fixed) => expect(bad(typed).suggestion).toBe(fixed))
  it.each(['UL17110MH1973PLC019786', 'L171100MH1973PLC019786', 'L17110MH19973PLC019786', 'L17110MH1973PLC0197866', 'LLL17110MH1973PLC019786'])(
    '%s could be several numbers, so nothing is suggested',
    (typed) => expect(bad(typed).suggestion).toBeUndefined(),
  )
})

describe('many lookalike characters at once', () => {
  it.each([
    ['LI7II0MHI973PLC0I9786', 'L17110MH1973PLC019786', 5],
    ['U7Z2OOKAZO1OPTCO1Z34S', 'U72200KA2010PTC012345', 9],
    ['LII110MHI973PLC019786', 'L11110MH1973PLC019786', 3],
  ])('%s is explained character by character', (typed, fixed, slips) => {
    const r = bad(typed)
    expect(r).toMatchObject({ kind: 'CIN', suggestion: fixed })
    expect(r.problems).toHaveLength(slips)
  })
  it.each(['LI7II0XXI973PLC0I9786', 'SOLILOQUIZOBLISSZOOLS', 'L17110MHPLC1973019786'])('%s is not taken for one', (typed) =>
    expect(bad(typed).suggestion).toBeUndefined(),
  )
  it('still sees parts of the wrong size', () =>
    expect(bad('L1711MH1973PLC0197866').problems.map((p) => p.title)).toEqual(['Industry code is too short', 'Registration number is too long']))
})
