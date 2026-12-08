import * as React from "react"

/**
 * Controlled + uncontrolled state in one hook (AGENTS.md → React conventions 5).
 *
 * - Controlled when `prop !== undefined` (so `null` is a valid controlled value,
 *   e.g. Combobox's "no selection"). Otherwise the hook owns the state, seeded
 *   from `defaultProp` on mount.
 * - The returned setter updates internal state only when uncontrolled, and
 *   calls `onChange` in BOTH modes.
 *
 * ```tsx
 * const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
 * ```
 *
 * The setter is stable across renders while `onChange` and the controlled /
 * uncontrolled mode are unchanged.
 */
export function useControllableState<T>(
  prop: T | undefined,
  defaultProp: T,
  onChange?: (next: T) => void,
): [T, (next: T) => void] {
  const isControlled = prop !== undefined
  const [internal, setInternal] = React.useState<T>(defaultProp)
  const value = isControlled ? prop : internal

  // useCallback is deliberate (AGENTS.md → React conventions 2, "a stable
  // identity a memoized child depends on"): callers put this setter in context
  // values, so its identity must not change every render.
  const setValue = React.useCallback(
    (next: T) => {
      if (!isControlled) setInternal(next)
      onChange?.(next)
    },
    [isControlled, onChange],
  )

  return [value, setValue]
}
