/**
 * Ref callback factory for a Radix Popover.Content whose size follows the
 * popper's measurements (input menus: "at least as wide as the field, never
 * taller than the space available").
 *
 * Copies Radix's variables (e.g. `--radix-popover-trigger-width`,
 * `--radix-popover-content-available-height`) onto the content as your own
 * variables ONE FRAME LATER, and only when the value changed. Bind the size to
 * your variable with Radix's as the fallback:
 *
 *   const menuRef = syncPopperSize([["--radix-popover-trigger-width", "--x-menu-min-width"]])
 *   <PopoverPrimitive.Content ref={menuRef}
 *     style={{ minWidth: "var(--x-menu-min-width, var(--radix-popover-trigger-width))" }} />
 *
 * Why: Floating UI rewrites those variables inside its own ResizeObserver
 * callback. Bound straight to `min-width` / `max-height`, each rewrite resizes
 * the observed popper again within the same frame. While an ancestor's
 * transform animates (a popover zooming in changes the anchor's measured rect
 * every frame) that raised "ResizeObserver loop completed with undelivered
 * notifications" on every frame (MultiSelectInput in the DataGrid filter
 * popover, 2026-10-19). Applied in rAF, the resize lands before the next
 * frame's observation instead. Until the first copy the content reads Radix's
 * variables directly, so the first paint is unchanged.
 *
 * Create the callback once (module scope) so React doesn't re-attach it on
 * every render.
 */
export function syncPopperSize(pairs: readonly (readonly [from: string, to: string])[]) {
  return (content: HTMLElement | null) => {
    // Radix writes the variables to the popper wrapper's inline style.
    const wrapper = content?.parentElement
    if (!content || !wrapper) return
    let raf = 0
    const copy = () => {
      raf = 0
      const cs = getComputedStyle(content)
      for (const [from, to] of pairs) {
        const value = cs.getPropertyValue(from).trim()
        if (value && content.style.getPropertyValue(to) !== value) content.style.setProperty(to, value)
      }
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(copy)
    }
    const mo = new MutationObserver(schedule)
    mo.observe(wrapper, { attributes: true, attributeFilter: ["style"] })
    schedule()
    return () => {
      cancelAnimationFrame(raf)
      mo.disconnect()
    }
  }
}
