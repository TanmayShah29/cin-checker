import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Row } from '../cin/types.ts'
import { NumberText } from './NumberText.tsx'
import { cellView, COLUMNS, RESULT_WORDS } from './present.ts'
import { useFocusIfLost } from './useFocusIfLost.ts'

/** Must match the row and heading heights in styles.css. */
const ROW_HEIGHT = 42
const HEAD_HEIGHT = 44
/** Rows drawn above and below the ones in view. */
const SPARE = 12

export interface NumberedRow {
  id: number
  row: Row
}

interface Props {
  rows: NumberedRow[]
  /** Position in `rows` of the selected number. */
  selected: number
  onSelect: (position: number) => void
}

/** Draws only the rows near the visible area, so that very long lists stay fast. */
export function ResultsTable({ rows, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const table = useRef<HTMLTableElement>(null)
  useFocusIfLost(table, rows)
  const [view, setView] = useState({ top: 0, height: 800 })

  const position = useRef(selected)
  const wasVisible = useRef(true)
  position.current = selected
  /** Reads the visible area, and notes whether the selected row is in it. */
  const measure = () => {
    const el = box.current!
    const top = position.current * ROW_HEIGHT
    wasVisible.current = top + ROW_HEIGHT > el.scrollTop && top < el.scrollTop + el.clientHeight - HEAD_HEIGHT
    setView({ top: el.scrollTop, height: el.clientHeight })
  }
  const showSelected = () => {
    const el = box.current!
    const top = position.current * ROW_HEIGHT
    const visible = el.clientHeight - HEAD_HEIGHT
    if (top < el.scrollTop) el.scrollTop = top
    else if (top + ROW_HEIGHT > el.scrollTop + visible) el.scrollTop = top + ROW_HEIGHT - visible
    measure()
  }

  useEffect(() => {
    const el = box.current!
    // The table shrinks when the panel below it grows, which can hide the selected row.
    const observer = new ResizeObserver(() => (wasVisible.current ? showSelected() : measure()))
    observer.observe(el)
    el.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', measure)
    }
  }, [])

  const selectedId = rows[selected]?.id
  useLayoutEffect(showSelected, [selected, selectedId])

  const first = Math.max(0, Math.min(rows.length, Math.floor(view.top / ROW_HEIGHT)) - SPARE)
  const last = Math.min(rows.length, Math.ceil((view.top + view.height) / ROW_HEIGHT) + SPARE)

  const isDrawn = selected >= first && selected < last

  const onKeyDown = (e: KeyboardEvent) => {
    const target = { ArrowDown: selected + 1, ArrowUp: selected - 1, Home: 0, End: rows.length - 1 }[e.key]
    if (target === undefined) return
    e.preventDefault()
    if (rows[target]) onSelect(target)
  }

  return (
    <div className="panel sheet" ref={box}>
      <table ref={table} role="grid" aria-label="Results" aria-rowcount={rows.length + 1} aria-activedescendant={isDrawn ? `row-${selectedId}` : undefined} tabIndex={0} onKeyDown={onKeyDown}>
        <colgroup><col className="col-number" /><col className="col-result" />{COLUMNS.map((c) => <col key={c.field} className={`col-${c.field}`} />)}</colgroup>
        <thead><tr><th>Number</th><th>Result</th>{COLUMNS.map((c) => <th key={c.field}>{c.label}</th>)}</tr></thead>
        <tbody>
          {first > 0 && <tr aria-hidden="true" style={{ height: first * ROW_HEIGHT }} />}
          {rows.slice(first, last).map(({ id, row }, i) => {
            const position = first + i
            return (
              <tr key={id} id={`row-${id}`} aria-rowindex={position + 2} aria-selected={position === selected} className={`row ${row.status}`} onClick={() => onSelect(position)}>
                <td><NumberText result={row} />{row.duplicateOf !== undefined && <span className="repeat">repeat</span>}</td>
                <td className="result">{RESULT_WORDS[row.status]}</td>
                {row.kind === 'other' ? (
                  <td colSpan={COLUMNS.length} className="empty">{row.problems[0]?.title}</td>
                ) : (
                  COLUMNS.map(({ field }) => {
                    const cell = cellView(row, field)
                    return <td key={field} className={cell.look} title={cell.title}>{cell.text}</td>
                  })
                )}
              </tr>
            )
          })}
          {last < rows.length && <tr aria-hidden="true" style={{ height: (rows.length - last) * ROW_HEIGHT }} />}
        </tbody>
      </table>
    </div>
  )
}
