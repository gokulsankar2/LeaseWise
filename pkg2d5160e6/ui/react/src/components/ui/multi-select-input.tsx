"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { ChevronDown, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { useActiveOption } from "@/lib/use-active-option"
import { syncPopperSize } from "@/lib/sync-popper-size"
import { Badge } from "./badge"
import { DropdownMenuHeader } from "./dropdown-menu"
import { Listbox, ListboxItem } from "./listbox"
import type { ComboboxOption } from "./combobox"
import "./multi-select-input.scss"

/**
 * c3 MultiSelectInput — Figma node 43701-4344 (field) + Menu Header 47208-9674.
 *
 * The field shows ONLY the selected values as removable chips (Figma Outline
 * Badge, closable). Clicking it opens the menu:
 *
 *   ┌ [🔍 Search            ] ┐   search — auto-focused on open
 *   │ Select All (n)    Reset │   n = options matching the search
 *   │ ───────────────────────  │
 *   │ ☑ Option …              │   Listbox mode="multiple"; stays open while toggling
 *   └─────────────────────────┘
 *
 * Behavior (user-approved 2026-10-06):
 *   - Search lives in the menu (not inline in the field) for EVERY MultiSelectInput.
 *   - Select All selects the options matching the search (all of them when the
 *     search is empty). Reset clears EVERY selected value.
 *   - The Select All / Reset header is on by default (`selectAll={false}` hides it).
 *   - Leading search icon in the FIELD is off by default (`showSearchIcon`).
 *     Figma's Multi Select Input defaults it on — approved deviation.
 *   - `overflow`:
 *       "wrap" (default) — chips wrap and the field grows vertically, up to
 *         `maxRows` rows (default 5); past that, the last row ends in "+N".
 *       "collapse" — for tight containers (e.g. a DataGrid action row): one
 *         row; show as many chips as fit, then a "+N" pill (no X) for the rest.
 *         If no chip fits, only "+N". Clicking "+N" opens the menu.
 *   - The menu is at least as wide as the field and grows for long labels.
 */

type MultiSelectInputSize = "sm" | "md" | "lg"
type MultiSelectInputAppearance = "default" | "success" | "danger"
type MultiSelectInputOverflow = "wrap" | "collapse"

type MultiSelectInputProps = {
  size?: MultiSelectInputSize
  appearance?: MultiSelectInputAppearance
  options: ComboboxOption[]
  values?: string[]
  defaultValues?: string[]
  onValuesChange?: (values: string[]) => void
  /** Shown in the field when nothing is selected. Default "Select item". */
  placeholder?: string
  /** Placeholder of the search field inside the menu. Default "Search". */
  searchPlaceholder?: string
  disabled?: boolean
  filter?: (option: ComboboxOption, query: string) => boolean
  emptyMessage?: React.ReactNode
  /** Leading search icon in the field (Figma `Show Search Icon`). Default `false`. */
  showSearchIcon?: boolean
  /** Select All (n) / Reset row in the menu header. Default `true`. */
  selectAll?: boolean
  /** "wrap" (default) grows vertically up to `maxRows`; "collapse" keeps one row with a +N pill. */
  overflow?: MultiSelectInputOverflow
  /** wrap only — the most rows of chips before the rest collapse into a "+N"
   *  pill on the last row. Default 5. `Infinity` = grow without limit.
   *  Ignored by "collapse" (always 1 row). */
  maxRows?: number
  className?: string
  id?: string
  name?: string
  /** Accessible name for the field. Not needed inside a labelled InputFrame (the frame wires it). */
  "aria-label"?: string
  /** Id(s) of element(s) that name the field. */
  "aria-labelledby"?: string
}

const defaultFilter = (option: ComboboxOption, query: string): boolean => {
  if (!query) return true
  const q = query.toLowerCase()
  return option.label.toLowerCase().includes(q) || option.value.toLowerCase().includes(q)
}

// Must match the chip gap in multi-select-input.scss (`--c3-style-spacing-2`).
const CHIP_GAP = 2

// Tab stops inside the menu (search, Select All / Reset, the listbox).
const TAB_STOPS = 'input:not([type="hidden"]):not([disabled]), button:not([disabled]), [tabindex]'

// The menu's size follows the popper, copied a frame late to break a
// ResizeObserver loop (see src/lib/sync-popper-size.ts).
const menuSizeRef = syncPopperSize([
  ["--radix-popover-trigger-width", "--multi-select-input-menu-min-width"],
  ["--radix-popover-content-available-width", "--multi-select-input-menu-max-width"],
  ["--radix-popover-content-available-height", "--multi-select-input-menu-max-height"],
])

