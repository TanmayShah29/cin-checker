import { useEffect, useRef, useState } from 'react'
import { applyFix, lineAt, nextAfterFix, withLine } from './cin/fix.ts'
import { checkList, type KnownLines } from './cin/list.ts'
import type { Row } from './cin/types.ts'
import { savedList, saveList } from './savedList.ts'
import { PasteScreen } from './ui/PasteScreen.tsx'
import { Results } from './ui/Results.tsx'
import { SiteFooter } from './ui/SiteFooter.tsx'
import { SiteHeader } from './ui/SiteHeader.tsx'

/** The results have their own entry in the browser's history, so that Back returns to the list. */
const onResultsEntry = () => Boolean((history.state as { results?: boolean } | null)?.results)

/** A line as it was before a fix, and the position of the fixed row. */
interface Fixed {
  position: number
  line: number
  before: string
}

export function App() {
  const [text, setText] = useState(savedList)
  const known = useRef<KnownLines>(new Map())
  /** The results on screen, or null while the list is being pasted or edited. */
  const [rows, setRows] = useState<Row[] | null>(() => {
    const found = onResultsEntry() ? checkList(text, undefined, known.current) : []
    return found.length ? found : null
  })
  const [fixes, setFixes] = useState<Fixed[]>([])

  useEffect(() => saveList(text), [text])

  /** Shows the results, or stays here when the text holds nothing to check. */
  const run = (list: string): Row[] => {
    const found = checkList(list, undefined, known.current)
    setText(list)
    if (found.length) {
      setRows(found)
      if (!onResultsEntry()) history.pushState({ results: true }, '')
    }
    return found
  }

  const fix = (row: Row) => {
    if (!rows) return 0
    setFixes([...fixes, { position: rows.indexOf(row), line: row.line, before: lineAt(text, row.line) }])
    return nextAfterFix(run(applyFix(text, row, rows)), row)
  }
  const undo = () => {
    const last = fixes.at(-1)!
    setFixes(fixes.slice(0, -1))
    run(withLine(text, last.line, last.before))
    return last.position
  }

  useEffect(() => {
    const onHistory = () => {
      if (onResultsEntry()) return void run(text)
      known.current = new Map()
      setRows(null)
      setFixes([])
      // Leaves an empty line at the end, where the next number goes.
      setText(!text || /[\r\n]$/.test(text) ? text : `${text}\n`)
    }
    addEventListener('popstate', onHistory)
    return () => removeEventListener('popstate', onHistory)
  }, [text])

  return (
    <>
      <SiteHeader />
      <main className="screen">
        {rows ? (
          <Results rows={rows} fixedLine={fixes.at(-1)?.line} onFix={fix} onUndo={undo} onEdit={() => history.back()} />
        ) : (
          <PasteScreen text={text} onText={setText} onCheck={(list) => run(list).length > 0} />
        )}
      </main>
      <SiteFooter />
    </>
  )
}
