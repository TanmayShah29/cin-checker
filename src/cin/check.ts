import { STATES, TYPES, TYPE_MIXUPS } from './codes.ts'
import type { Facts, Part, PartName, Problem, Result } from './types.ts'

const CIN_LENGTH = 21
/** India's first law for registering companies was passed in 1850. */
const FIRST_YEAR = 1850
/** The register uses 9999 when the year is unknown. */
const YEAR_UNKNOWN = '9999'

const PARTS = [
  { name: 'listing letter', start: 0, end: 1, digits: false },
  { name: 'industry code', start: 1, end: 6, digits: true },
  { name: 'state code', start: 6, end: 8, digits: false },
  { name: 'year', start: 8, end: 12, digits: true },
  { name: 'company type', start: 12, end: 15, digits: false },
  { name: 'registration number', start: 15, end: 21, digits: true },
] as const

const PART_NAMES: PartName[] = ['listing', 'industry', 'state', 'year', 'type', 'registration']
const CIN_PARTS: Part[] = PARTS.map(({ start, end }, i) => ({ name: PART_NAMES[i]!, start, end }))

const LETTER_TO_DIGIT: Record<string, string> = { O: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', B: '8' }
const DIGIT_TO_LETTER: Record<string, string> = { 0: 'O', 1: 'I', 2: 'Z', 5: 'S', 8: 'B' }
/** Greek and Cyrillic capitals that look the same as English ones. */
const LOOKALIKES: Record<string, string> = {
  А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', І: 'I', К: 'K', М: 'M', О: 'O', Р: 'P', Т: 'T', Х: 'X',
  Α: 'A', Β: 'B', Ε: 'E', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Χ: 'X',
}

/** The codes each lettered part of a CIN may hold. */
const CODES: Partial<Record<(typeof PARTS)[number]['name'], string[]>> = {
  'listing letter': ['L', 'U'],
  'state code': Object.keys(STATES),
  'company type': Object.keys(TYPES),
}

export const CIN_SHAPE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/
const LLPIN_SHAPE = /^[A-Z]{3}-[0-9]{4}$/

/** 26 struck-off companies in the government data have a letter or a symbol as character 6. */
const REGISTER_SLIP =
  'The government register itself has 26 old, struck-off companies with a slip in this exact place. If this came from an official document, search for the company by name.'

const NO_FACTS: Facts = { entity: null, listing: null, state: null, year: null, type: null }

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** "Character 7" or "Characters 7–8", counted from 1 as a person would. */
const place = (start: number, end: number) =>
  end - start === 1 ? `Character ${start + 1}` : `Characters ${start + 1}–${end}`

/** Checks one tidied number. `thisYear` is passed in so that tests do not depend on the clock. */
export function check(value: string, thisYear: number): Result {
  if (LLPIN_SHAPE.test(value)) return validLlpin(value)
  const other = otherNumber(value)
  if (other) return invalid(value, 'other', [other])
  if (looksLikeLlpin(value)) return brokenLlpin(value)
  if (looksLikeCin(value)) {
    return [...value].length === CIN_LENGTH && (hasOnlyLookalikes(value) || !partsAreMisSized(value)) ? checkCin(value, thisYear) : wrongSize(value, thisYear)
  }
  return invalid(value, 'other', [unrecognised(value)])
}

function invalid(value: string, kind: Result['kind'], problems: Problem[], facts = NO_FACTS, suggestion?: string): Result {
  const first = problems[0]!
  const summary = problems.length === 1 ? first.title : `${first.title}, and ${count(problems.length - 1, 'more problem')}`
  return { value, kind, status: 'invalid', summary, facts, parts: [], problems, notes: [], ...(suggestion && { suggestion }) }
}

// ---------- CIN ----------

const howMany = (v: string, what: RegExp) => v.match(what)?.length ?? 0

/** A CIN with too many digits at its end. */
const LONG_SERIAL = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{7,25}$/

/** Close enough to a CIN that its mistakes are worth explaining: a year between letters, or the usual start. */
export function looksLikeCin(typed: string): boolean {
  const v = asciiLookalikes(typed)
  return hasOnlyLookalikes(v) || (
    v.length >= 12 && (v.length <= 30 || LONG_SERIAL.test(v)) && howMany(v, /[0-9]/g) >= 7 && howMany(v, /[A-Z]/g) >= 3 &&
    /[A-Z]{2}[0-9]{4}[A-Z]{3}|^[A-Z]?[0-9]{4,6}[^0-9]/.test(v)
  )
}

const LOOKALIKE_SHAPE = /^[LU1][0-9OQILZSB]{5}[A-Z0-9]{2}[0-9OQILZSB]{4}[A-Z0-9]{3}[0-9OQILZSB]{6}$/

/** True when swapping letters and digits that look alike, however many, gives a CIN with a known state and type. */
function hasOnlyLookalikes(typed: string): boolean {
  const v = asciiLookalikes(typed)
  // A year in the future is still a CIN, and is reported as its own problem.
  return LOOKALIKE_SHAPE.test(v) && !CIN_SHAPE.test(v) && checkCin(v, Number(YEAR_UNKNOWN)).suggestion !== undefined
}

export const asciiLookalikes = (v: string) => [...v].map((c) => LOOKALIKES[c] ?? c).join('')

function checkCin(cin: string, thisYear: number): Result {
  const problems: Problem[] = []
  const bad = new Set<string>()
  const fixed = [...cin]

  for (const part of PARTS) {
    for (let i = part.start; i < part.end; i++) {
      const found = fixed[i]!
      if ((part.digits ? /[0-9]/ : /[A-Z]/).test(found)) continue
      bad.add(part.name)
      problems.push(wrongCharacter(found, i, part.name, part.digits))
      const latin = LOOKALIKES[found] ?? found
      fixed[i] = (part.digits ? LETTER_TO_DIGIT[latin] : (DIGIT_TO_LETTER[latin] ?? LOOKALIKES[found])) ?? found
    }
    // A 1 may stand for I or L. The known codes decide which.
    const possible = CODES[part.name]?.filter((code) =>
      [...code].every((c, i) => (cin[part.start + i] === '1' ? c === 'I' || c === 'L' : c === fixed[part.start + i])),
    )
    if (bad.has(part.name) && possible?.length === 1) fixed.splice(part.start, part.end - part.start, ...possible[0]!)
  }

  const typed = [...cin]
  const text = (from: number, to: number) => typed.slice(from, to).join('')
  const letter = typed[0]!
  const yearText = text(8, 12)
  const typeCode = text(12, 15)
  const facts: Facts = { ...NO_FACTS, entity: 'Company' }
  CODE_CHECKS.forEach((codeCheck) => {
    const part = PARTS[codeCheck.part]
    if (bad.has(part.name)) return
    const read = codeCheck.read(text(part.start, part.end), part.start, thisYear)
    if (read.problem) problems.push(read.problem)
    else facts[codeCheck.fact] = read.fact!
    if (read.fix) fixed.splice(part.start, part.end - part.start, ...read.fix)
  })

  problems.sort((a, b) => (a.start ?? 0) - (b.start ?? 0))
  if (problems.length) {
    const suggestion = fixed.join('')
    const usable = suggestion !== cin && CIN_SHAPE.test(suggestion) && check(suggestion, thisYear).status !== 'invalid'
    const result = { ...invalid(cin, 'CIN', problems, facts, usable ? suggestion : undefined), parts: CIN_PARTS }
    if (!usable && problems.every((p) => p.start === 5)) result.notes.push(REGISTER_SLIP)
    return result
  }

  const type = TYPES[typeCode]!
  const state = STATES[text(6, 8)]!
  const notes: string[] = []
  if (letter === 'L' && type.isPrivate) {
    notes.push(
      `It says listed (L), but ${typeCode} is a private type, and private companies cannot be listed. One of the two may be out of date. A few real companies have this mix.`,
    )
  }
  if (yearText === YEAR_UNKNOWN) {
    notes.push('The year is 9999, which the register uses when the real year is unknown. We found it on 103 real, mostly closed, companies.')
  }
  if (type.rare) notes.push(type.rare)

  const summary = `${letter === 'L' ? 'Listed' : 'Unlisted'} company, ${state.state}, ${yearText === YEAR_UNKNOWN ? 'year not recorded' : yearText}`
  return { value: cin, kind: 'CIN', status: notes.length ? 'unusual' : 'valid', summary, facts, parts: CIN_PARTS, problems: [], notes }
}

interface CodeReading {
  fact?: string
  problem?: Problem
  /** Likely intended code, for the suggestion. */
  fix?: string
}

/** Reads the four parts that carry a code. `at` is where the part starts in the typed text. */
const CODE_CHECKS: { part: 0 | 2 | 3 | 4; fact: 'listing' | 'state' | 'year' | 'type'; read: (code: string, at: number, thisYear: number) => CodeReading }[] = [
  { part: 0, fact: 'listing', read: readListing },
  { part: 2, fact: 'state', read: readState },
  { part: 3, fact: 'year', read: readYear },
  { part: 4, fact: 'type', read: readType },
]

function readListing(code: string, at: number): CodeReading {
  if (code === 'L' || code === 'U') return { fact: code === 'L' ? 'Listed' : 'Unlisted' }
  const detail = `${place(at, at + 1)} is “${code}”. It must be L for a listed company or U for an unlisted one.`
  return { problem: { title: 'Wrong first letter', detail, start: at, end: at + 1 } }
}

function readState(code: string, at: number): CodeReading {
  const known = STATES[code]
  if (known) return { fact: known.state + (known.office ? ` (${known.office} office)` : '') }
  const swapped = code[1]! + code[0]!
  const detail = `${place(at, at + 2)} are “${code}”, which is not a state code we know. Examples are MH for Maharashtra and DL for Delhi.`
  return { problem: { title: 'Unknown state code', detail, start: at, end: at + 2 }, ...(STATES[swapped] && { fix: swapped }) }
}

function readYear(code: string, at: number, thisYear: number): CodeReading {
  if (code === YEAR_UNKNOWN) return { fact: 'Not recorded' }
  const year = Number(code)
  if (year >= FIRST_YEAR && year <= thisYear) return { fact: code }
  const late = year > thisYear
  const reason = late ? `, but it is only ${thisYear}.` : `. India had no law for registering companies before ${FIRST_YEAR}.`
  const title = late ? 'Year is in the future' : 'Year is too early'
  return { problem: { title, detail: `${place(at, at + 4)} say ${code}${reason}`, start: at, end: at + 4 } }
}

function readType(code: string, at: number): CodeReading {
  const known = TYPES[code]
  if (known) return { fact: known.name }
  const meant = TYPE_MIXUPS[code] ?? sameLetters(code)
  const detail = `${place(at, at + 3)} are “${code}”, which is not a company type we know. Common ones are PTC for private and PLC for public.`
  return { problem: { title: 'Unknown company type', detail, start: at, end: at + 3 }, ...(meant && { fix: meant }) }
}

function wrongCharacter(found: string, index: number, part: string, digits: boolean): Problem {
  const wanted = digits ? 'a digit' : 'a letter'
  const latin = LOOKALIKES[found]
  if (latin) {
    return {
      title: 'Letter from another alphabet',
      detail: `Character ${index + 1} looks like an English ${latin} but is from another alphabet. The ${part} needs ${digits ? 'a digit' : 'an English letter'} here.`,
      start: index,
      end: index + 1,
    }
  }
  const type = /[A-Z]/.test(found) ? 'the letter ' : /[0-9]/.test(found) ? 'the digit ' : ''
  return {
    title: `${digits ? 'Digit' : 'Letter'} expected in the ${part}`,
    detail: `Character ${index + 1} is ${type}“${found}”. The ${part} ${part === 'listing letter' ? 'must be L (listed) or U (unlisted)' : `needs ${wanted} here`}.`,
    start: index,
    end: index + 1,
  }
}

/** A known type with the same letters in another order, so PCL gives PLC. */
function sameLetters(code: string): string | undefined {
  const sorted = (s: string) => [...s].sort().join('')
  const matches = Object.keys(TYPES).filter((t) => sorted(t) === sorted(code))
  return matches.length === 1 ? matches[0] : undefined
}

/** Splits into listing, industry, state, year, type and serial by where letters and digits change. The first may be missing. */
function splitParts(value: string): string[] | undefined {
  return /^([A-Z]*)([0-9]+)([A-Z]+)([0-9]+)([A-Z]+)([0-9]+)$/.exec(value)?.slice(1)
}

/**
 * True when 21 characters hold six parts of the wrong sizes, as in a digit lost from one part and added to another.
 * With only one or two characters out of place, a mistyped character is the simpler explanation.
 */
function partsAreMisSized(value: string): boolean {
  if (!splitParts(value)) return false
  const misplaced = PARTS.flatMap((part) =>
    [...value.slice(part.start, part.end)].filter((c) => /[0-9]/.test(c) !== part.digits),
  )
  return misplaced.length > 2
}

function wrongSize(value: string, thisYear: number): Result {
  const chars = [...value]
  const difference = Math.abs(chars.length - CIN_LENGTH)
  const few = chars.length < CIN_LENGTH
  const total = difference
    ? `This has ${count(chars.length, 'character')}. A CIN has ${CIN_LENGTH}, so ${count(difference, 'character')} ${difference === 1 ? 'is' : 'are'} ${few ? 'missing' : 'extra'}.`
    : `This has the right total of ${CIN_LENGTH} characters, but the parts inside are the wrong size.`
  const stray = few ? undefined : straySymbols(value, thisYear)
  if (stray) return stray
  const plain = splitParts(value)?.map((p) => [...p])
  const wrongParts = plain?.filter((p, i) => p.length !== sizeOf(PARTS[i]!)).length ?? Infinity
  const extra = wrongParts > 1 ? extraCharacter(value, total, thisYear) : undefined
  if (extra) return extra
  const parts = wrongParts > 1 ? (alignParts(chars, wrongParts) ?? plain) : plain
  if (!parts) {
    const cut = few ? cutShort(value, total, thisYear) : undefined
    if (cut) return cut
    const order = 'The order is 1 letter, 5 digits, 2 letters, 4 digits, 3 letters, 6 digits.'
    return invalid(value, 'CIN', [{ title: `${count(difference, 'character')} too ${few ? 'few' : 'many'}`, detail: `${total} ${order}` }])
  }

  const problems: Problem[] = []
  const sizes: Problem[] = []
  const facts: Facts = { ...NO_FACTS, entity: 'Company' }
  const spans: Part[] = []
  let at = 0
  PARTS.forEach((part, i) => {
    const typed = parts[i]!.join('')
    const size = parts[i]!.length
    const start = at
    const end = (at += size)
    const needs = sizeOf(part)
    spans.push({ name: PART_NAMES[i]!, start, end })
    const slips = parts[i]!.flatMap((c, j) => (fits(c, part.digits) ? [] : [wrongCharacter(c, start + j, part.name, part.digits)]))
    problems.push(...slips)
    if (size === needs) {
      if (slips.length) return
      const codeCheck = CODE_CHECKS.find((c) => c.part === i)
      const read = codeCheck?.read(typed, start, thisYear)
      if (read?.problem) problems.push(read.problem)
      else if (codeCheck) facts[codeCheck.fact] = read!.fact!
      return
    }
    const unit = part.digits ? 'digit' : 'letter'
    const problem: Problem = typed
      ? {
          title: `${capital(part.name)} is too ${size < needs ? 'short' : 'long'}`,
          detail: `${place(start, end)}, “${typed}”: the ${part.name} has ${count(size, slips.length ? 'character' : unit)} but needs ${needs}.`,
          start,
          end,
        }
      : { title: 'First letter is missing', detail: 'The number should start with L (listed) or U (unlisted).' }
    sizes.push(problem)
    problems.push(problem)
  })

  const serial = parts[5]!.join('')
  let suggestion: string | undefined
  if (problems.length === 1 && serial.length < 6 && !serial.startsWith('0')) {
    const padded = value.slice(0, -serial.length) + serial.padStart(6, '0')
    if (check(padded, thisYear).status !== 'invalid') {
      suggestion = padded
      sizes[0]!.detail += ' A zero at the front may have been lost, which can happen in spreadsheets.'
    }
  }
  const long = parts.findIndex((p, i) => p.length === sizeOf(PARTS[i]!) + 1)
  if (problems.length === 1 && long >= 0) suggestion = withoutOneExtra(chars, spans[long]!, thisYear)
  sizes[0]!.detail = `${total} ${sizes[0]!.detail}`
  return { ...invalid(value, 'CIN', problems, facts, suggestion), parts: spans }
}

/** Removes one character from a part that is one too long, if only one correct number can come of it. */
function withoutOneExtra(chars: string[], part: Part, thisYear: number): string | undefined {
  const possible = new Set<string>()
  for (let i = part.start; i < part.end; i++) {
    const shorter = chars.toSpliced(i, 1).join('')
    if (check(shorter, thisYear).status !== 'invalid') possible.add(shorter)
  }
  return possible.size === 1 ? [...possible][0] : undefined
}

/** Points at two or more symbols if a CIN, right or wrong, is left without them. */
function straySymbols(value: string, thisYear: number): Result | undefined {
  const without = value.replace(/[^\p{L}\p{N}]/gu, '')
  if (value.length - without.length < 2) return undefined
  const rest = check(without, thisYear)
  if (rest.kind !== 'CIN') return undefined
  const problems = [...value.matchAll(/[^\p{L}\p{N}]+/gu)].map((m): Problem => {
    const start = [...value.slice(0, m.index)].length
    const end = start + [...m[0]].length
    return { title: `Extra ${end - start === 1 ? 'symbol' : 'symbols'}`, detail: `${place(start, end)}, “${m[0]}”, ${end - start === 1 ? 'does' : 'do'} not belong there.`, start, end }
  })
  // Without the symbols the positions would differ, so other mistakes are only named.
  const notes = rest.problems.length ? [`Once the symbols are removed, this still needs fixing: ${rest.problems.map((p) => p.title.toLowerCase()).join(', ')}.`] : []
  return { ...invalid(value, 'CIN', problems, rest.facts, rest.status === 'invalid' ? rest.suggestion : without), notes }
}

/** Reads the parts that are there when a number is right as far as it goes, but stops before its last part. */
function cutShort(value: string, total: string, thisYear: number): Result | undefined {
  if (!/^[LU][0-9]{5}[A-Z]{2}(?:[0-9]{1,4}|[0-9]{4}[A-Z]{1,3})$/.test(value)) return undefined
  const size = value.length
  const parts = CIN_PARTS.map(({ name, start, end }) => ({ name, start: Math.min(start, size), end: Math.min(end, size) }))
  const facts: Facts = { ...NO_FACTS, entity: 'Company' }
  const problems: Problem[] = []
  for (const { part, fact, read } of CODE_CHECKS) {
    const { start, end } = parts[part]!
    if (end - start < sizeOf(PARTS[part])) continue
    const found = read(value.slice(start, end), start, thisYear)
    if (found.problem) problems.push(found.problem)
    else facts[fact] = found.fact!
  }
  const short = PARTS.findIndex((p) => p.end > size)
  const part = PARTS[short]!
  const begun = size > part.start
  const where = begun ? `It stops partway through the ${part.name}.` : `It stops before the ${part.name}.`
  problems.push({ title: 'The end is missing', detail: `${total} ${where}`, ...(begun && { start: part.start, end: size }) })
  return { ...invalid(value, 'CIN', problems, facts), parts }
}

const sizeOf = (part: (typeof PARTS)[number]) => part.end - part.start
const fits = (c: string, digits: boolean) => (digits ? /^[0-9]$/ : /^[A-Z]$/).test(c)

/**
 * Splits by size instead: one part takes all the missing or extra characters, and the rest are exact.
 * Used when that explains the number with fewer mistakes, as in a letter O typed for a zero plus a lost digit.
 */
function alignParts(chars: string[], mistakesToBeat: number): string[][] | undefined {
  let best: string[][] | undefined
  let fewest = Math.min(mistakesToBeat, 4)
  PARTS.forEach((_, stretched) => {
    const sizes = PARTS.map((p, i) => sizeOf(p) + (i === stretched ? chars.length - CIN_LENGTH : 0))
    if (sizes[stretched]! < 1) return
    let at = 0
    const parts = sizes.map((size) => chars.slice(at, (at += size)))
    const mistakes = 1 + parts.flatMap((p, i) => p.filter((c) => !fits(c, PARTS[i]!.digits))).length
    if (mistakes < fewest) [best, fewest] = [parts, mistakes]
  })
  return best
}

/** Points at one character if removing it gives a well-formed CIN. */
function extraCharacter(value: string, total: string, thisYear: number): Result | undefined {
  const chars = [...value]
  const extra = chars.findIndex((_, i) => CIN_SHAPE.test(chars.toSpliced(i, 1).join('')))
  if (extra < 0) return undefined
  const without = chars.toSpliced(extra, 1).join('')
  const detail = `${total} Character ${extra + 1}, “${chars[extra]}”, does not belong there.`
  const rest = check(without, thisYear)
  const starts = CIN_PARTS.map((p) => (p.start > 0 && p.start >= extra ? p.start + 1 : p.start))
  const parts = CIN_PARTS.map((p, i) => ({ name: p.name, start: starts[i]!, end: starts[i + 1] ?? chars.length }))
  // The other parts are read again where they stand, so that their positions are right.
  const others = CODE_CHECKS.flatMap(({ part, read }) => {
    const { start, end } = parts[part]!
    return extra >= start && extra < end ? [] : (read(chars.slice(start, end).join(''), start, thisYear).problem ?? [])
  })
  const problems = [{ title: 'One extra character', detail, start: extra, end: extra + 1 }, ...others].sort((a, b) => a.start! - b.start!)
  return { ...invalid(value, 'CIN', problems, rest.facts, rest.status === 'invalid' ? rest.suggestion : without), parts }
}

// ---------- LLPIN ----------

const llpinParts = (value: string): Part[] => {
  const dash = [...value].indexOf('-')
  return [{ name: 'letters', start: 0, end: dash }, { name: 'number', start: dash + 1, end: [...value].length }]
}

const MONTH_AND_YEAR = /^(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)-(?:19|20)[0-9]{2}$/

function validLlpin(value: string): Result {
  const notes: string[] = []
  if (MONTH_AND_YEAR.test(value)) notes.push('This has the format of an LLPIN, but it may be a month and year.')
  else if (value[0] !== 'A') {
    notes.push(
      `The format is right, but it starts with ${value[0]}. All 268,222 real LLPINs in our government data start with A, so check that this is an LLPIN.`,
    )
  }
  return {
    value,
    kind: 'LLPIN',
    status: notes.length ? 'unusual' : 'valid',
    summary: 'Limited liability partnership (LLP)',
    facts: {
      entity: 'LLP',
      listing: 'Does not apply to LLPs',
      state: 'Not part of an LLPIN',
      year: 'Not part of an LLPIN',
      type: 'Limited liability partnership',
    },
    parts: llpinParts(value),
    problems: [],
    notes,
  }
}

export function looksLikeLlpin(typed: string): boolean {
  const v = asciiLookalikes(typed)
  return /^[A-Z0-9]{2,4}-[A-Z0-9]{2,6}$/.test(v) && /^[^-]*[A-Z]/.test(v) && /-.*[0-9]/.test(v)
}

function brokenLlpin(value: string): Result {
  const [letters = '', digits = ''] = value.split('-')
  const problems: Problem[] = []
  if (letters.length !== 3) {
    problems.push({
      title: `Too ${letters.length < 3 ? 'few' : 'many'} letters`,
      detail: `“${letters}” has ${count(letters.length, 'character')}. An LLPIN starts with 3 letters, as in AAA-1234.`,
      start: 0,
      end: letters.length,
    })
  }
  if (digits.length !== 4) {
    problems.push({
      title: `Too ${digits.length < 4 ? 'few' : 'many'} digits`,
      detail: `“${digits}” has ${count(digits.length, 'character')}. An LLPIN ends with 4 digits, as in AAA-1234.`,
      start: letters.length + 1,
      end: value.length,
    })
  }
  ;[...value].forEach((found, i) => {
    if (i < letters.length && !/[A-Z]/.test(found)) problems.push(wrongCharacter(found, i, 'first half of an LLPIN', false))
    if (i > letters.length && !/[0-9]/.test(found)) problems.push(wrongCharacter(found, i, 'second half of an LLPIN', true))
  })
  const latin = (c: string) => LOOKALIKES[c] ?? c
  const fixed =
    [...letters].map((c) => DIGIT_TO_LETTER[c] ?? latin(c)).join('') + '-' + [...digits].map((c) => LETTER_TO_DIGIT[latin(c)] ?? c).join('')
  const facts = { ...NO_FACTS, entity: 'LLP', type: 'Limited liability partnership' }
  return { ...invalid(value, 'LLPIN', problems, facts, LLPIN_SHAPE.test(fixed) ? fixed : undefined), parts: llpinParts(value) }
}

// ---------- Everything else ----------

/** An FCRN is always worth reporting. Tax and director numbers are skipped when a CIN or LLPIN is on the same line. */
export const isOtherNumber = (v: string, besideGood: boolean) => (besideGood ? /^F[0-9]{5}$/.test(v) : !!otherNumber(v))

function otherNumber(v: string): Problem | undefined {
  const is = (what: string, detail: string): Problem => ({ title: `This is ${what}, not a CIN or LLPIN`, detail })
  if (/^F[0-9]{5}$/.test(v)) {
    return is('an FCRN', 'F and 5 digits is the number given to a foreign company with an office in India. It has no state, year or type in it.')
  }
  if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v)) return is('a PAN', '5 letters, 4 digits and a letter is an income tax number (PAN).')
  if (/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/.test(v)) return is('a GSTIN', 'These 15 characters are a GST registration number.')
  if (/^[0-9]{8}$/.test(v)) return is('probably a DIN', '8 digits is the format of a director’s number (DIN).')
  return undefined
}

function unrecognised(v: string): Problem {
  const shapes = 'A CIN has 21 characters, like L17110MH1973PLC019786. An LLPIN looks like AAA-1234.'
  if (!/[0-9]/.test(v)) return { title: 'No number found', detail: `This looks like a name or other text. ${shapes}` }
  const size = [...v].length
  const order = size === CIN_LENGTH ? ', the length of a CIN, but its letters and digits are not in the right places' : ''
  return { title: 'Not a CIN or LLPIN', detail: `This has ${count(size, 'character')}${order}. ${shapes}` }
}
