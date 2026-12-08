import type * as React from "react"
import { useState } from "react"

/**
 * Combo-row behavior for a `ListItem` used as ONE selectable target (like a
 * combobox option): a press anywhere on the row runs its action, and its hover
 * state is the List Item's own `hover` overlay (Figma Hover rect, inset:0,
 * basic-bg-hover) — not the nested ghost button's. The nested button stays as
 * the keyboard / a11y trigger; its own hover + pressed overlay is suppressed so
 * the row never double-darkens.
 *
 * Used by the AI Chat File Changes rows + popovers and the AI Chat input
 * Model/Effort popover's Model row.
 *
 *   const { hover, handlers } = useComboRowHover(props)
 *   <ListItem className={cn(COMBO_ROW_CLASS, className)} hover={hover} onClick={…} {...props} {...handlers} />
 */
export const COMBO_ROW_CLASS =
  "cursor-pointer [&_[data-slot=button]:hover]:after:bg-transparent [&_[data-slot=button]:active]:after:bg-transparent"

type ComboRowHandlers = Pick<
  React.ComponentProps<"div">,
  "onPointerEnter" | "onPointerLeave" | "onFocus" | "onBlur"
>

/** Row hover = pointer over the row OR keyboard focus inside it (focus-visible).
 *  Chains the consumer's own handlers (spread `handlers` AFTER the consumer props). */
export function useComboRowHover(props: ComboRowHandlers = {}) {
  const [pointer, setPointer] = useState(false)
  const [focus, setFocus] = useState(false)
  const handlers: ComboRowHandlers = {
    onPointerEnter: (e) => {
      props.onPointerEnter?.(e)
      setPointer(true)
    },
    onPointerLeave: (e) => {
      props.onPointerLeave?.(e)
      setPointer(false)
    },
    onFocus: (e) => {
      props.onFocus?.(e)
      setFocus((e.target as HTMLElement).matches(":focus-visible"))
    },
    onBlur: (e) => {
      props.onBlur?.(e)
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false)
    },
  }
  return { hover: pointer || focus, handlers }
}
