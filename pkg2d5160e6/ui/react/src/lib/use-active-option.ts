import * as React from "react"

/**
 * The highlighted ("active") option of a filterable option list — shared by
 * Combobox and MultiSelectInput, which keep DOM focus in a text field and drive the
 * Listbox through `aria-activedescendant` (APG combobox pattern).
 *
 * - `move(±1)` steps through enabled options, wrapping; `first()` / `last()`
 *   jump (Home / End). Disabled options are never active.
 * - When `resetKey` changes (the menu opened, the query changed), the highlight
 *   is kept if its option is still enabled and visible; otherwise it moves to
 *   `preferred` (e.g. the current selection) when that is visible, else to the
 *   first enabled option. Done during render (React's "store info from previous
 *   renders" pattern), so the highlight is right on the same paint — no
 *   setState-in-effect cascade.
 * - `active` is not cleared when the list closes; consumers gate it on `open`.
 *
 * Listbox has its own DOM-driven version for the standalone (`autoFocusable`)
 * case, where focus is on the list and items are read from the DOM.
 */
export function useActiveOption<T extends { value: string; disabled?: boolean }>({
  options,
  enabled,
  resetKey,
  preferred = null,
}: {
  /** The options currently shown (already filtered). */
  options: readonly T[]
  /** Re-seat the highlight only while true (e.g. the menu is open). */
  enabled: boolean
  /** Changes whenever the highlight should be re-validated (open + query). */
  resetKey: string
  /** Option to highlight on reset when visible (e.g. the selected value). */
  preferred?: string | null
}) {
  const [active, setActive] = React.useState<string | null>(null)
  const selectable = options.filter((o) => !o.disabled)

  const [prevKey, setPrevKey] = React.useState(resetKey)
  if (resetKey !== prevKey) {
    setPrevKey(resetKey)
    if (enabled && !(active != null && selectable.some((o) => o.value === active))) {
      const next =
        preferred != null && selectable.some((o) => o.value === preferred)
          ? preferred
          : (selectable[0]?.value ?? null)
      setActive(next)
    }
  }

  const move = (delta: number) => {
    const n = selectable.length
    if (n === 0) return
    const idx = active != null ? selectable.findIndex((o) => o.value === active) : -1
    const nextIdx = idx < 0 ? (delta > 0 ? 0 : n - 1) : (idx + delta + n) % n
    setActive(selectable[nextIdx].value)
  }
  const first = () => {
    if (selectable.length > 0) setActive(selectable[0].value)
  }
  const last = () => {
    if (selectable.length > 0) setActive(selectable[selectable.length - 1].value)
  }

  return { active, setActive, move, first, last, selectable }
}
