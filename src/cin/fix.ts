import { LABELS, plainText } from './list.ts'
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
  const { line } = plainText(lineAt(text, row.line))
  // Rows follow the order of the line, so each number is searched for after the one before it.
  let place = { start: 0, end: 0 }
  for (const other of rows) {
    if (other.line !== row.line) continue
    place = findFrom(line, other.raw, place.end) ?? place
    if (other === row) break
  }
  if (!place.end) return text
  return withLine(text, row.line, line.slice(0, place.start) + row.suggestion + line.slice(place.end))
}

/** Finds the number's text from a position, preferring a match that is not part of a longer number. */
function findFrom(line: string, raw: string, from: number) {
  const pattern = new RegExp(raw.split(/\s+/).map((part) => part.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join(SPACE), 'gu')
  pattern.lastIndex = from
  let first: { start: number; end: number } | undefined
  for (let tries = 0; tries < 20; tries++) {
    const match = pattern.exec(line)
    if (!match) break
    const found = { start: match.index, end: match.index + match[0].length }
    if (!/[\p{L}\p{N}]-?$/u.test(line.slice(Math.max(0, found.start - 3), found.start)) && !/^-?[\p{L}\p{N}]/u.test(line.slice(found.end, found.end + 3))) return found
    first ??= found
  }
  return first
}

/** Which row to open after a fix: the next problem, then the first one, then the fixed number itself. */
export function nextAfterFix(rows: Row[], fixed: Row): number {
  const isWrong = (r: Row) => r.status === 'invalid'
  const next = rows.findIndex((r) => isWrong(r) && r.line >= fixed.line)
  if (next >= 0) return next
  const first = rows.findIndex(isWrong)
  return first >= 0 ? first : rows.findIndex((r) => r.line === fixed.line && r.value === fixed.suggestion)
}
