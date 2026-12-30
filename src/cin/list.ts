import { asciiLookalikes, check, CIN_SHAPE, isOtherNumber, looksLikeCin, looksLikeLlpin } from './check.ts'
import { TYPES } from './codes.ts'
import type { Result, Row } from './types.ts'

/** Anything longer than this cannot be a number with a typing slip. */
const LONGEST = 60

const GAP = String.raw`[\s\-./_]{0,3}`
const STRICT_CIN = String.raw`[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}`
const NOT_AFTER = String.raw`(?<![\p{L}\p{N}])`
const NOT_BEFORE = String.raw`(?![\p{L}\p{N}])`

/** A character repeated with a small gap allowed between, as when a number is copied from a table or PDF. */
const spread = (character: string, times: number) => `${character}(?:[ \\-./_]{0,2}${character}){${times - 1}}`
/** The last six digits. A full stop or slash there may start other text, and a seventh digit means that the gaps mislead. */
const SERIAL = String.raw`(?:\d{6}|\d(?:[ -]?\d){5}(?![ -]?\d))`
/** A well-formed CIN, even with spaces or dashes in it, standing apart from other text. */
const CIN_IN_TEXT = new RegExp(
  `(?:${NOT_AFTER}|(?<=${NOT_AFTER}CIN))[LU]${GAP}${spread('\\d', 5)}${GAP}${spread('[A-Z]', 2)}${GAP}${spread('\\d', 4)}${GAP}${spread('[A-Z]', 3)}${GAP}${SERIAL}${NOT_BEFORE}`,
  'giu',
)
/** An LLPIN that starts as every real one does. */
const REAL_LLPIN = String.raw`A[A-D][A-Z]-?\d{4}(?!-?\d)`
const CIN_OR_LLPIN = new RegExp(`${STRICT_CIN}|${REAL_LLPIN}`, 'giu')
const NUMBERS_JOINED = new RegExp(`${NOT_AFTER}(?:${STRICT_CIN}|${REAL_LLPIN}){2,}${NOT_BEFORE}`, 'giu')

/** A digit, or a letter often typed in its place. */
const D = '[0-9OQILZSB]'
const A = String.raw`[\p{L}0-9]`
/** Like GAP, but a tab separates two spreadsheet cells, so a damaged number stops there. */
const SPACER = String.raw`[ \-./_]{0,3}`
/** Symbols typed by mistake after the first letter. */
const SYMBOL = String.raw`[^\p{L}\p{N}\s,;|\uE000\uE001]`
/** The parts of a CIN in order, with sizes that may be wrong. Its last six digits may hold spaces. */
const DAMAGED_CIN_IN_TEXT = new RegExp(
  `(?:${NOT_AFTER}|(?<=${NOT_AFTER}CIN))(?:[LU]${SYMBOL}{1,3}(?=\\d)|(?:\\p{L}${SPACER}|\\d)(?![LU]\\d))?${D}{4,6}${SPACER}${A}{1,3}?${SPACER}${D}{2,5}${SPACER}${A}{2,4}?${SPACER}(?:(?:\\d ?){5}\\d|${D}{4,7})${NOT_BEFORE}`,
  'giu',
)
/** The start of a CIN after another number and a space. */
const CIN_START_INSIDE = new RegExp(`(?<=\\s)[LU]${D}{4,6}`, 'iu')
/** An email address or a web address. */
const ADDRESS = new RegExp(
  String.raw`(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}|${NOT_AFTER}(?:https?://|www\.)[^\s,;|<>()"'\uE000\uE001]*`,
  'giu',
)
/** A well-formed LLPIN with its dash. The end of a dashed CIN, such as PLC-0197, is not one. */
const STRICT_LLPIN_IN_TEXT = new RegExp(
  `(?:(?<![\\p{L}\\p{N}-])|(?<=${NOT_AFTER}LLPIN))(?!(?:${Object.keys(TYPES).join('|')})-)[A-Z]{3}-\\d{4}(?![\\p{L}\\p{N}]|-\\d)`,
  'giu',
)
/** AAA-1234, however its two halves are separated. */
const LLPIN_IN_TEXT = new RegExp(
  String.raw`(?:(?<![\p{L}\p{N}-])|(?<=${NOT_AFTER}LLPIN))[A-Z]{3}${GAP}\d(?:\s?\d){3}(?![\p{L}\p{N}]|-\d)`,
  'giu',
)

