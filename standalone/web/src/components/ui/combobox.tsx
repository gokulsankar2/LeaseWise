"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { ChevronDown, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { useActiveOption } from "@/lib/use-active-option"
import { syncPopperSize } from "@/lib/sync-popper-size"
import { TextInput } from "./text-input"
import { Listbox, ListboxItem } from "./listbox"
import "./combobox.scss"

// The menu's size follows the popper, copied a frame late to break a
// ResizeObserver loop (see src/lib/sync-popper-size.ts).
const menuSizeRef = syncPopperSize([
  ["--radix-popover-trigger-width", "--combobox-menu-min-width"],
  ["--radix-popover-content-available-width", "--combobox-menu-max-width"],
  ["--radix-popover-content-available-height", "--combobox-menu-max-height"],
])

/**
 * c3 Combobox — Figma node 3884-6936.
 *
 * Single-select typeahead. Looks like an Input; user types to filter the
 * option list. Two trailing icons: X (clear, only when a value is selected)
 * and chevron-down (toggles the menu). Composes <TextInput> for the trigger,
 * Radix Popover for the floating surface, and <Listbox> for the option list.
 *
 * Canonical select-style primitive in the system. (Dropdown was removed
 * 2026-06-02; Combobox replaces it.) MultiSelectInput is a future component that
 * wraps Combobox + Listbox in mode="multiple".
 *
 * Renamed from InputSelect on 2026-06-01.
 */

type ComboboxOption = {
  value: string
  label: string
  subLabel?: string
  disabled?: boolean
}

type ComboboxSize = "sm" | "md" | "lg"
type ComboboxAppearance = "default" | "success" | "danger"

type ComboboxProps = {
  /** Field size. Omitted → the surrounding `TextInputSizeProvider` (e.g. sm in a
   *  SideNavPanel `search` slot), else `md`. */
  size?: ComboboxSize
  appearance?: ComboboxAppearance
  leftIcon?: React.ReactNode
  options: ComboboxOption[]
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
  placeholder?: string
  disabled?: boolean
  filter?: (option: ComboboxOption, query: string) => boolean
  emptyMessage?: React.ReactNode
  className?: string
  id?: string
  name?: string
  /** Accessible name for the input. Not needed inside a labelled `InputFrame`;
   *  required for a standalone Combobox (e.g. a DataGrid quick filter). */
  "aria-label"?: string
  "aria-labelledby"?: string
  /** Show the X (clear) icon once a value is selected (Figma `Lucide Icons/x`
   *  slot). Default `true`. Pass `false` for a required choice that must always
   *  have a value (e.g. a filter's Condition operator — Figma hides the X there). */
  clearable?: boolean
  /** Figma `Show Right Trailing Visuals` + `Trailing Visuals` slot (default
   *  hidden; Figma's default content is a sm `Soft Badge`). Renders after the
   *  value text, before the X / chevron, 8px gaps (Content gap `spacing-8`). */
  trailingVisuals?: React.ReactNode
}

const defaultFilter = (option: ComboboxOption, query: string): boolean => {
  if (!query) return true
  const q = query.toLowerCase()
  return (
    option.label.toLowerCase().includes(q) ||
    option.value.toLowerCase().includes(q)
  )
}

