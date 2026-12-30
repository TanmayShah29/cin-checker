import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Row } from '../cin/types.ts'
import { NumberText } from './NumberText.tsx'
import { cellView, COLUMNS, factsLine, reason, RESULT_WORDS } from './present.ts'
import { useFocusIfLost } from './useFocusIfLost.ts'

/** Must match the row and heading heights and the narrow width in styles.css. */
const ROW_HEIGHT = 42
const TWO_LINE_HEIGHT = 62
const HEAD_HEIGHT = 44
const NARROW = '(max-width: 800px)'
/** Rows drawn above and below the ones in view. */
const SPARE = 12

/** A second line holds the reason. On a narrow screen it also holds what the columns say on a wide one. */
const hasSecondLine = (row: Row, narrow: boolean) => narrow || (row.kind !== 'other' && row.status !== 'valid')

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
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)

  /** Where each row starts, and at the end, where the last one stops. */
  const tops = useMemo(() => {
    const starts = [0]
    for (const { row } of rows) starts.push(starts.at(-1)! + (hasSecondLine(row, narrow) ? TWO_LINE_HEIGHT : ROW_HEIGHT))
    return starts
  }, [rows, narrow])
  const latestTops = useRef(tops)
  latestTops.current = tops

  const position = useRef(selected)
  const wasVisible = useRef(true)
  position.current = selected
  const selectedEdges = () => [latestTops.current[position.current] ?? 0, latestTops.current[position.current + 1] ?? 0] as const
  /** Reads the visible area, and notes whether the selected row is in it. */
  const measure = () => {
    const el = box.current!
    const [top, bottom] = selectedEdges()
    wasVisible.current = bottom > el.scrollTop && top < el.scrollTop + el.clientHeight - HEAD_HEIGHT
    setView({ top: el.scrollTop, height: el.clientHeight })
  }
  const showSelected = () => {
    const el = box.current!
    const [top, bottom] = selectedEdges()
    const visible = el.clientHeight - HEAD_HEIGHT
    if (top < el.scrollTop) el.scrollTop = top
    else if (bottom > el.scrollTop + visible) el.scrollTop = bottom - visible
    measure()
  }

  useEffect(() => {
    const el = box.current!
    // The table shrinks when the panel below it grows, which can hide the selected row.
    const observer = new ResizeObserver(() => (wasVisible.current ? showSelected() : measure()))
    observer.observe(el)
    el.addEventListener('scroll', measure, { passive: true })
    const width = matchMedia(NARROW)
    const onWidth = () => setNarrow(width.matches)
    width.addEventListener('change', onWidth)
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', measure)
      width.removeEventListener('change', onWidth)
    }
  }, [])

  const selectedId = rows[selected]?.id
  useLayoutEffect(showSelected, [selected, selectedId, narrow])

  const first = Math.max(0, rowAt(tops, view.top) - SPARE)
  const last = Math.min(rows.length, rowAt(tops, view.top + view.height) + 1 + SPARE)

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
          {first > 0 && <tr aria-hidden="true" style={{ height: tops[first] }} />}
          {rows.slice(first, last).map(({ id, row }, i) => {
            const position = first + i
            const second = !hasSecondLine(row, narrow) ? null : narrow && row.status !== 'invalid' ? factsLine(row) : reason(row)
            return (
              <tr key={id} id={`row-${id}`} aria-rowindex={position + 2} aria-selected={position === selected} className={`row ${row.status}${second === null ? '' : ' two'}`} onClick={() => onSelect(position)}>
                <td><NumberText result={row} />{row.duplicateOf !== undefined && <span className="repeat">repeat</span>}{second !== null && <span className="second">{second}</span>}</td>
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
          {last < rows.length && <tr aria-hidden="true" style={{ height: tops[rows.length]! - tops[last]! }} />}
        </tbody>
      </table>
    </div>
  )
}

/** The row at a height, found by halving, because a list can hold many thousands of rows. */
function rowAt(tops: number[], height: number): number {
  let low = 0
  let high = tops.length - 1
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (tops[middle]! <= height) low = middle
    else high = middle - 1
  }
  return low
}