/** An LLPIN typed with a space, inside what looked like a CIN without its first letter. */
const SPACED_LLPIN_INSIDE = new RegExp(`^\\d.*${NOT_AFTER}A[A-Z]{2} \\d{4}${NOT_BEFORE}`, 'iu')

const INVISIBLE = /[\u00AD\u200B-\u200F\u2060\uFEFF\uE000-\uE001]/g
const LONG_DASH = /[\u2010-\u2015\u2212]/g
/** Arabic and Persian digits, then those of nine Indian scripts from Hindi to Malayalam. */
const OTHER_DIGIT = /[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g
/** Unicode starts each Indian script 128 places after the last, with its digits at the same point in each. */
const digitValue = (d: string) => {
  const code = d.charCodeAt(0)
  return String(code < 0x0900 ? code % 16 : (code - 0x0966) % 128)
}
const LIST_MARK = /^\s*(?:\d{1,5}\s?[.)]|[•*·-]\s)/
export const LABELS = 'CIN|LLPIN|NO|NUMBER'
const LABEL_WORDS = new RegExp(`${NOT_AFTER}(?:${LABELS})${NOT_BEFORE}`, 'giu')
const DATE = /^(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)-(?:19|20)\d\d$/
/** Common words that would read as an LLPIN when a year follows, as in "Act 1956" or "Apt 1204". */
const WORDS_STARTING_WITH_A = /^(?:ACT|ADD|AGE|AGM|AIR|AMT|ALL|AND|ANY|APT|ARE|AVE)/i
/** All 2,68,222 LLPINs in the government data start with AA to AD. */
const REAL_LLPIN_START = /^A[A-D]/i

interface Piece {
  raw: string
  value: string
  tidied: string[]
}

type Found = Result & Pick<Row, 'raw' | 'tidied'>
/** What each line's text gave before, so that a small edit to a long list does not check every line again. */
export type KnownLines = Map<string, Found[]>

/** Turns pasted text into one result for each number found. Blank lines are skipped but still counted. */
export function checkList(text: string, thisYear = new Date().getFullYear(), known: KnownLines = new Map()): Row[] {
  const rows: Row[] = []
  const firstLine = new Map<string, number>()
  const lines = text.split(/\r\n|\r|\n/)
  const heading = headingLine(lines)
  lines.forEach((lineText, i) => {
    if (i === heading) return
    let found = known.get(lineText)
    if (!found) {
      found = findPieces(lineText, thisYear).map(({ raw, value, tidied }) => ({ ...check(value, thisYear), raw, tidied }))
      known.set(lineText, found)
    }
    for (const result of found) {
      const row: Row = { ...result, line: i + 1 }
      const earlier = firstLine.get(result.value)
      if (earlier === undefined) firstLine.set(result.value, row.line)
      else row.duplicateOf = earlier
      if (!rows.length && heading >= 0) row.tidied = [`Skipped the heading on line ${heading + 1}`, ...row.tidied]
      rows.push(row)
    }
  })
  return rows
}

/** Words that name a column: CIN or LLPIN, and what is written around them. */
const HEADING_WORDS = /^(?:(?:CIN|LLPIN)S?|NOS?|NUMBERS?|COMPANY|CODE|ID|LIST|OF|OR|AND)$/i
/** Letters typed for all four digits, as in AAA-OOOO. */
const LLPIN_WITHOUT_DIGITS = new RegExp(`${NOT_AFTER}[A-Z]{3}-[OQILZSB]{4}${NOT_BEFORE}`, 'u')

/** Finds a spreadsheet's heading row: the first line, when it names a CIN or LLPIN column, holds no number, and more follows. */
function headingLine(lines: string[]): number {
  const first = lines.findIndex((l) => l.trim())
  const { line } = plainText((lines[first] ?? '').slice(0, 501))
  if (line.length > 500 || /\d/.test(line) || !lines.slice(first + 1).some((l) => l.trim())) return -1
  const isLabel = (cell: string) => {
    const words = cell.split(/[^\p{L}]+/u).filter(Boolean)
    return words.some((w) => /^(?:CIN|LLPIN)S?$/i.test(w)) && words.every((w) => HEADING_WORDS.test(w))
  }
  if (!line.split(/[,;|\t]/).some(isLabel)) return -1
  return LLPIN_WITHOUT_DIGITS.test(line) ? -1 : first
}

