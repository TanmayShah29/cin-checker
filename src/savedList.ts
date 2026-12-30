const KEY = 'cin-checker-list'

/** The list from before a reload. It is kept only in this browser tab. */
export function savedList(): string {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

/** Storage can be full or turned off. Then nothing is kept, so that an older list never comes back. */
export function saveList(text: string) {
  try {
    sessionStorage.removeItem(KEY)
    sessionStorage.setItem(KEY, text)
  } catch {
    return
  }
}
