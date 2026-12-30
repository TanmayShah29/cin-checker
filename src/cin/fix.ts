import { checkList, hideAddresses, LABELS, plainText } from './list.ts'
import type { Row } from './types.ts'

const SYMBOLS = String.raw`[^\p{L}\p{N}]+`
/** What may stand where a number's own text shows one space. It always holds a space itself. */
const SPACE = String.raw`(?=[^\p{L}\p{N}]*\s)${SYMBOLS}(?:(?:${LABELS})${SYMBOLS})*`

/** Lines and the breaks between them, in turn, so that joining them gives back the same text. */
const split = (text: string) => text.split(/(\r\n|\r|\n)/)

/** One line of the text, counted from 1. */
export const lineAt = (text: string, line: number) => split(text)[(line - 1) * 2] ?? ''

/** The text with one line replaced. */
export function withLine(text: string, line: number, content: string): string {
  const pieces = split(text)
  pieces[(line - 1) * 2] = content
  return pieces.join('')
}

/** Puts the suggested number into the pasted text. Everything else on the line stays. */
export function applyFix(text: string, row: Row, rows: Row[]): string {
  if (!row.suggestion) return text
  const original = lineAt(text, row.line)
  const { line } = plainText(original)
  const searched = hideAddresses(line, (address) => ' '.repeat(address.length))
  const onLine = rows.filter((r) => r.line === row.line)

  // Rows follow the order of the line, so each number is searched for after the one before it.
  let place: Place | undefined
  let after = 0
  for (const other of onLine) {
    place = findFrom(searched, other.raw, after) ?? findFrom(line, other.raw, after)
    after = place?.end ?? after
    if (other === row) break
  }
  const places = [...(place ? [place] : []), ...findAll(line, row.raw)]
  if (!places.length) return text

  // The same text can stand in several places. The right one changes this number and no other.
  const expected = onLine.map((r) => (r === row ? row.suggestion : r.value)).join()
  const fixedLines = places.map((p) => () => replaceAt(original, line, p, row.suggestion!))
  const proven = fixedLines.find((fixed) => checkList(fixed()).map((r) => r.value).join() === expected)
  return withLine(text, row.line, (proven ?? fixedLines[0]!)())
}

interface Place {
  start: number
  end: number
}

function replaceAt(original: string, line: string, place: Place, suggestion: string): string {
  const start = originalPlace(original, line, place.start, 'last')
  const end = originalPlace(original, line, place.end, 'first')
  if (start === undefined || end === undefined) return line.slice(0, place.start) + suggestion + line.slice(place.end)
  return original.slice(0, start) + suggestion + original.slice(end)
}

/** Finds where a position in the tidied line falls in the line as it was pasted. `pick` chooses when hidden characters leave several. */
function originalPlace(original: string, line: string, at: number, pick: 'first' | 'last'): number | undefined {
  const tidied = (to: number) => plainText(original.slice(0, to)).line
  let low = 0
  let high = original.length
  while (low < high) {
    const middle = pick === 'first' ? (low + high) >> 1 : (low + high + 1) >> 1
    const length = tidied(middle).length
    if (pick === 'first') length >= at ? (high = middle) : (low = middle + 1)
    else length <= at ? (low = middle) : (high = middle - 1)
  }
  return [low, low + 1, low - 1].find((i) => i >= 0 && tidied(i) === line.slice(0, at))
}

/** Finds the first 20 places where the number's text stands, from a position on. */
function findAll(line: string, raw: string, from = 0): Place[] {
  const pattern = new RegExp(raw.split(/\s+/).map((part) => part.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join(SPACE), 'gu')
  pattern.lastIndex = from
  const places: Place[] = []
  for (let match = pattern.exec(line); match && places.length < 20; match = pattern.exec(line)) {
    places.push({ start: match.index, end: match.index + match[0].length })
  }
  return places
}

/** Finds the number's text from a position, preferring a match that is not part of a longer number. */
function findFrom(line: string, raw: string, from: number): Place | undefined {
  const places = findAll(line, raw, from)
  const standsApart = ({ start, end }: Place) =>
    !/[\p{L}\p{N}]-?$/u.test(line.slice(Math.max(0, start - 3), start)) && !/^-?[\p{L}\p{N}]/u.test(line.slice(end, end + 3))
  return places.find(standsApart) ?? places[0]
}

/** Which row to open after a fix: the next problem, then the first one, then the fixed number itself. */
export function nextAfterFix(rows: Row[], fixed: Row): number {
  const isWrong = (r: Row) => r.status === 'invalid'
  const next = rows.findIndex((r) => isWrong(r) && r.line >= fixed.line)
  if (next >= 0) return next
  const first = rows.findIndex(isWrong)
  return first >= 0 ? first : rows.findIndex((r) => r.line === fixed.line && r.value === fixed.suggestion)
}