/**
 * Finds the numbers on one line in five passes: well-formed CINs, well-formed LLPINs, damaged CINs, loose LLPINs,
 * then any single word that looks like a broken number.
 */
function findPieces(original: string, thisYear: number): Piece[] {
  const { line, changes } = plainText(original)
  if (!line.trim()) return []

  const found: Piece[] = []
  /** Puts a marker where a number was found, so that the order on the line is kept. */
  const take = (piece: Piece) => `,\uE000${found.push(piece) - 1}\uE001,`

  let ignored = false
  const afterStrictCins = line
    .replace(NUMBERS_JOINED, (run) => run.match(CIN_OR_LLPIN)!.join(' '))
    .replace(CIN_IN_TEXT, (raw) => take({ raw, value: lettersAndDigits(raw), tidied: describe(raw) }))
  const withoutAddresses = hideAddresses(afterStrictCins, () => ', ')
  ignored ||= withoutAddresses !== afterStrictCins
  const isPlotNumber = plotNumberTest(withoutAddresses)
  const afterGood = withoutAddresses
    .replace(STRICT_LLPIN_IN_TEXT, (raw) => isPlotNumber(raw) ? raw : take({ raw, value: raw.toUpperCase(), tidied: describe(raw, true) }))
  let goodCount = found.length
  const afterCins = replaceDamagedCins(afterGood, (raw) => (isCandidateCin(raw) && !SPACED_LLPIN_INSIDE.test(raw) ? take(toPiece(raw, thisYear)) : undefined))
  const rest = afterCins.replace(LLPIN_IN_TEXT, (raw, offset: number) => {
    const value = `${raw.slice(0, 3)}-${raw.slice(3).replace(/[^0-9]/g, '')}`.toUpperCase()
    const isLoose = !/^...-*\d{4}$/.test(raw)
    if (isPlotNumber(raw)) return raw
    if (isLoose) {
      if (isInsideReference(afterCins, offset, raw)) return raw
      const isWord = WORDS_STARTING_WITH_A.test(raw)
      const alone = !found.length && cellAround(afterCins, offset, raw.length) && !(isWord && hasOtherDigits(afterCins, offset, raw.length))
      if (!alone && (!REAL_LLPIN_START.test(raw) || isWord || DATE.test(value))) return raw
    }
    goodCount++
    return take({ raw, value, tidied: [...describe(raw, true), ...(raw.includes('-') ? [] : ['Added the dash'])] })
  })

  let pieces: Piece[] = []
  for (const cell of rest.replace(LIST_MARK, '').split(/[,;|\t]/)) {
    const marker = /^\uE000(\d+)\uE001$/.exec(cell)
    if (marker) {
      pieces.push(found[Number(marker[1])]!)
      continue
    }
    const broken = findBroken(cell.replace(LABEL_WORDS, ' '), goodCount > 0, thisYear)
    for (const piece of broken.pieces) pieces.push(piece)
    ignored ||= broken.ignored
  }

  // Beside another number, "Mar-2024" is a date.
  const notDates = pieces.filter((p) => !DATE.test(p.value))
  if (notDates.length && notDates.length < pieces.length) {
    pieces = notDates
    ignored = true
  }

  if (!pieces.length) pieces.push({ raw: line.trim(), value: line.trim(), tidied: [] })
  else if (ignored) pieces.forEach((p) => p.tidied.push('Ignored the other text on this line'))
  pieces.forEach((p) => p.tidied.unshift(...changes))
  return pieces
}

/** Replaces email and web addresses, except one that holds a damaged CIN. */
export function hideAddresses(line: string, filler: (address: string) => string): string {
  const mayBeCin = (word: string) => /^[LU].{19,21}$/i.test(word) && isCandidateCin(word)
  return line.replace(ADDRESS, (address) => (address.split(/[^\p{L}\p{N}]+/u).some(mayBeCin) ? address : filler(address)))
}

