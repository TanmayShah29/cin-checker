import type { Result } from '../cin/types.ts'
import { numberRuns, type Run } from './present.ts'

export const Runs = ({ runs }: { runs: Run[] }) => runs.map((r, i) => <span key={i} className={r.wrong ? 'hit' : undefined}>{r.text}</span>)

/** The whole number. When something is wrong, the correct characters fade so that the mistake stands out. */
export function NumberText({ result }: { result: Result }) {
  const runs = numberRuns(result)
  return <span className={runs.some((r) => r.wrong) ? 'number faded' : 'number'}><Runs runs={runs} /></span>
}
