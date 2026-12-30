import { useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'

const EXAMPLE = `L17110MH1973PLC019786
AAA-1234
L1711OMH1973PLC019786
U72200XX2050PTC012345
L85101GJ1989PTC058691
U72900KA2010PTC086596
L17110MH1973PLC19786
F01518`

interface Props {
  text: string
  onText: (text: string) => void
  /** Returns false when there is nothing to check. */
  onCheck: (text: string) => boolean
}

export function PasteScreen({ text, onText, onCheck }: Props) {
  const [nothingFound, setNothingFound] = useState(false)
  const check = (list: string) => setNothingFound(!onCheck(list))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    check(text)
  }
  /** Pasting into an empty box goes straight to the results. */
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text')
    if (text.trim() || !pasted.trim()) return
    e.preventDefault()
    check(pasted)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) check(text)
  }

  return (
    <form className="start" onSubmit={onSubmit}>
      <h1>Check a list of CINs <span>and LLPINs</span></h1>
      <p>See what each number tells you, and exactly what is wrong if it isn’t correct.</p>
      <textarea
        aria-label="CINs and LLPINs, one per line"
        aria-describedby="hint"
        autoFocus
        rows={9}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder={'Paste your list here, one per line\n\nL17110MH1973PLC019786\nAAA-1234'}
        value={text}
        onChange={(e) => {
          setNothingFound(false)
          onText(e.target.value)
        }}
        onPaste={onPaste}
        onKeyDown={onKeyDown}
      />
      <div className="start-foot">
        <span id="hint" role="status">
          {nothingFound ? 'There is nothing to check yet. Paste at least one number.' : 'Your list stays in this browser.'}
        </span>
        <button type="button" className="outline" onClick={() => check(EXAMPLE)}>Try an example</button>
        <button className="fill">Check</button>
      </div>
    </form>
  )
}
