export type Status = 'valid' | 'unusual' | 'invalid'
export type Kind = 'CIN' | 'LLPIN' | 'other'

/** One thing that is wrong, and where. */
export interface Problem {
  /** Short heading, such as "Unknown state code". */
  title: string
  /** Full sentence: what was found, and what belongs there. */
  detail: string
  /** Position in `[...value]`, counted from 0. `end` is not included. Absent when no single place is wrong. */
  start?: number
  end?: number
}

export type PartName = 'listing' | 'industry' | 'state' | 'year' | 'type' | 'registration' | 'letters' | 'number'

/** Where one part sits in `[...value]`. `start` equals `end` when the part is missing. */
export interface Part {
  name: PartName
  start: number
  end: number
}

/** The six answers the brief asks for. `null` means the number is too broken to tell. */
export interface Facts {
  entity: string | null
  listing: string | null
  state: string | null
  year: string | null
  type: string | null
}

export interface Result {
  /** The number after tidying, or what was typed when nothing could be recognised. */
  value: string
  kind: Kind
  status: Status
  /** One sentence that sums up the answer. */
  summary: string
  facts: Facts
  /** The parts of the number, or empty when they cannot be told apart. */
  parts: Part[]
  problems: Problem[]
  /** Extra things worth knowing. A valid number with a note has the status `unusual`. */
  notes: string[]
  /** A corrected number to offer. It is never applied without asking. */
  suggestion?: string
}

export interface Row extends Result {
  /** Line in the pasted text, counted from 1. */
  line: number
  /** Exactly what was found on the line, before tidying. */
  raw: string
  /** What was tidied, in words, such as "Removed spaces". */
  tidied: string[]
  /** Line of the first copy, when this number was already in the list. */
  duplicateOf?: number
}