function Combobox({
  size,
  appearance = "default",
  leftIcon,
  options,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  placeholder = "Select item",
  disabled,
  filter = defaultFilter,
  emptyMessage = "No results",
  className,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  clearable = true,
  trailingVisuals,
}: ComboboxProps) {
  const [selectedValue, commit] = useControllableState<string | null>(
    valueProp,
    defaultValue,
    onValueChange,
  )

  const [open, setOpenState] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const anchorRef = React.useRef<HTMLDivElement>(null)
  const reactId = React.useId()
  const listboxId = id ? `${id}-listbox` : `combobox-listbox-${reactId}`

  // The popup listbox needs its own accessible name (APG combobox: the listbox
  // is labelled by the field's label). The input's name can come from props or
  // be wired onto the DOM by a surrounding InputFrame / <label for>, so it is
  // read from the input each time the popup opens.
  const [popupName, setPopupName] = React.useState<{ label?: string; labelledBy?: string }>({})
  const setOpen = (next: boolean) => {
    if (next && !open) {
      const el = inputRef.current
      const labelledBy = el?.getAttribute("aria-labelledby") || undefined
      const label =
        el?.getAttribute("aria-label") ||
        (el?.labels?.[0]?.textContent?.trim() ?? "") ||
        undefined
      setPopupName(labelledBy ? { labelledBy } : { label })
    }
    setOpenState(next)
  }

  const selectedOption = options.find((o) => o.value === selectedValue) ?? null

  const visibleOptions = open ? options.filter((o) => filter(o, query)) : options

  // Highlight (aria-activedescendant): re-seated on open / query change — kept
  // if still visible, else the selection, else the first enabled option.
  const {
    active: activeValue,
    setActive: setActiveValue,
    move: moveActive,
    first: activateFirst,
    last: activateLast,
  } = useActiveOption({
    options: visibleOptions,
    enabled: open,
    resetKey: `${open}\u0000${query}`,
    preferred: selectedOption?.value ?? null,
  })

  const selectOption = (option: ComboboxOption) => {
    if (option.disabled) return
    commit(option.value)
    setOpen(false)
    setQuery("")
  }

  const clear = (e: React.MouseEvent) => {
    e.stopPropagation()
    commit(null)
    setQuery("")
    inputRef.current?.focus()
  }

  const openMenu = () => {
    if (disabled) return
    setOpen(true)
    setQuery("")
  }

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (disabled) return
    if (open) {
      setOpen(false)
    } else {
      openMenu()
      inputRef.current?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault()
        openMenu()
      } else if (
        // The X is mouse-only (tabIndex -1), so the keyboard clears with Escape on a closed
        // menu or Delete/Backspace (the input shows the label, not an editable query).
        clearable &&
        selectedOption != null &&
        (e.key === "Escape" || e.key === "Delete" || e.key === "Backspace")
      ) {
        e.preventDefault()
        commit(null)
        setQuery("")
      }
      return
    }
    if ((e.key === "Delete" || e.key === "Backspace") && query === "" && clearable && selectedOption != null) {
      e.preventDefault()
      commit(null)
      return
    }
    if (e.key === "ArrowDown") {
      e.preventDefault()
      moveActive(1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      moveActive(-1)
    } else if (e.key === "Home") {
      e.preventDefault()
      activateFirst()
    } else if (e.key === "End") {
      e.preventDefault()
      activateLast()
    } else if (e.key === "Enter") {
      e.preventDefault()
      const option = visibleOptions.find((o) => o.value === activeValue)
      if (option) selectOption(option)
    } else if (e.key === "Escape") {
      e.preventDefault()
      setOpen(false)
      setQuery("")
    } else if (e.key === "Tab") {
      setOpen(false)
      setQuery("")
    }
  }

  const displayValue = open ? query : selectedOption?.label ?? ""
  const activeItemId = activeValue ? `${listboxId}-option-${activeValue}` : undefined
  // While open, aria-controls must name the popup that is actually rendered:
  // the listbox, or the no-results status that replaces it (axe
  // aria-required-attr + aria-valid-attr-value).
  const listboxRendered = open && visibleOptions.length > 0
  const emptyId = `${listboxId}-empty`
  const controlsId = open ? (listboxRendered ? listboxId : emptyId) : undefined
  // Figma `Filled=Yes` binds the X and chevron to basic/fg/primary (43482:644);
  // `Filled=No` binds the chevron to basic/fg/secondary (43482:640).
  const filled = selectedOption != null

  const trailingIcons = (
    <span className="combobox__icons" data-filled={filled || undefined}>
      {trailingVisuals != null && (
        <span data-slot="combobox-trailing-visuals" className="combobox__trailing">
          {trailingVisuals}
        </span>
      )}
      {/* Figma draws the X in every Filled=Yes state, Disabled included (43482:652). */}
      {clearable && selectedOption != null && (
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          className="combobox__clear"
          onMouseDown={(e) => e.preventDefault()}
          onClick={clear}
          aria-label="Clear selection"
        >
          <X />
        </button>
      )}
      <button
        type="button"
        tabIndex={-1}
        className="combobox__chevron"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggleMenu}
        aria-label={open ? "Close options" : "Open options"}
        data-open={open || undefined}
      >
        <ChevronDown />
      </button>
    </span>
  )

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Anchor asChild>
        <div ref={anchorRef} data-slot="combobox" className="combobox">
          <TextInput
            ref={inputRef}
            id={id}
            name={name}
            size={size}
            appearance={appearance}
            disabled={disabled}
            leftIcon={leftIcon}
            rightIcon={trailingIcons}
            placeholder={placeholder}
            // className flows to the .input element (where focus/hover styles
            // and storybook-addon-pseudo-states hooks live), not the outer
            // positioning anchor.
            className={className}
            value={displayValue}
            onChange={(e) => {
              if (!open) setOpen(true)
              setQuery(e.target.value)
            }}
            onFocus={() => {
              if (!disabled && !open) setOpen(true)
            }}
            onMouseDown={() => {
              if (!disabled && !open) setOpen(true)
            }}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            role="combobox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-expanded={open}
            aria-autocomplete="list"
            aria-controls={controlsId}
            aria-activedescendant={listboxRendered ? activeItemId : undefined}
          />
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="combobox-content"
          // Radix gives Popover.Content role="dialog". This surface is only the
          // positioning box around the combobox's listbox popup (APG combobox:
          // the popup IS the listbox), so it carries no role and no name.
          role={undefined}
          className={cn(
            "combobox-content",
            "z-50 overflow-hidden",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
            "motion-reduce:animate-none!",
          )}
          align="start"
          sideOffset={4}
          collisionPadding={8}
          // Global input-menu rule: at least as wide as the input; may grow (up
          // to the space available) for longer labels. Sizes go through
          // `menuSizeRef` (ResizeObserver loop, see above); the fallbacks are
          // Radix's own variables, used until the first copy.
          ref={menuSizeRef}
          style={{
            minWidth: "var(--combobox-menu-min-width, var(--radix-popover-trigger-width))",
            maxWidth: "var(--combobox-menu-max-width, var(--radix-popover-content-available-width))",
            maxHeight: "var(--combobox-menu-max-height, var(--radix-popover-content-available-height))",
          }}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => {
            // The trigger <input> lives in PopoverAnchor, not PopoverContent,
            // so Radix's outside-click detection would treat a click on it as
            // dismissable. Ignore pointer-downs that originate inside THIS
            // combobox's own wrapper — but let clicks on a *different* combobox
            // (or anywhere else) dismiss this one, so only one is ever open.
            const target = e.target as Node | null
            if (target && anchorRef.current?.contains(target)) {
              e.preventDefault()
            }
          }}
          onInteractOutside={(e) => {
            const target = e.target as Node | null
            if (target && anchorRef.current?.contains(target)) {
              e.preventDefault()
            }
          }}
        >
          {visibleOptions.length === 0 ? (
            <div id={emptyId} className="combobox__empty" role="status">
              {emptyMessage}
            </div>
          ) : (
            <Listbox
              id={listboxId}
              aria-label={popupName.labelledBy ? undefined : popupName.label}
              aria-labelledby={popupName.labelledBy}
              mode="single"
              value={selectedValue ?? null}
              onValueChange={(v) => {
                if (v == null) return
                const option = visibleOptions.find((o) => o.value === v)
                if (option) selectOption(option)
              }}
              activeValue={activeValue}
              onActiveValueChange={setActiveValue}
              autoFocusable={false}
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
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export { Combobox }
export type {
  ComboboxProps,
  ComboboxOption,
  ComboboxSize,
  ComboboxAppearance,
}
