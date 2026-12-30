import { useMemo, useRef, useState } from 'react'
import type { Row } from '../cin/types.ts'
import { DetailPanel } from './DetailPanel.tsx'
import { ResultsTable, type NumberedRow } from './ResultsTable.tsx'
import { useFocusIfLost } from './useFocusIfLost.ts'

type Filter = 'all' | 'fix' | 'ok'

interface Props {
  rows: Row[]
  /** Applies the fix and returns the position of the row to open next. */
  onFix: (row: Row) => number
  onEdit: () => void
}

const isWrong = ({ row }: NumberedRow) => row.status === 'invalid'

export function Results({ rows, onFix, onEdit }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  /** The chosen number, or null to open the first problem. */
  const [picked, setPicked] = useState<number | null>(null)

  const all = useMemo(() => rows.map((row, id) => ({ row, id })), [rows])
  const wrong = useMemo(() => all.filter(isWrong), [all])
  const shown = useMemo(() => (filter === 'all' ? all : filter === 'fix' ? wrong : all.filter((r) => !isWrong(r))), [all, wrong, filter])

  const pickedAt = picked === null ? -1 : shown.findIndex((r) => r.id === picked)
  const selected = pickedAt >= 0 ? pickedAt : Math.max(0, shown.findIndex(isWrong))
  const current = shown[selected]

  const show = (next: Filter) => {
    setFilter(next)
    setPicked(null)
  }
  const select = (position: number) => setPicked(shown[position]?.id ?? null)

  const filters: [Filter, string, number][] = [['all', 'All', all.length], ['fix', 'To fix', wrong.length], ['ok', 'Correct', all.length - wrong.length]]
  return (
    <>
      <div className="bar">
        <div className="filters">
          {filters.map(([key, label, n]) => (
            <button key={key} aria-pressed={filter === key} onClick={() => show(key)}>{label} <span>{n.toLocaleString('en-IN')}</span></button>
          ))}
        </div>
        <button className="outline" onClick={onEdit}>Edit list</button>
      </div>
      {current ? (
        <div className="results">
          <ResultsTable key={filter} rows={shown} selected={selected} onSelect={select} />
          <DetailPanel row={current.row} place={selected + 1} total={shown.length} onStep={(by) => select(selected + by)} onFix={() => setPicked(onFix(current.row))} />
        </div>
      ) : (
        <Nothing text={filter === 'fix' ? 'Nothing to fix. Every number is correctly formed.' : 'No correct numbers yet.'} />
      )}
    </>
  )
}

function Nothing({ text }: { text: string }) {
  const box = useRef<HTMLParagraphElement>(null)
  useFocusIfLost(box, text)
  return <p className="panel nothing" ref={box} tabIndex={-1}>{text}</p>
}
