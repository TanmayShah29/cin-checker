import { useRef, useState } from 'react'
import { applyFix, nextAfterFix } from './cin/fix.ts'
import { checkList, type KnownLines } from './cin/list.ts'
import type { Row } from './cin/types.ts'
import { PasteScreen } from './ui/PasteScreen.tsx'
import { Results } from './ui/Results.tsx'
import { SiteHeader } from './ui/SiteHeader.tsx'

export function App() {
  const [text, setText] = useState('')
  /** The results on screen, or null while the list is being pasted or edited. */
  const [rows, setRows] = useState<Row[] | null>(null)

  const known = useRef<KnownLines>(new Map())

  /** Shows the results, or stays here when the text holds nothing to check. */
  const run = (list: string): Row[] => {
    const found = checkList(list, undefined, known.current)
    setText(list)
    if (found.length) setRows(found)
    return found
  }
  const fix = (row: Row) => (rows ? nextAfterFix(run(applyFix(text, row, rows)), row) : 0)

  const edit = () => {
    known.current = new Map()
    setRows(null)
  }

  return (
    <>
      <SiteHeader />
      <main className="screen">
        {rows ? (
          <Results rows={rows} onFix={fix} onEdit={edit} />
        ) : (
          <PasteScreen text={text} onText={setText} onCheck={(list) => run(list).length > 0} />
        )}
      </main>
    </>
  )
}