/**
 * How many chips fit in at most `maxRows` rows of `available` px, laid out in
 * order like flex-wrap (CHIP_GAP between chips). When not all fit, the LAST
 * allowed row must also hold a "+N" pill, so chips are dropped until it fits.
 * A chip wider than the row is capped at the row width (it truncates).
 * Returns 0 when not even one chip fits beside the pill (then only "+N" shows).
 */
function fitCount(chipWidths: number[], plusWidth: number, available: number, maxRows = 1): number {
  const total = chipWidths.length
  let row = 1
  let x = 0
  for (let k = 0; k < total; k++) {
    const w = Math.min(chipWidths[k], available)
    const next = x === 0 ? w : x + CHIP_GAP + w
    if (next > available) {
      row += 1
      if (row > maxRows) return k
      x = w
    } else {
      x = next
    }
    // On the last allowed row, the remaining chips must fit as "+N" after this one.
    const remaining = total - (k + 1)
    if (row === maxRows && remaining > 0 && x + CHIP_GAP + plusWidth > available) return k
  }
  return total
}

function MultiSelectInput({
  size = "md",
  appearance = "default",
  options,
  values: valuesProp,
  defaultValues = [],
  onValuesChange,
  placeholder = "Select item",
  searchPlaceholder = "Search",
  disabled,
  filter = defaultFilter,
  emptyMessage = "No results",
  showSearchIcon = false,
  selectAll = true,
  overflow = "wrap",
  maxRows = 5,
  className,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: MultiSelectInputProps) {
  const [selectedValues, commit] = useControllableState(valuesProp, defaultValues, onValuesChange)

  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const searchRef = React.useRef<HTMLInputElement>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const reactId = React.useId()
  const listboxId = id ? `${id}-listbox` : `multi-select-input-listbox-${reactId}`
  const contentId = id ? `${id}-menu` : `multi-select-input-menu-${reactId}`
  const emptyId = `${listboxId}-empty`

  // The menu (role="dialog") and its listbox are named from the field's label
  // (axe aria-dialog-name / aria-input-field-name). The trigger's name can come
  // from props or be wired onto the DOM by a surrounding InputFrame /
  // <label for>, so it is read from the trigger each time the menu opens.
  const [popupName, setPopupName] = React.useState<{ label?: string; labelledBy?: string }>({})
  const popupLabel = popupName.labelledBy ? undefined : popupName.label

  const selectedOptions = React.useMemo(
    () =>
      selectedValues
        .map((v) => options.find((o) => o.value === v))
        .filter((o): o is ComboboxOption => o != null),
    [options, selectedValues],
  )

  const visibleOptions = options.filter((o) => filter(o, query))
  // Highlight: kept on a visible option when the query changes / menu opens,
  // else the first enabled one (no `preferred` — a pick-many list has no single
  // "current" option to land on).
  const {
    active: activeValue,
    setActive: setActiveValue,
    move: moveActive,
    first: activateFirst,
    last: activateLast,
    selectable: enabledVisible,
  } = useActiveOption({ options: visibleOptions, enabled: open, resetKey: `${open}\u0000${query}` })

  const toggle = (value: string) =>
    commit(selectedValues.includes(value) ? selectedValues.filter((v) => v !== value) : [...selectedValues, value])

  // Select All = the options matching the search (all when empty); keeps any
  // already-selected values outside the search. Reset = clear everything.
  const selectAllVisible = () => {
    const next = [...selectedValues]
    for (const o of enabledVisible) if (!next.includes(o.value)) next.push(o.value)
    commit(next)
  }
  const reset = () => commit([])

  const setMenuOpen = (next: boolean) => {
    if (disabled) return
    if (next && !open) {
      const el = triggerRef.current
      const labelledBy = el?.getAttribute("aria-labelledby") || undefined
      const label = el?.getAttribute("aria-label") || el?.labels?.[0]?.textContent?.trim() || undefined
      setPopupName(labelledBy ? { labelledBy } : { label })
    }
    setOpen(next)
    if (!next) setQuery("")
  }

  const closeToTrigger = () => {
    setMenuOpen(false)
    triggerRef.current?.focus()
  }

  // A highlight moved by the keyboard is scrolled into view (the options body
  // scrolls; DOM focus stays in the search field or on the listbox). Pointer
  // hover also moves the highlight but must not scroll, hence the flag.
  const scrollActiveRef = React.useRef(false)
  React.useEffect(() => {
    if (!open || !activeValue || !scrollActiveRef.current) return
    scrollActiveRef.current = false
    const el = scrollRef.current?.ownerDocument.getElementById(`${listboxId}-option-${activeValue}`)
    el?.scrollIntoView({ block: "nearest" })
  }, [open, activeValue, listboxId])

  // Keyboard in the menu's search field drives the list.
  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      scrollActiveRef.current = true
      moveActive(1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      scrollActiveRef.current = true
      moveActive(-1)
    } else if (e.key === "Home" && enabledVisible.length) {
      e.preventDefault()
      scrollActiveRef.current = true
      activateFirst()
    } else if (e.key === "End" && enabledVisible.length) {
      e.preventDefault()
      scrollActiveRef.current = true
      activateLast()
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (activeValue) toggle(activeValue)
    } else if (e.key === "Escape") {
      e.preventDefault()
      closeToTrigger()
    }
  }

  // The menu is a dialog (search + Select All / Reset + listbox): Tab and
  // Shift+Tab move between its stops; leaving it past either end closes it and
  // returns focus to the field (focus would otherwise land in the page after
  // the portal, or on <body> once the menu unmounts).
  const onContentKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return
    const stops = [...e.currentTarget.querySelectorAll<HTMLElement>(TAB_STOPS)].filter(
      (el) => !el.closest("[inert]") && el.tabIndex >= 0,
    )
    const current = e.target as HTMLElement
    const atEdge = e.shiftKey ? current === stops[0] : current === stops[stops.length - 1]
    if (stops.length === 0 || atEdge) {
      e.preventDefault()
      closeToTrigger()
    }
  }

  // Trigger keys: open on ArrowDown / Enter / Space; Backspace removes the last chip.
  const onTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      setMenuOpen(true)
    } else if (e.key === "Backspace" && selectedValues.length > 0) {
      e.preventDefault()
      commit(selectedValues.slice(0, -1))
    }
  }

  // ---- Row limit: measure hidden chips, show as many as fit in `rowLimit`
  // rows + a "+N" pill for the rest. "collapse" = 1 row; "wrap" = maxRows
  // (default 5; Infinity = unlimited, no measuring).
  const valuesRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)
  const [fit, setFit] = React.useState(selectedOptions.length)
  const collapse = overflow === "collapse"
  const rowLimit = collapse ? 1 : Math.max(1, maxRows)
  const limited = Number.isFinite(rowLimit)

  React.useLayoutEffect(() => {
    if (!limited) return
    const container = valuesRef.current
    const measure = measureRef.current
    if (!container || !measure) return
    const compute = () => {
      const chips = [...measure.querySelectorAll<HTMLElement>("[data-measure-chip]")].map((el) => el.offsetWidth)
      const plus = measure.querySelector<HTMLElement>("[data-measure-plus]")?.offsetWidth ?? 0
      setFit(fitCount(chips, plus, container.clientWidth, rowLimit))
    }
    compute()
    // Recompute on the next frame, not inside the observer callback (setting
    // state there re-triggers it in the same frame → ResizeObserver loop error).
    let raf = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(compute)
    })
    ro.observe(container)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [limited, rowLimit, selectedOptions])

  const shown = limited ? selectedOptions.slice(0, fit) : selectedOptions
  const hiddenCount = selectedOptions.length - shown.length
  const filled = selectedOptions.length > 0
  const activeItemId = activeValue && visibleOptions.length > 0 ? `${listboxId}-option-${activeValue}` : undefined

  // Measuring copies render in an `inert`, invisible layer as REAL chips (with
  // their X) so measured widths match the rendered chips exactly. They use the
  // `multi-select-input__measure-chip` class (not `__chip`) so nothing that counts or
  // queries the field's chips ever sees them.
  const noop = () => {}
  const chip = (option: ComboboxOption, measuring = false) => (
    <Badge
      key={option.value}
      variant="outline"
      appearance="primary"
      size="md"
      shape="square"
      className={measuring ? "multi-select-input__measure-chip" : "multi-select-input__chip"}
      data-measure-chip={measuring || undefined}
      onDelete={measuring ? noop : disabled ? undefined : () => toggle(option.value)}
    >
      {option.label}
    </Badge>
  )

  // "+N" — a soft secondary badge, NO X. Clicking it (part of the field) opens the
  // menu. Not outline: outline is reserved for dismissible items, and +N can't be
  // removed (design, 2026-10-14). Same size/shape as the chips so widths measure alike.
  const plusPill = (n: number, measuring = false) => (
    <Badge
      variant="soft"
      appearance="neutral"
      size="md"
      shape="square"
      className={measuring ? "multi-select-input__measure-chip" : "multi-select-input__chip multi-select-input__more"}
      data-measure-plus={measuring || undefined}
      aria-label={measuring ? undefined : `${n} more selected`}
    >
      +{n}
    </Badge>
  )

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setMenuOpen}>
      <PopoverPrimitive.Anchor asChild>
        <div
          data-slot="multi-select-input"
          data-filled={filled || undefined}
          data-overflow={overflow}
          className={cn(
            "multi-select-input",
            `multi-select-input--size-${size}`,
            appearance !== "default" && `multi-select-input--appearance-${appearance}`,
            className,
          )}
          onMouseDown={(e) => {
            // Clicking the field (empty area, a chip label, or the +N pill)
            // toggles the menu; a chip's X button is left alone.
            const btn = (e.target as HTMLElement).closest("button")
            if (btn && btn !== triggerRef.current) return
            if (disabled) return
            e.preventDefault()
            setMenuOpen(!open)
            triggerRef.current?.focus()
          }}
        >
          {showSearchIcon ? (
            <span className="multi-select-input__icon" aria-hidden="true">
              <Search />
            </span>
          ) : null}

          <div ref={valuesRef} className="multi-select-input__values">
            {shown.map((o) => chip(o))}
            {limited && hiddenCount > 0 ? plusPill(hiddenCount) : null}
            {!filled ? (
              <span className="multi-select-input__placeholder font-sans text-c3-regular-body-p2">{placeholder}</span>
            ) : null}
          </div>

          {/* The field's focusable control (combobox role): opens the menu. */}
          <button
            ref={triggerRef}
            type="button"
            id={id}
            className="multi-select-input__chevron multi-select-input__icons"
            disabled={disabled}
            role="combobox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? contentId : undefined}
            onKeyDown={onTriggerKeyDown}
            data-open={open || undefined}
          >
            <ChevronDown aria-hidden />
          </button>
          {name ? selectedValues.map((v) => <input key={v} type="hidden" name={name} value={v} />) : null}

          {limited ? (
            <div ref={measureRef} className="multi-select-input__measure" aria-hidden inert>
              {selectedOptions.map((o) => chip(o, true))}
              {plusPill(selectedOptions.length, true)}
            </div>
          ) : null}
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="multi-select-input-content"
          className={cn(
            "multi-select-input-content",
            "z-50 flex flex-col overflow-hidden",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
            "motion-reduce:animate-none!",
          )}
          align="start"
          sideOffset={4}
          collisionPadding={8}
          // Global input-menu rule: at least as wide as the input; may grow (up
          // to the space available) for longer labels.
          // Sizes go through `menuSizeRef` (ResizeObserver loop, see above);
          // the fallbacks are Radix's own variables, used until the first copy.
          ref={menuSizeRef}
          id={contentId}
          aria-label={popupLabel}
          aria-labelledby={popupName.labelledBy}
          style={{
            minWidth: "var(--multi-select-input-menu-min-width, var(--radix-popover-trigger-width))",
            maxWidth: "var(--multi-select-input-menu-max-width, var(--radix-popover-content-available-width))",
            maxHeight: "var(--multi-select-input-menu-max-height, var(--radix-popover-content-available-height))",
          }}
          onKeyDown={onContentKeyDown}
          // Escape from any stop (Radix closes the menu) returns focus to the field.
          onEscapeKeyDown={() => triggerRef.current?.focus()}
          onOpenAutoFocus={(e) => {
            // Focus the menu's search field instead of the first focusable.
            e.preventDefault()
            searchRef.current?.focus()
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            // The field sits in PopoverAnchor (outside Content); a click on it
            // is handled by the field itself, not as an outside dismiss.
            if ((e.target as HTMLElement | null)?.closest('[data-slot="multi-select-input"]')) e.preventDefault()
          }}
        >
          <DropdownMenuHeader
            search
            searchValue={query}
            searchPlaceholder={searchPlaceholder}
            onSearchChange={setQuery}
            searchProps={{
              ref: searchRef,
              onKeyDown: onSearchKeyDown,
              "aria-label": searchPlaceholder,
              "aria-controls": visibleOptions.length === 0 ? emptyId : listboxId,
              "aria-activedescendant": activeItemId,
            }}
            selectAll={selectAll}
            selectAllCount={enabledVisible.length}
            onSelectAll={selectAllVisible}
            onReset={reset}
          />
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
            {visibleOptions.length === 0 ? (
              <div id={emptyId} className="multi-select-input__empty" role="status">
                {emptyMessage}
              </div>
            ) : (
              <Listbox
                id={listboxId}
                mode="multiple"
                values={selectedValues}
                onValuesChange={commit}
                aria-label={popupLabel}
          aria-labelledby={popupName.labelledBy}
                activeValue={activeValue}
                onActiveValueChange={setActiveValue}
                // A tab stop with its own APG listbox keys (Arrows, Home/End,
                // Space/Enter, typeahead), so the scrolling options body has
                // keyboard access (axe scrollable-region-focusable). The search
                // field drives the same highlight via aria-activedescendant.
                autoFocusable
                onKeyDown={() => {
                  scrollActiveRef.current = true
                }}
              >
                {visibleOptions.map((option) => (
                  <ListboxItem
                    key={option.value}
                    value={option.value}
                    label={option.label}
                    subLabel={option.subLabel}
                    disabled={option.disabled}
                  />
                ))}
              </Listbox>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export { MultiSelectInput }
export type { MultiSelectInputProps, MultiSelectInputSize, MultiSelectInputAppearance, MultiSelectInputOverflow }
