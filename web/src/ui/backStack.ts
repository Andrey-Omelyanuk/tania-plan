import { useEffect, useRef } from 'react'

// In an installed PWA the Android back gesture walks browser history; with nothing pushed it
// closes the whole app. Each open sheet pushes a history entry so "back" closes the sheet instead.
const stack: Array<() => void> = []
let ignoredPops = 0

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ignoredPops > 0) {
      ignoredPops -= 1
      return
    }
    stack.pop()?.()
  })
}

export function useBackClose(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const close = () => onCloseRef.current()
    stack.push(close)
    history.pushState({ sheet: stack.length }, '')
    return () => {
      const index = stack.indexOf(close)
      // Still on the stack means the sheet was closed by a button, not by "back":
      // drop the history entry it pushed without closing anything else.
      if (index !== -1) {
        stack.splice(index, 1)
        ignoredPops += 1
        history.back()
      }
    }
  }, [open])
}
