/** Turns a checked number into the words and pieces the page shows. No rules live here. */
import type { Facts, Part, PartName, Result } from '../cin/types.ts'

/** An unusual number is still valid. Its reason says what is unusual. */
export const RESULT_WORDS = { valid: 'Valid', unusual: 'Valid', invalid: 'Not valid' } as const

export const COLUMNS: { field: keyof Facts; label: string }[] = [
  { field: 'entity', label: 'Kind' },
  { field: 'listing', label: 'Listing' },
  { field: 'state', label: 'State' },
  { field: 'year', label: 'Year' },
  { field: 'type', label: 'Type' },
]

const PART_LABELS: Record<PartName, string> = {
  listing: 'Listing',
  industry: 'Industry code',
  state: 'State',
  year: 'Year',
  type: 'Company type',
  registration: 'Registration no.',
  letters: 'Letters',
  number: 'Number',
}

export interface Run {
  text: string
  wrong: boolean
}

const isWrongAt = (result: Result, i: number) =>
  result.problems.some((p) => p.start !== undefined && p.end !== undefined && i >= p.start && i < p.end)

const isWrongPart = (result: Result, part: Part) =>
  part.start === part.end || Array.from({ length: part.end - part.start }, (_, i) => part.start + i).some((i) => isWrongAt(result, i))

/** Splits characters into runs that are all right or all wrong. A new run also starts at each position in `breaks`. */
function toRuns(result: Result, start: number, end: number, breaks: number[] = []): Run[] {
  const runs: Run[] = []
  ;[...result.value.slice(0, end * 2)].slice(start, end).forEach((text, offset) => {
    const i = start + offset
    const wrong = isWrongAt(result, i)
    const last = runs.at(-1)
    if (last && last.wrong === wrong && !breaks.includes(i)) last.text += text
    else runs.push({ text, wrong })
  })
  return runs
}

/** The number in pieces, with a "?" where a part is missing. Long text is cut short. */
export function numberRuns(result: Result): Run[] {
  const limit = 40
  const breaks = result.kind === 'CIN' ? result.parts.map((p) => p.start) : []
  const runs = toRuns(result, 0, limit, breaks)
  if (result.parts[0] && result.parts[0].start === result.parts[0].end) runs.unshift({ text: '?', wrong: true })
  if ([...result.value.slice(0, limit * 2 + 2)].length > limit) runs.push({ text: '…', wrong: false })
  return runs
}

export interface PartView {
  label: string
  runs: Run[]
  meaning: string
  wrong: boolean
}

export function partViews(result: Result): PartView[] {
  return result.parts.map((part) => {
    const missing = part.start === part.end
    const wrong = isWrongPart(result, part)
    const known = part.name === 'listing' || part.name === 'state' || part.name === 'type' ? result.facts[part.name] : null
    return {
      label: PART_LABELS[part.name],
      runs: missing ? [{ text: '?', wrong: true }] : toRuns(result, part.start, part.end),
      meaning: missing ? 'Missing' : wrong ? 'Wrong' : (known ?? ''),
      wrong,
    }
  })
}

export type CellView = { text: string; look: 'normal' | 'wrong' | 'empty'; title?: string }

export function cellView(result: Result, field: keyof Facts): CellView {
  if (result.kind === 'LLPIN' && field !== 'entity' && field !== 'type') {
    return { text: '–', look: 'empty', title: 'Not part of an LLPIN' }
  }
  if (field === 'entity') return { text: result.kind === 'LLPIN' ? 'LLP' : 'Company', look: 'normal' }
  const value = result.facts[field]
  if (value !== null) return { text: value, look: 'normal', title: value }
  const part = result.parts.find((p) => p.name === field)
  if (part && isWrongPart(result, part)) return { text: part.start === part.end ? 'Missing' : 'Wrong', look: 'wrong' }
  return { text: '–', look: 'empty', title: 'Could not be read' }
}

/** Why a number is not valid, or what is unusual about it, in one line. */
export function reason(result: Result): string | null {
  if (result.status === 'invalid') return result.summary
  const [note] = result.notes
  return note ? `Unusual: ${note.charAt(0).toLowerCase()}${note.slice(1)}` : null
}

/** What a valid number says, in one line. The type goes last, because a narrow screen may cut the end of a long one. */
export function factsLine({ kind, status, facts }: Result): string {
  const year = facts.year === 'Not recorded' ? 'Year not recorded' : facts.year
  const known = kind === 'LLPIN' ? [facts.type] : [facts.listing, facts.state, year, facts.type]
  return [status === 'unusual' && 'Unusual', ...known].filter(Boolean).join(' · ')
}

export interface Message {
  title: string
  detail: string
}

export function messages(result: Result): Message[] {
  const notes = result.notes.map((detail) => ({ title: result.status === 'invalid' ? 'Worth knowing' : 'Unusual', detail }))
  if (result.status === 'invalid') return [...result.problems, ...notes]
  return [{ title: result.facts.type ?? '', detail: `${sentence(result)} Correctly formed, but this does not confirm that it exists.` }, ...notes]
}

function sentence({ kind, facts }: Result): string {
  if (kind === 'LLPIN') return 'An LLPIN has no listing, state or year in it.'
  const year = facts.year === 'Not recorded' ? 'with no year recorded' : `registered in ${facts.year}`
  return `The number says: ${facts.listing?.toLowerCase()}, ${facts.state}, ${year}.`
}

/** The words on the fix button. O and 0 look alike, so a single change says which is the letter. */
export function fixLabel(result: Result): string {
  const from = [...result.value]
  const to = [...(result.suggestion ?? '')]
  const changed = to.flatMap((c, i) => (c === from[i] ? [] : [i]))
  const [only] = changed
  if (from.length !== to.length || changed.length !== 1 || only === undefined) return `Use ${result.suggestion}`
  if (from[only]!.charCodeAt(0) > 127) return /[0-9]/.test(to[only]!) ? `Change to ${named(to[only]!)}` : `Change to an English ${to[only]}`
  return `Change ${named(from[only]!)} to ${named(to[only]!)}`
}

const named = (c: string) => (/[0-9]/.test(c) ? `digit ${c}` : /[A-Z]/.test(c) ? `letter ${c}` : `“${c}”`)