/** Replaces each damaged CIN with what `accept` returns. Where it returns nothing, the search goes on from the next word. */
function replaceDamagedCins(text: string, accept: (raw: string) => string | undefined): string {
  const matchFrom = (at: number) => {
    DAMAGED_CIN_IN_TEXT.lastIndex = at
    return DAMAGED_CIN_IN_TEXT.exec(text)
  }
  let out = ''
  let done = 0
  let from = 0
  for (let match = matchFrom(from); match; match = matchFrom(from)) {
    let [raw] = match
    let start = match.index
    let accepted: string | undefined
    // In "1001 L17110 MH1973 PLC 01978", the CIN starts at the L.
    const inside = CIN_START_INSIDE.exec(raw)
    const later = inside && matchFrom(start + inside.index)
    if (later && later.index === start + inside.index && (accepted = accept(later[0]))) {
      raw = later[0]
      start = later.index
    } else {
      accepted = accept(raw)
    }
    if (accepted === undefined) {
      const word = raw.search(/[^\p{L}\p{N}]/u)
      from = start + (word > 0 ? word : raw.length)
      continue
    }
    out += text.slice(done, start) + accepted
    done = from = start + raw.length
  }
  return out + text.slice(done)
}

/** Tells a plot number in a postal address, such as "CTS-1814" in "CTS-1814, Pune", from an LLPIN beside another number. */
function plotNumberTest(line: string): (raw: string) => boolean {
  const others = line.replace(/\uE000\d+\uE001/g, ' ').replace(STRICT_LLPIN_IN_TEXT, ' ').replace(LABEL_WORDS, ' ')
  const inAddress = /\p{L}{3}/u.test(others) && (line.includes('\uE000') || (line.match(STRICT_LLPIN_IN_TEXT) ?? []).some((l) => REAL_LLPIN_START.test(l)))
  return (raw) => inAddress && !/^A/i.test(raw)
}

/** True for ABC/2019 in INV/ABC/2019/001, where the same symbol joins a year to more text. */
function isInsideReference(line: string, offset: number, raw: string): boolean {
  const symbol = /^...([/._])(?:19|20)\d\d$/.exec(raw)?.[1]
  if (!symbol) return false
  const before = line.slice(Math.max(0, offset - 10), offset).replace(LABEL_WORDS, '')
  const after = line.slice(offset + raw.length, offset + raw.length + 2)
  return (before.endsWith(symbol) && /[\p{L}\p{N}].$/u.test(before)) || (after.startsWith(symbol) && /^.[\p{L}\p{N}]/u.test(after))
}

/** Undoes differences that cannot be seen or carry no meaning, and says which were found. */
export function plainText(original: string) {
  const changes: string[] = []
  if (/[\u00AD\u200B-\u200F\u2060\uFEFF]/.test(original)) changes.push('Removed invisible characters')
  let line = original.replace(INVISIBLE, '')
  const hasOtherScript = [...line].some((c) => c > '\u007F' && (c.search(OTHER_DIGIT) >= 0 || /^[A-Za-z0-9]+$/.test(c.normalize('NFKC'))))
  if (hasOtherScript) changes.push('Changed special letters or digits to ordinary ones')
  line = line.normalize('NFKC').replace(OTHER_DIGIT, digitValue)
  if (/[\u2010-\u2015\u2212]/.test(line)) changes.push('Changed long dashes to ordinary ones')
  return { line: line.replace(LONG_DASH, '-'), changes }
}

const lettersAndDigits = (s: string) => s.replace(/[\s\-./_]/g, '').toUpperCase()

function describe(raw: string, isLlpin = false): string[] {
  const said: string[] = []
  if (/[a-z]/.test(raw)) said.push('Changed to capital letters')
  if (/\s/.test(raw)) said.push('Removed spaces')
  if (!isLlpin && /[-./_]/.test(raw)) said.push('Removed dashes, dots or slashes')
  if (isLlpin && raw.includes('--')) said.push('Removed an extra dash')
  if (isLlpin && /[./_]/.test(raw)) said.push('Removed dots or slashes')
  return said
}

const hasOtherDigits = (line: string, offset: number, length: number) =>
  line.length > LONGEST || /\d/.test(line.slice(0, offset) + line.slice(offset + length))

