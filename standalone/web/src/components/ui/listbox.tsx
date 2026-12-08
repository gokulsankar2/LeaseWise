"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { Checkbox } from "./checkbox"
import "./listbox.scss"

/**
 * c3 Listbox — verified against Figma node 44019-19886 (items 45033-13283,
 * menu header 45033-14580).
 *
 * Bare list surface (no Popover wrapping). Composable subcomponents:
 *   <Listbox mode="single | multiple">
 *     <ListboxHeader>Group</ListboxHeader>
 *     <ListboxItem value="a" label="Apple" />
 *     <ListboxSeparator />
 *     <ListboxItem value="b" label="Banana" subLabel="yellow" />
 *   </Listbox>
 *
 * BEM nesting mirrors Figma: outer `.listbox-item` (Item Frame, 4px L/R
 * padding) wraps inner `.listbox-item__state` (State Container, 8px padding,
 * owns hover/pressed/selected backgrounds). The outer frame stays color-free
 * so hover never bleeds to the popover edge.
 *
 * When `autoFocusable` (default true), Listbox handles its own keyboard.
 * When false, the parent (e.g. Combobox input) drives `activeValue` via the
 * controlled prop.
 */

type ListboxMode = "single" | "multiple"

type ListboxContextValue = {
  mode: ListboxMode
  // false when role="menu": items are transient actions, not persisted selections,
  // so they render role="menuitem" with no aria-selected. A consumer may still
  // mark the current choice per item via ListboxItem `selected` (menuitemradio).
  selectable: boolean
  itemRole: "option" | "menuitem"
  selectedValues: Set<string>
  activeValue: string | null
  listboxId: string
  itemIdFor: (value: string) => string
  onItemClick: (value: string, disabled?: boolean) => void
  onItemMouseEnter: (value: string) => void
  // Pointer left the row. When Listbox owns the active (highlighted) state
  // (uncontrolled), the hover highlight must follow the pointer and clear on
  // leave; otherwise the last-hovered row stays stuck (real bug on the C3 Code
  // tools menu). No-op when a parent drives `activeValue` (Combobox/MultiSelectInput).
  onItemMouseLeave: (value: string) => void
}

const ListboxContext = React.createContext<ListboxContextValue | null>(null)

function useListboxContext(component: string): ListboxContextValue {
  const ctx = React.useContext(ListboxContext)
  if (!ctx) throw new Error(`<${component}> must be used inside <Listbox>`)
  return ctx
}

type ListboxProps = Omit<React.HTMLAttributes<HTMLUListElement>, "onSelect" | "role" | "defaultValue"> & {
  // "listbox" (default) persists a selection and shows checkmarks; "menu" turns
  // the surface into an actions menu (role="menu"/"menuitem", no selection chrome).
  role?: "listbox" | "menu"
  mode?: ListboxMode
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
  values?: string[]
  defaultValues?: string[]
  onValuesChange?: (values: string[]) => void
  activeValue?: string | null
  defaultActiveValue?: string | null
  onActiveValueChange?: (value: string | null) => void
  autoFocusable?: boolean
  children: React.ReactNode
}

