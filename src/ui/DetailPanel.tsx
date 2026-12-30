import type { Row } from '../cin/types.ts'
import { NumberText, Runs } from './NumberText.tsx'
import { fixLabel, messages, partViews } from './present.ts'

interface Props {
  row: Row
  /** Position in the list being shown, counted from 1. */
  place: number
  total: number
  onStep: (by: number) => void
  onFix: () => void
}

/** Explains the selected number: its parts, what is wrong, and a fix when there is one. */
export function DetailPanel({ row, place, total, onStep, onFix }: Props) {
  const parts = partViews(row)
  return (
    <section className="panel detail" aria-label="Selected number">
      <header>
        <h2>Line {row.line}{row.duplicateOf !== undefined && <span>{row.duplicateOf === row.line ? 'Repeated on this line' : `Same number as line ${row.duplicateOf}`}</span>}</h2>
        <div className="stepper">
          <span>{place.toLocaleString('en-IN')} of {total.toLocaleString('en-IN')}</span>
          <button aria-label="Previous number" disabled={place === 1} onClick={() => onStep(-1)}><Chevron left /></button>
          <button aria-label="Next number" disabled={place === total} onClick={() => onStep(1)}><Chevron /></button>
        </div>
      </header>
      {parts.length ? (
        <dl className="parts">
          {parts.map((p) => (
            <div key={p.label} className={p.wrong ? 'bad' : undefined}>
              <dt>{p.label}</dt>
              <dd><Runs runs={p.runs} /></dd>
              <dd className="meaning">{p.meaning}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="whole"><NumberText result={row} /></div>
      )}
      <div className="answer" aria-live="polite">
        <div className="causes">{messages(row).map((m, i) => <p key={i}><strong>{m.title}</strong>{m.detail}</p>)}</div>
        {row.suggestion && <button className="fill" onClick={onFix}>{fixLabel(row)}</button>}
      </div>
      {row.tidied.length > 0 && <p className="tidied">Before checking: {row.tidied.map((t) => t.charAt(0).toLowerCase() + t.slice(1)).join(', ')}.</p>}
    </section>
  )
}

const Chevron = ({ left }: { left?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={left ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'} />
  </svg>
)
