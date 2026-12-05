import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Point } from '../../domain'

const LONG_PRESS_MS = 350
const SCROLL_SLOP_PX = 8

/**
 * Tap opens, long press starts a drag. Moving before the long press fires means the user is
 * scrolling, so the gesture is dropped. Shared by timeline cards and clock arcs.
 */
export function useLongPressDrag<E extends Element>(handlers: {
  onTap: () => void
  onDragStart: (start: Point) => void
  onDrag: (start: Point, current: Point) => void
  onDrop: () => void
  onCancel: () => void
}) {
  const ref = useRef<E>(null)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<{
    pointerId: number
    start: Point
    timer: number | undefined
    dragging: boolean
    moved: boolean
  } | null>(null)

  // Chrome on Android scrolls the page on touchmove unless it is cancelled; it must be a
  // non-passive native listener, which React's synthetic onTouchMove cannot provide.
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const onTouchMove = (event: Event) => {
      if (gesture.current?.dragging) event.preventDefault()
    }
    element.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => element.removeEventListener('touchmove', onTouchMove)
  }, [])

  const finish = () => {
    if (gesture.current) window.clearTimeout(gesture.current.timer)
    gesture.current = null
    setDragging(false)
  }

  const props = {
    onContextMenu: (event: MouseEvent<E>) => event.preventDefault(),
    onPointerDown: (event: PointerEvent<E>) => {
      if (event.button !== 0) return
      const start = { x: event.clientX, y: event.clientY }
      const timer = window.setTimeout(() => {
        const g = gesture.current
        if (!g || g.moved) return
        g.dragging = true
        setDragging(true)
        ref.current?.setPointerCapture(g.pointerId)
        navigator.vibrate?.(15)
        handlers.onDragStart(g.start)
      }, LONG_PRESS_MS)
      gesture.current = { pointerId: event.pointerId, start, timer, dragging: false, moved: false }
    },
    onPointerMove: (event: PointerEvent<E>) => {
      const g = gesture.current
      if (!g || g.pointerId !== event.pointerId) return
      const current = { x: event.clientX, y: event.clientY }
      if (!g.dragging) {
        if (Math.hypot(current.x - g.start.x, current.y - g.start.y) > SCROLL_SLOP_PX) {
          g.moved = true
          window.clearTimeout(g.timer)
        }
        return
      }
      handlers.onDrag(g.start, current)
    },
    onPointerUp: (event: PointerEvent<E>) => {
      const g = gesture.current
      if (!g || g.pointerId !== event.pointerId) return
      finish()
      if (g.dragging) handlers.onDrop()
      else if (!g.moved) handlers.onTap()
    },
    onPointerCancel: () => {
      const wasDragging = gesture.current?.dragging ?? false
      finish()
      if (wasDragging) handlers.onCancel()
    },
  }

  return { ref, dragging, props }
}