function Listbox({
  role = "listbox",
  mode = "single",
  value,
  defaultValue = null,
  onValueChange,
  values,
  defaultValues,
  onValuesChange,
  activeValue,
  defaultActiveValue = null,
  onActiveValueChange,
  autoFocusable = true,
  className,
  children,
  id,
  ...props
}: ListboxProps) {
  const reactId = React.useId()
  const listboxId = id ?? `listbox-${reactId}`
  const itemIdFor = (v: string) => `${listboxId}-option-${v}`
  const selectable = role !== "menu"
  const itemRole: "option" | "menuitem" = role === "menu" ? "menuitem" : "option"

  // --- Selection state ---
  const isSingleControlled = value !== undefined
  const isMultiControlled = values !== undefined
  const [singleInternal, setSingleInternal] = React.useState<string | null>(defaultValue)
  const [multiInternal, setMultiInternal] = React.useState<string[]>(defaultValues ?? [])

  const selectedValues = React.useMemo(() => {
    if (mode === "single") {
      const v = isSingleControlled ? value : singleInternal
      return new Set(v != null ? [v] : [])
    }
    const arr = isMultiControlled ? values : multiInternal
    return new Set(arr ?? [])
  }, [mode, value, singleInternal, values, multiInternal, isSingleControlled, isMultiControlled])

  // --- Active (highlighted) state ---
  const isActiveControlled = activeValue !== undefined
  const [activeInternal, setActiveInternal] = React.useState<string | null>(defaultActiveValue)
  const currentActive = isActiveControlled ? (activeValue ?? null) : activeInternal

  const setActive = (next: string | null) => {
    if (!isActiveControlled) setActiveInternal(next)
    onActiveValueChange?.(next)
  }

  // Clear the hover highlight when the pointer leaves a row, so the active
  // (hover) state follows the pointer instead of sticking on the last-hovered
  // row. Only when Listbox owns the state (uncontrolled) — a controlled parent
  // (Combobox/MultiSelectInput) keeps full control of `activeValue`.
  const clearActiveOnLeave = (v: string) => {
    if (isActiveControlled) return
    setActiveInternal((cur) => (cur === v ? null : cur))
  }

  const commitSingle = (next: string | null) => {
    if (!isSingleControlled) setSingleInternal(next)
    onValueChange?.(next)
  }

  const commitMulti = (next: string[]) => {
    if (!isMultiControlled) setMultiInternal(next)
    onValuesChange?.(next)
  }

  const handleItemClick = (v: string, disabled?: boolean) => {
    if (disabled) return
    // Menu mode (role="menu"): fire the change as a transient action without
    // persisting any selection, so no row ever renders as selected.
    if (!selectable) {
      onValueChange?.(v)
      setActive(v)
      return
    }
    if (mode === "single") {
      commitSingle(v)
    } else {
      const next = new Set(selectedValues)
      if (next.has(v)) next.delete(v)
      else next.add(v)
      commitMulti(Array.from(next))
    }
    setActive(v)
  }

  // --- DOM-based keyboard nav (autoFocusable only) ---
  const ulRef = React.useRef<HTMLUListElement>(null)

  const getFocusableValues = (): string[] => {
    const ul = ulRef.current
    if (!ul) return []
    return Array.from(
      ul.querySelectorAll<HTMLLIElement>(
        '[role="option"]:not([data-disabled]), [role="menuitem"]:not([data-disabled]), [role="menuitemradio"]:not([data-disabled]), [role="menuitemcheckbox"]:not([data-disabled])',
      ),
    )
      .map((el) => el.getAttribute("data-value"))
      .filter((v): v is string => v != null)
  }

  // Typeahead buffer.
  const typeaheadRef = React.useRef<{ buffer: string; timer: number | null }>({
    buffer: "",
    timer: null,
  })

  const findByTypeahead = (char: string): string | null => {
    const t = typeaheadRef.current
    if (t.timer != null) window.clearTimeout(t.timer)
    t.buffer = (t.buffer + char).toLowerCase()
    t.timer = window.setTimeout(() => {
      t.buffer = ""
      t.timer = null
    }, 500)
    const ul = ulRef.current
    if (!ul) return null
    const items = Array.from(
      ul.querySelectorAll<HTMLLIElement>(
        '[role="option"]:not([data-disabled]), [role="menuitem"]:not([data-disabled]), [role="menuitemradio"]:not([data-disabled]), [role="menuitemcheckbox"]:not([data-disabled])',
      ),
    )
    const match = items.find((el) => {
      const text = (el.textContent ?? "").trim().toLowerCase()
      return text.startsWith(t.buffer)
    })
    return match?.getAttribute("data-value") ?? null
  }

  const moveActive = (delta: number) => {
    const list = getFocusableValues()
    if (list.length === 0) return
    const idx = currentActive ? list.indexOf(currentActive) : -1
    const nextIdx = idx < 0 ? (delta > 0 ? 0 : list.length - 1) : (idx + delta + list.length) % list.length
    setActive(list[nextIdx])
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (!autoFocusable) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      moveActive(1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      moveActive(-1)
    } else if (e.key === "Home") {
      e.preventDefault()
      const list = getFocusableValues()
      if (list.length > 0) setActive(list[0])
    } else if (e.key === "End") {
      e.preventDefault()
      const list = getFocusableValues()
      if (list.length > 0) setActive(list[list.length - 1])
    } else if (e.key === "Enter" || e.key === " ") {
      if (currentActive != null) {
        e.preventDefault()
        handleItemClick(currentActive)
      }
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const match = findByTypeahead(e.key)
      if (match != null) {
        e.preventDefault()
        setActive(match)
      }
    }
  }

  const onFocus = (e: React.FocusEvent<HTMLUListElement>) => {
    if (autoFocusable && currentActive == null) {
      const list = getFocusableValues()
      if (list.length > 0) setActive(list[0])
    }
    props.onFocus?.(e)
  }

  const ctxValue: ListboxContextValue = ({
    mode,
    selectable,
    itemRole,
    selectedValues,
    activeValue: currentActive,
    listboxId,
    itemIdFor,
    onItemClick: handleItemClick,
    onItemMouseEnter: setActive,
    onItemMouseLeave: clearActiveOnLeave,
  })

  return (
    <ListboxContext.Provider value={ctxValue}>
      <ul
        {...props}
        ref={ulRef}
        id={listboxId}
        role={role}
        aria-multiselectable={(selectable && mode === "multiple") || undefined}
        aria-activedescendant={currentActive ? itemIdFor(currentActive) : undefined}
        tabIndex={autoFocusable ? 0 : -1}
        data-slot="listbox"
        data-mode={mode}
        className={cn("listbox", className)}
        onKeyDown={(e) => {
          onKeyDown(e)
          props.onKeyDown?.(e)
        }}
        onFocus={onFocus}
      >
        {children}
      </ul>
    </ListboxContext.Provider>
  )
}

