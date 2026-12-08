import * as React from "react"

/**
 * Keyboard access for scroll containers (WCAG 2.1.1; axe
 * `scrollable-region-focusable`). A region that scrolls but holds nothing
 * focusable can't be scrolled with the keyboard, so give it `tabIndex=0` —
 * but ONLY while it actually overflows, so short content doesn't get a
 * pointless tab stop. Re-checks on resize and content changes. A `tabindex`
 * the caller set itself is never touched.
 *
 * Returns a callback ref (React 19 ref cleanup): `<div ref={useKeyboardScrollable()}>`.
 * Combine with other refs via `mergeRefs(scrollRef, props.ref)`.
 */
export function useKeyboardScrollable<T extends HTMLElement>(): React.RefCallback<T> {
  return (el: T | null) => {
    if (!el) return
    const update = () => {
      const overflows = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
      const ours = el.dataset.keyboardScrollable != null
      if (overflows && !el.hasAttribute("tabindex")) {
        el.tabIndex = 0
        el.dataset.keyboardScrollable = ""
      } else if (!overflows && ours) {
        el.removeAttribute("tabindex")
        delete el.dataset.keyboardScrollable
      }
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    // Only childList/characterData — our own attribute writes can't re-trigger it.
    const mo = new MutationObserver(update)
    mo.observe(el, { childList: true, subtree: true, characterData: true })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }
}

/** Combine refs (object or callback) into one callback ref, forwarding cleanups. */
export function mergeRefs<T>(...refs: (React.Ref<T> | undefined)[]): React.RefCallback<T> {
  return (value) => {
    // Because this ref returns a cleanup, React won't call it with null on
    // detach — so each ref is detached here: its own cleanup if it returned
    // one, else a null call (callback) / null assignment (object).
    const detach: (() => void)[] = []
    for (const r of refs) {
      if (typeof r === "function") {
        const cleanup = r(value)
        detach.push(typeof cleanup === "function" ? cleanup : () => r(null))
      } else if (r) {
        ;(r as React.RefObject<T | null>).current = value
        detach.push(() => {
          ;(r as React.RefObject<T | null>).current = null
        })
      }
    }
    return () => detach.forEach((d) => d())
  }
}

/** `mergeRefs(a, b)` memoized, so the merged ref isn't re-attached every render. */
export function useMergedRefs<T>(a: React.Ref<T> | undefined, b: React.Ref<T> | undefined): React.RefCallback<T> {
  return mergeRefs(a, b)
}
