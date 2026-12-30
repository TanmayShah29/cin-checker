import { useEffect, type RefObject } from 'react'

/** Moves the keyboard here when the control that had it has gone from the page. */
export function useFocusIfLost(target: RefObject<HTMLElement | null>, change: unknown) {
  useEffect(() => {
    if (document.activeElement === document.body) target.current?.focus({ preventScroll: true })
  }, [target, change])
}