type ListboxItemProps = Omit<React.HTMLAttributes<HTMLLIElement>, "onClick"> & {
  value: string
  label: React.ReactNode
  subLabel?: React.ReactNode
  leftIcon?: React.ReactNode
  trailingIcon?: React.ReactNode
  /** Inline badge after the label (Figma Menu Item showBadge slot — pass a <Badge>). */
  badge?: React.ReactNode
  /** Right-aligned keyboard shortcut hint (Figma Menu Item showShortcut slot). */
  shortcut?: React.ReactNode
  disabled?: boolean
  /**
   * Menu mode only (`role="menu"`): mark this row as the current choice — Figma
   * Menu Item State=Selected (45033:14136): bg-selected fill + trailing fg-accent
   * check. Passing a boolean (true OR false) makes the row a `menuitemradio` with
   * `aria-checked`. Ignored in listbox mode, where selection comes from `value`.
   */
  selected?: boolean
}

function ListboxItem({
  value,
  label,
  subLabel,
  leftIcon,
  trailingIcon,
  badge,
  shortcut,
  disabled,
  selected,
  className,
  ...props
}: ListboxItemProps) {
  const ctx = useListboxContext("ListboxItem")
  // Listbox mode: selection is persisted by the Listbox. Menu mode: rows are
  // transient actions, selected only when the consumer marks the current choice.
  const isSelected = ctx.selectable ? ctx.selectedValues.has(value) : selected === true
  const isMenuRadio = !ctx.selectable && selected !== undefined
  const isMulti = ctx.mode === "multiple"
  // Menu + multiple = Figma Menu Item Checkbox=yes → menuitemcheckbox.
  const role = isMenuRadio ? (isMulti ? "menuitemcheckbox" : "menuitemradio") : ctx.itemRole
  const isActive = ctx.activeValue === value
  const itemId = ctx.itemIdFor(value)

  if (isMulti && leftIcon != null && process.env.NODE_ENV !== "production") {
    console.warn(
      `[ListboxItem] leftIcon is ignored for value="${value}" because the parent Listbox is in mode="multiple" (checkbox replaces the leading slot).`,
    )
  }

  // Figma Menu Item (45033:14136) draws the selected check (`selectedIndicator`,
  // fg-accent) and the right icon (`showRightIcon`) as two separate slots, check
  // first — the check never replaces a chevron.
  const showCheck = !isMulti && isSelected

  return (
    <li
      {...props}
      id={itemId}
      role={role}
      aria-selected={ctx.selectable ? isSelected : undefined}
      aria-checked={isMenuRadio ? isSelected : undefined}
      // data-disabled drives styling + keyboard skipping; aria-disabled tells
      // assistive tech the option exists but can't be chosen (APG listbox).
      aria-disabled={disabled || undefined}
      data-value={value}
      data-selected={isSelected || undefined}
      data-active={isActive || undefined}
      data-disabled={disabled || undefined}
      className={cn("listbox-item", className)}
      onClick={() => ctx.onItemClick(value, disabled)}
      onMouseEnter={() => {
        if (!disabled) ctx.onItemMouseEnter(value)
      }}
      onMouseLeave={() => {
        if (!disabled) ctx.onItemMouseLeave(value)
      }}
      onMouseDown={(e) => {
        // Prevent the listbox from losing focus when consumer wraps in Popover/Combobox.
        e.preventDefault()
      }}
    >
      <div className="listbox-item__state">
        {isMulti ? (
          // Visual only — the option's aria-selected carries the state. `inert`
          // keeps the checkbox out of the a11y tree + tab order so it isn't a
          // second, nested control inside role="option".
          <span className="listbox-item__checkbox inline-flex shrink-0 pointer-events-none" inert>
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => {}}
              disabled={disabled}
              size="sm"
              tabIndex={-1}
            />
          </span>
        ) : leftIcon != null ? (
          <span className="listbox-item__leading inline-flex shrink-0 [&_svg]:size-4">
            {leftIcon}
          </span>
        ) : null}
        <span className="listbox-item__text font-sans">
          <span className="listbox-item__label-row flex w-full items-center gap-[var(--c3-style-spacing-8)]">
            <span className="listbox-item__label text-c3-regular-label-l2 truncate">
              {label}
            </span>
            {badge != null && (
              <span className="listbox-item__badge inline-flex shrink-0">{badge}</span>
            )}
            {shortcut != null && (
              <span className="listbox-item__shortcut min-w-0 flex-1 truncate text-right text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]">
                {shortcut}
              </span>
            )}
          </span>
          {subLabel != null && (
            <span className="listbox-item__sub text-c3-regular-body-p3 truncate">
              {subLabel}
            </span>
          )}
        </span>
        {showCheck && (
          <span
            aria-hidden="true"
            data-slot="listbox-item-check"
            className="listbox-item__check inline-flex shrink-0 [&_svg]:size-4"
          >
            <Check />
          </span>
        )}
        {!isMulti && trailingIcon != null && (
          <span className="listbox-item__trailing inline-flex shrink-0 [&_svg]:size-4">
            {trailingIcon}
          </span>
        )}
      </div>
    </li>
  )
}