/** True when nothing but a label shares the cell with the text at this place. */
function cellAround(line: string, offset: number, length: number): boolean {
  const before = line.slice(Math.max(0, offset - LONGEST), offset).split(/[,;|\t]/).at(-1)!
  const after = line.slice(offset + length, offset + length + LONGEST).split(/[,;|\t]/)[0]!
  return !/[\p{L}\p{N}]/u.test((before.replace(LIST_MARK, '') + ' ' + after).replace(LABEL_WORDS, ' '))
}

/** Looks for damaged numbers in text that holds no good one. */
function findBroken(cell: string, besideGood: boolean, thisYear: number): { pieces: Piece[]; ignored: boolean } {
  const words = cell.split(/\s+/).map(trimSymbols).filter(Boolean)
  if (!words.length) return { pieces: [], ignored: false }

  const pieces: Piece[] = []
  let ignored = false
  for (let i = 0; i < words.length; ) {
    const word = words[i]!
    const spacedLlpin = SPACED_BROKEN_LLPIN.test(`${word} ${words[i + 1]}`) && !WORDS_STARTING_WITH_A.test(word)
    if (spacedLlpin) pieces.push(toPiece(`${word} ${words[i + 1]}`, thisYear))
    else if (isBrokenNumber(word, besideGood)) pieces.push(toPiece(word, thisYear))
    else ignored = true
    i += spacedLlpin ? 2 : 1
  }
  return { pieces, ignored }
}

const isBrokenNumber = (w: string, besideGood: boolean) =>
  w.length <= LONGEST && (isCandidateCin(w) || isCandidateLlpin(w, besideGood) || isOtherNumber(w.toUpperCase(), besideGood))

/** "AAA 123" in capitals: a damaged LLPIN with a space for its dash. */
const SPACED_BROKEN_LLPIN = /^A[A-D0-9][A-Z0-9] (?=.*\d.*\d)[0-9OQILZSB]{3,5}$/

const isCandidateCin = (w: string) => w.length <= LONGEST && looksLikeCin(lettersAndDigits(w))

function isCandidateLlpin(word: string, besideGood: boolean): boolean {
  const v = withDash(asciiLookalikes(word.toUpperCase()))
  // Beside a good number, text such as "AB-1204" is more likely an address. Every real LLPIN starts with A.
  return looksLikeLlpin(v) && !(besideGood && !/^A(?:[A-Z]{1,3}|[A-Z0-9]{2})-/.test(v))
}

/** Adds the dash to a damaged LLPIN such as AAA123, so that its two halves can be explained. */
const withDash = (v: string) =>
  /^[^\d-]{3}[0-9OQILZSB]{3,5}$/.test(v) && (v.match(/\d/g)?.length ?? 0) >= 2 ? `${v.slice(0, 3)}-${v.slice(3)}` : v

/** Removes brackets, quotes and other symbols around a word. A loop, because a pattern can be slow on long runs. */
function trimSymbols(word: string): string {
  const isText = (c: string) => /[\p{L}\p{N}]/u.test(c)
  const chars = word.length > 200 ? [] : [...word]
  if (word.length > 200) return word
  let start = 0
  let end = chars.length
  while (start < end && !isText(chars[start]!)) start++
  while (end > start && !isText(chars[end - 1]!)) end--
  return chars.slice(start, end).join('')
}

function toPiece(raw: string, thisYear: number): Piece {
  const typed = raw.toUpperCase().replace(/\s/g, '')
  const tidied = describe(raw, true)
  if (!isCandidateCin(raw)) {
    const value = withDash(typed)
    return { raw, value, tidied: value === typed ? tidied : [...tidied, 'Added the dash'] }
  }
  const plain = lettersAndDigits(typed)
  if (plain === typed) return { raw, value: typed, tidied }
  // At exactly 21 characters, the dash or dot may stand where a digit should be. Point at it instead of removing it.
  const symbolIsTheSlip = typed.length === 21 && !CIN_SHAPE.test(plain) && !check(plain, thisYear).suggestion
  return symbolIsTheSlip ? { raw, value: typed, tidied } : { raw, value: plain, tidied: [...tidied, 'Removed dashes, dots or slashes'] }
}
