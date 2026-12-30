import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'

const EXAMPLE = `L17110MH1973PLC019786
AAA-1234
L1711OMH1973PLC019786
U72200XX2050PTC012345
L85101GJ1989PTC058691
U72900KA2010PTC086596
L17110MH1973PLC19786
F01518`

/** Lists longer than this take long enough to check that the page says so. About 20,000 numbers. */
const LONG_LIST = 400_000

/** On a phone, focusing the box opens a keyboard that covers half the page. There, the person taps the box first. */
const OPENS_KEYBOARD = window.matchMedia('(pointer: coarse)').matches

interface Props {
  text: string
  onText: (text: string) => void
  /** Returns false when there is nothing to check. */
  onCheck: (text: string) => boolean
}

export function PasteScreen({ text, onText, onCheck }: Props) {
  const [nothingFound, setNothingFound] = useState(false)
  const [checking, setChecking] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  // Coming back to a list: "Edit list" has gone from the page, so the keyboard and screen reader need a new place.
  useEffect(() => {
    if (!text) return
    if (OPENS_KEYBOARD) return title.current?.focus({ preventScroll: true })
    // New numbers go after the list, but take the place of the example.
    box.current!.setSelectionRange(text.trim() === EXAMPLE ? 0 : text.length, text.length)
    box.current!.scrollTop = box.current!.scrollHeight
  }, [])
  const finish = (list: string) => {
    setNothingFound(!onCheck(list))
    setChecking(false)
  }
  const check = (list: string) => {
    if (checking) return
    if (list.length < LONG_LIST) return finish(list)
    setChecking(true)
    // Lets the page draw the message before the work starts.
    setTimeout(() => finish(list), 50)
  }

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
      <h1 ref={title} tabIndex={-1}>Check a list of CINs <span>and LLPINs</span></h1>
      <p>See what each number tells you, and exactly what is wrong if it isn’t correct.</p>
      <textarea
        ref={box}
        aria-label="CINs and LLPINs, one per line"
        aria-describedby="hint"
        autoFocus={!OPENS_KEYBOARD}
        rows={9}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder={'Paste one number per line\n\nL17110MH1973PLC019786\nAAA-1234'}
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
          {checking ? 'Checking a long list. This can take a few seconds.' : nothingFound ? 'Nothing to check yet. Paste a number first.' : 'Your list stays in this browser.'}
        </span>
        {!text.trim() && <button type="button" className="outline" onClick={() => check(EXAMPLE)}>Try an example</button>}
        <button className="fill">{checking ? 'Checking…' : 'Check'}</button>
      </div>
    </form>
  )
}