type ListboxHeaderProps = React.HTMLAttributes<HTMLLIElement> & {
  /** Figma Menu Section Title Style=Nested: adds a 16px leading indent spacer. */
  nested?: boolean
}

function ListboxHeader({ className, children, nested = false, ...props }: ListboxHeaderProps) {
  return (
    <li
      {...props}
      role="presentation"
      data-slot="listbox-header"
      data-nested={nested || undefined}
      className={cn(
        "listbox-header",
        "flex items-center gap-[var(--c3-style-spacing-8)]",
        "font-sans text-c3-regular-label-l3",
        className,
      )}
    >
      {nested && <span aria-hidden="true" className="listbox-header__indent size-4 shrink-0" />}
      {children}
    </li>
  )
}

type ListboxSeparatorProps = React.HTMLAttributes<HTMLLIElement>

function ListboxSeparator({ className, ...props }: ListboxSeparatorProps) {
  return (
    <li
      {...props}
      role="separator"
      aria-orientation="horizontal"
      data-slot="listbox-separator"
      className={cn("listbox-separator", className)}
    >
      {/* The <li> owns role="separator"; render the bare 1px rule (Separator's
          visual) so we don't nest a second role="separator". */}
      <div
        aria-hidden="true"
        className="h-px w-full shrink-0 bg-[var(--c3-style-basic-border-border)]"
      />
    </li>
  )
}

export { Listbox, ListboxItem, ListboxHeader, ListboxSeparator }
export type {
  ListboxProps,
  ListboxItemProps,
  ListboxHeaderProps,
  ListboxSeparatorProps,
  ListboxMode,
}
