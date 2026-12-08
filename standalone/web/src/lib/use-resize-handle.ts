import * as React from "react"

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export interface ResizeHandleOptions {
  /** The current size (px) — read when a drag starts and for keyboard steps. */
  size: number
  min: number
  max: number
  /** Which pointer coordinate drives the size: `x` for a vertical edge, `y` for a horizontal one. */
  axis: "x" | "y"
  /** `1` = the size grows as the pointer moves right/down; `-1` = as it moves left/up. */
  direction: 1 | -1
  /** Keys that grow / shrink by `step` (Home → `min`, End → `max` always). */
  growKey: string
  shrinkKey: string
  /** Keyboard step in px. Default 16. */
  step?: number
  /** `false` → the handle ignores pointer and keyboard input. Default true. */
  enabled?: boolean
  /** Apply a requested size; return the size actually applied (clamped). */
  apply: (next: number) => number
  /** Fires once per gesture with the final size (pointer release, cancel, or a key step). */
  onResizeEnd?: (size: number) => void
}

/**
 * The drag + keyboard behavior of a resize edge (`role="separator"`), shared by
 * SidePanel, SideNavPanel and BottomDrawer. A drag follows the pointer on the
 * window, locks the page cursor and text selection for the gesture, and always
 * cleans up: on release, on `pointercancel` (touch scroll, OS gesture) and if
 * the component unmounts mid-drag — the three copies this replaced leaked the
 * listeners and the body cursor in the last two cases.
 */
export function useResizeHandle({
  size,
  min,
  max,
  axis,
  direction,
  growKey,
  shrinkKey,
  step = 16,
  enabled = true,
  apply,
  onResizeEnd,
}: ResizeHandleOptions) {
  const [resizing, setResizing] = React.useState(false)
  const teardownRef = React.useRef<(() => void) | null>(null)

  React.useEffect(() => () => teardownRef.current?.(), [])

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (!enabled || event.button !== 0) return
    event.preventDefault()
    teardownRef.current?.()
    const coord = (e: { clientX: number; clientY: number }) => (axis === "x" ? e.clientX : e.clientY)
    const start = coord(event)
    const startSize = size
    const sizeAt = (e: { clientX: number; clientY: number }) =>
      clamp(startSize + direction * (coord(e) - start), min, max)
    let last = startSize
    setResizing(true)

    const onMove = (e: PointerEvent) => {
      last = apply(startSize + direction * (coord(e) - start))
    }
    const teardown = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onCancel)
      document.body.style.removeProperty("cursor")
      document.body.style.removeProperty("user-select")
      teardownRef.current = null
      setResizing(false)
    }
    const onUp = (e: PointerEvent) => {
      teardown()
      onResizeEnd?.(sizeAt(e))
    }
    const onCancel = () => {
      teardown()
      onResizeEnd?.(last)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onCancel)
    document.body.style.cursor = axis === "x" ? "col-resize" : "row-resize"
    document.body.style.userSelect = "none"
    teardownRef.current = teardown
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!enabled) return
    let next: number | null = null
    if (event.key === growKey) next = size + step
    else if (event.key === shrinkKey) next = size - step
    else if (event.key === "Home") next = min
    else if (event.key === "End") next = max
    if (next == null) return
    event.preventDefault()
    // Apply FIRST, as its own statement: `onResizeEnd?.(apply(next))` skips
    // evaluating its argument (so never resizes) when no onResizeEnd is passed.
    const applied = apply(next)
    onResizeEnd?.(applied)
  }

  return { onPointerDown, onKeyDown, resizing }
}
