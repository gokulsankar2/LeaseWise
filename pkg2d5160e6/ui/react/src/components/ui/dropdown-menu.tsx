"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "./popover"
import { Listbox, ListboxItem, ListboxHeader, ListboxSeparator } from "./listbox"
import { SearchInput } from "./search-input"
import { Button } from "./button"
import { ActionGroup } from "./action-group"
import { Separator } from "./separator"

/**
 * c3 DropdownMenu — an external trigger + a popout that looks like a Listbox
 * but carries menu semantics: role="menu" / role="menuitem", and items perform
 * an action rather than persisting a value.
 *
 * This is NOT the replacement for the removed Dropdown (Combobox is the
 * canonical select surface). DropdownMenu is the actions-menu surface: row
 * overflow menus, toolbar "More ▾" menus, context actions.
 *
 * Composes the project Popover (positioning + chrome + dismissal + focus
 * return) with <Listbox role="menu"> (item rendering + keyboard nav). The
 * trigger is any element supplied via <DropdownMenuTrigger> (rendered asChild),
 * typically a <Button>.
 *
 *   <DropdownMenu>
 *     <DropdownMenuTrigger>
 *       <Button variant="outline" trailingIcon={<ChevronDown />}>Actions</Button>
 *     </DropdownMenuTrigger>
 *     <DropdownMenuItem label="Edit" leftIcon={<Pencil />} onSelect={...} />
 *     <DropdownMenuSeparator />
 *     <DropdownMenuItem label="Delete" destructive onSelect={...} />
 *   </DropdownMenu>
 */

type DropdownMenuRegistryEntry = {
  onSelect?: () => void
  closeOnSelect: boolean
  /** This item owns a child menu that is currently open. */
  submenuOpen?: boolean
  onSubmenuOpenChange?: (open: boolean) => void
}

type DropdownMenuContextValue = {
  closeMenu: () => void
  register: (value: string, entry: DropdownMenuRegistryEntry) => void
  unregister: (value: string) => void
  /** Run a registered item's action (shared by the main list and footer items). */
  dispatchSelect: (value: string | null) => void
  autoFocus: boolean
}

const DropdownMenuContext = React.createContext<DropdownMenuContextValue | null>(null)

function useDropdownMenuContext(component: string): DropdownMenuContextValue {
  const ctx = React.useContext(DropdownMenuContext)
  if (!ctx) throw new Error(`<${component}> must be used inside <DropdownMenu>`)
  return ctx
}

type DropdownMenuProps = {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  align?: "start" | "center" | "end"
  side?: "top" | "right" | "bottom" | "left"
  sideOffset?: number
  /**
   * Input-triggered menu: at LEAST the trigger's width (`--radix-popover-trigger-width`),
   * growing to fit longer items up to the space available, instead of sizing
   * to content (`w-max`). GUIDELINE (global input-menu rule): set this whenever
   * the menu is triggered by an INPUT-like control (a full-width field, an
   * <SearchInput>, a select-style button such as Pagination's items-per-page) —
   * the menu must never be narrower than that control, matching Combobox /
   * MultiSelectInput. Leave it off for action menus hung off a compact button/icon
   * (row overflow, "More ▾"), which size to their items.
   */
  matchTriggerWidth?: boolean
  /**
   * Position the menu against this element instead of a <DropdownMenuTrigger>
   * (no trigger needed). Use when the menu opens from something other than a
   * button press — a typed "/" in a textarea, or a submenu hung off its parent
   * menu's surface. The consumer owns `open`.
   */
  anchorRef?: React.RefObject<Element | null>
  /** Ref to the rendered menu surface (e.g. to anchor a submenu to it). */
  contentRef?: React.Ref<HTMLDivElement>
  /**
   * Figma Menu Item `Checkbox=yes` rows: each DropdownMenuItem renders a leading
   * checkbox (checked = its `selected`) with menuitemcheckbox semantics. Use for
   * pick-many menus; pair with `closeOnSelect={false}` on the items.
   */
  multiple?: boolean
  /**
   * Default true: opening moves focus into the menu (keyboard nav by the menu).
   * false: focus STAYS where it is (e.g. a textarea driving a "/" menu) — the
   * consumer drives the highlighted row via `activeValue` and handles
   * ArrowUp/ArrowDown/Enter itself.
   */
  autoFocus?: boolean
  /** Controlled highlighted row (pair with `autoFocus={false}`). */
  activeValue?: string | null
  onActiveValueChange?: (value: string | null) => void
  /** Return true to keep the menu open for an outside press on `target`. */
  ignoreOutside?: (target: EventTarget | null) => boolean
  /**
   * Render the portaled surface into this element instead of `document.body`
   * (forwarded to PopoverContent). Use to keep the menu inside a locally-themed
   * subtree — see PopoverContent's `portalContainer`.
   */
  portalContainer?: HTMLElement | null
  /** Radix close-autofocus hook — call `e.preventDefault()` to keep focus where the consumer moved it. */
  onCloseAutoFocus?: (e: Event) => void
  /**
   * Accessible name of the menu's popover dialog. Defaults to the
   * DropdownMenuTrigger's name; REQUIRED for an `anchorRef` menu with no
   * trigger (a submenu, a slash menu) — name it after its owning row or
   * section (usage rule `popover-dialog-named`).
   */
  "aria-label"?: string
  className?: string
  children: React.ReactNode
}

function DropdownMenu({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  align = "start",
  side = "bottom",
  sideOffset = 4,
  matchTriggerWidth = false,
  anchorRef,
  contentRef,
  multiple = false,
  autoFocus = true,
  activeValue,
  onActiveValueChange,
  ignoreOutside,
  portalContainer,
  onCloseAutoFocus,
  "aria-label": ariaLabel,
  className,
  children,
}: DropdownMenuProps) {
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)

  // Each DropdownMenuItem registers its handler keyed by value; the Listbox's
  // onValueChange dispatches the matching action and closes the menu.
  const registryRef = React.useRef<Map<string, DropdownMenuRegistryEntry>>(new Map())

  const register = (value: string, entry: DropdownMenuRegistryEntry) => {
    registryRef.current.set(value, entry)
  }
  const unregister = (value: string) => {
    registryRef.current.delete(value)
  }
  const closeMenu = () => setOpen(false)

  // Separate the trigger, header, and footer from the scrolling item list.
  const childArray = React.Children.toArray(children)
  const trigger = childArray.find(
    (c): c is React.ReactElement => React.isValidElement(c) && c.type === DropdownMenuTrigger,
  )
  const header = childArray.find(
    (c): c is React.ReactElement => React.isValidElement(c) && c.type === DropdownMenuHeader,
  )
  const footer = childArray.find(
    (c): c is React.ReactElement => React.isValidElement(c) && c.type === DropdownMenuFooter,
  )
  // Everything else is a menu row (item / label / separator).
  const items = childArray.filter((c) => c !== trigger && c !== header && c !== footer)

  const dispatchSelect = (value: string | null) => {
    if (value == null) return
    const entry = registryRef.current.get(value)
    entry?.onSelect?.()
    if (entry?.closeOnSelect !== false) closeMenu()
  }

  // Child-menu rule (applies to EVERY submenu): highlighting any OTHER row of
  // this menu — pointer hover or arrow keys — closes an open child menu owned
  // by a sibling item. Hovering the owner row itself keeps it open.
  const handleActiveValueChange = (value: string | null) => {
    if (value != null) {
      registryRef.current.forEach((entry, key) => {
        if (key !== value && entry.submenuOpen) entry.onSubmenuOpenChange?.(false)
      })
    }
    onActiveValueChange?.(value)
  }

  const ctxValue: DropdownMenuContextValue = {
    closeMenu,
    register,
    unregister,
    dispatchSelect,
    autoFocus,
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {trigger}
      {anchorRef ? <PopoverAnchor virtualRef={anchorRef as React.RefObject<Element>} /> : null}
      <PopoverContent
        ref={contentRef}
        data-slot="dropdown-menu-content"
        aria-label={ariaLabel}
        portalContainer={portalContainer}
        onOpenAutoFocus={autoFocus ? undefined : (e) => e.preventDefault()}
        onCloseAutoFocus={autoFocus ? onCloseAutoFocus : (e) => e.preventDefault()}
        onInteractOutside={
          ignoreOutside
            ? (e) => {
                if (ignoreOutside(e.target)) e.preventDefault()
              }
            : undefined
        }
        className={cn(
          "flex max-h-[var(--radix-popover-content-available-height)] flex-col overflow-hidden",
          // Input-triggered menus are at least the trigger's width and grow for
          // longer items (see `matchTriggerWidth`); action menus size to content.
          matchTriggerWidth
            ? "w-max min-w-[var(--radix-popover-trigger-width)] max-w-[var(--radix-popover-content-available-width)]"
            : "w-max",
          className,
        )}
        align={align}
        side={side}
        sideOffset={sideOffset}
      >
        <DropdownMenuContext.Provider value={ctxValue}>
          {/* Header + footer are pinned siblings of the scrolling List (Figma
              container anatomy 44019-19886); only the item list scrolls. */}
          {header}
          <Listbox
            role="menu"
            mode={multiple ? "multiple" : "single"}
            autoFocusable={autoFocus}
            activeValue={activeValue}
            onActiveValueChange={handleActiveValueChange}
            onValueChange={dispatchSelect}
            // Figma 52416:67061: with a Menu Header, the surface's 4px top inset
            // sits ABOVE the header (header y=4) and the List starts flush under
            // it (List y=32 = 4 + 28). The header owns the top inset, so the
            // List drops its own top padding (bottom 4px unchanged).
            data-has-header={header ? "" : undefined}
            data-has-footer={footer ? "" : undefined}
            className="min-h-0 flex-1"
          >
            {items}
          </Listbox>
          {footer}
        </DropdownMenuContext.Provider>
      </PopoverContent>
    </Popover>
  )
}

type DropdownMenuTriggerProps = React.ComponentProps<typeof PopoverTrigger>

/** Renders the consumer's element (typically a <Button>) as the popover trigger. */
function DropdownMenuTrigger({ ...props }: DropdownMenuTriggerProps) {
  return <PopoverTrigger data-slot="dropdown-menu-trigger" asChild {...props} />
}

type DropdownMenuItemProps = {
  value?: string
  label: React.ReactNode
  subLabel?: React.ReactNode
  leftIcon?: React.ReactNode
  trailingIcon?: React.ReactNode
  /** Inline badge after the label (Figma Menu Item showBadge — pass a <Badge>). */
  badge?: React.ReactNode
  /** Right-aligned keyboard shortcut hint (Figma Menu Item showShortcut). */
  shortcut?: React.ReactNode
  disabled?: boolean
  destructive?: boolean
  /**
   * Marks this row as the menu's current choice (Figma Menu Item State=Selected,
   * 45033:14136): bg-selected fill + trailing fg-accent check. Use for
   * choose-one menus (mode switch, page size, nav flyout). Pass `selected={m === mode}`
   * on EVERY row of the group — any boolean makes the row a menuitemradio with
   * aria-checked. Do NOT hand-roll a `trailingIcon={<Check/>}` instead.
   */
  selected?: boolean
  onSelect?: () => void
  closeOnSelect?: boolean
  /**
   * Set on an item that opens a CHILD menu (e.g. "Connect an App" → submenu):
   * whether that child is open. While true, highlighting any other row of
   * this menu (hover or arrow keys) calls `onSubmenuOpenChange(false)`.
   * Pair with `closeOnSelect={false}` and a trailing `<ChevronRight />`.
   */
  submenuOpen?: boolean
  onSubmenuOpenChange?: (open: boolean) => void
  className?: string
}

function DropdownMenuItem({
  value,
  label,
  subLabel,
  leftIcon,
  trailingIcon,
  badge,
  shortcut,
  disabled,
  destructive,
  selected,
  onSelect,
  closeOnSelect = true,
  submenuOpen,
  onSubmenuOpenChange,
  className,
}: DropdownMenuItemProps) {
  const ctx = useDropdownMenuContext("DropdownMenuItem")
  const reactId = React.useId()
  const itemValue = value ?? reactId

  React.useEffect(() => {
    ctx.register(itemValue, { onSelect, closeOnSelect, submenuOpen, onSubmenuOpenChange })
    return () => ctx.unregister(itemValue)
  }, [ctx, itemValue, onSelect, closeOnSelect, submenuOpen, onSubmenuOpenChange])

  return (
    <ListboxItem
      value={itemValue}
      label={label}
      subLabel={subLabel}
      leftIcon={leftIcon}
      trailingIcon={trailingIcon}
      badge={badge}
      shortcut={shortcut}
      disabled={disabled}
      selected={selected}
      data-destructive={destructive || undefined}
      className={className}
    />
  )
}

type DropdownMenuLabelProps = {
  children: React.ReactNode
  /** Figma Menu Section Title Style=Nested: 16px leading indent spacer. */
  nested?: boolean
  className?: string
}

/** Non-interactive section header inside the menu (Figma Menu Section Title). */
function DropdownMenuLabel({ children, nested, className }: DropdownMenuLabelProps) {
  return (
    <ListboxHeader data-slot="dropdown-menu-label" nested={nested} className={className}>
      {children}
    </ListboxHeader>
  )
}

type DropdownMenuSeparatorProps = {
  className?: string
}

function DropdownMenuSeparator({ className }: DropdownMenuSeparatorProps) {
  return <ListboxSeparator data-slot="dropdown-menu-separator" className={className} />
}

type DropdownMenuHeaderProps = {
  /** Show the search field (Figma Menu Header Style=Search). */
  search?: boolean
  /** Search field props. */
  searchValue?: string
  searchPlaceholder?: string
  onSearchChange?: (value: string) => void
  /** Extra props for the search field (ref, onKeyDown, aria-*). Lets a host
   *  (e.g. MultiSelectInput) auto-focus it and route arrow keys to its list. */
  searchProps?: Omit<React.ComponentProps<typeof SearchInput>, "value" | "onChange" | "placeholder" | "size">
  /** Show the Select All / Reset row (Figma Menu Header Style=Select All). */
  selectAll?: boolean
  /** Count shown as "Select All (n)". Omit for a bare "Select All". */
  selectAllCount?: number
  onSelectAll?: () => void
  onReset?: () => void
  /** Bottom divider separating the header from the list (Figma separator slot). Default true. */
  separator?: boolean
  className?: string
}

/**
 * Menu Header (Figma 47208-9674) — pinned above the scrolling list. Style axis is
 * expressed as two booleans: `search` (a search field) and `selectAll` (a
 * Select All(n) / Reset ghost-button row). Both = Figma "Search & Select All"
 * (stacked). Dogfoods SearchInput (size sm) + Button (ghost neutral sm).
 */
function DropdownMenuHeader({
  search = false,
  searchValue,
  searchPlaceholder = "Search",
  onSearchChange,
  searchProps,
  selectAll = false,
  selectAllCount,
  onSelectAll,
  onReset,
  separator = true,
  className,
}: DropdownMenuHeaderProps) {
  const selectAllLabel =
    selectAllCount != null ? `Select All (${selectAllCount})` : "Select All"
  return (
    <div
      data-slot="dropdown-menu-header"
      // Figma 52416:67061: Menu Header at y=4 — the surface's 4px top inset sits
      // above it, so the search field's 2px focus ring isn't clipped by the
      // surface's overflow-hidden. Menu Header is a vertical stack with
      // itemSpacing 2 (I52416:67061;47365:4080): Menu Bar 28 → 2px → Separator
      // 5 (2/1/2) = 35px.
      className={cn(
        "dropdown-menu-header flex shrink-0 flex-col gap-[var(--c3-style-spacing-2)] pt-[var(--c3-style-spacing-4)]",
        className,
      )}
    >
      {/* Menu Bar: px-4, search field stacked above the Select All row (gap-4). */}
      <div className="flex flex-col gap-[var(--c3-style-spacing-4)] px-[var(--c3-style-spacing-4)]">
        {search && (
          <SearchInput
            aria-label={searchPlaceholder}
            {...searchProps}
            size="sm"
            value={searchValue}
            placeholder={searchPlaceholder}
            onChange={(e) => onSearchChange?.(e.target.value)}
          />
        )}
        {selectAll && (
          <div className="flex items-center justify-between">
            <Button variant="ghost" appearance="neutral" size="sm" onClick={onSelectAll}>
              {selectAllLabel}
            </Button>
            <Button variant="ghost" appearance="neutral" size="sm" onClick={onReset}>
              Reset
            </Button>
          </div>
        )}
      </div>
      {separator && <Separator padding="2px" />}
    </div>
  )
}

type DropdownMenuFooterProps = {
  /**
   * Figma Menu Footer `Style` axis (47365-4799):
   * - `"action-group"` (default, `Style=Action Group` 47365:4800) — a Modal/Sticky
   *   `sm` ActionGroup built from the `tertiary` / `secondary` / `primary` slots.
   * - `"menu-item"` (`Style=Using Menu Item` 52685:112470) — pinned menu rows:
   *   pass `<DropdownMenuItem>`s as `children` (Figma `Footer Items` slot). They
   *   behave like any other menu item (onSelect, closeOnSelect, destructive …).
   */
  variant?: "action-group" | "menu-item"
  /** Top divider separating the footer from the list (Figma separator slot). Default true. */
  separator?: boolean
  /** Lowest-emphasis action (left) — a single <Button>. `variant="action-group"` only. */
  tertiary?: React.ReactNode
  /** Medium-emphasis action(s) — one or many <Button>s. `variant="action-group"` only. */
  secondary?: React.ReactNode
  /** Highest-emphasis action (right) — a single <Button>. `variant="action-group"` only. */
  primary?: React.ReactNode
  className?: string
  /**
   * `variant="menu-item"`: the footer's `<DropdownMenuItem>` rows.
   * `variant="action-group"`: escape hatch — raw footer content (overrides the ActionGroup slots).
   */
  children?: React.ReactNode
}

/**
 * Menu Footer (Figma 47365-4799) — pinned below the scrolling list. A vertical
 * stack (gap-2): separator (5px, 2/1/2) → content.
 * - Style=Action Group: a Modal/Sticky sm ActionGroup (tertiary far-left, primary
 *   far-right). Dogfoods ActionGroup; pass <Button>s with explicit variant +
 *   appearance matching each slot or use `children` for custom content.
 *   35px = 5 + 2 + 28.
 * - Style=Using Menu Item: `<DropdownMenuItem>` rows in a pinned `role="menu"`
 *   list that shares the parent menu's action registry. 37px for one row = 5 + 2 + 30.
 */
function DropdownMenuFooter({
  variant = "action-group",
  separator = true,
  tertiary,
  secondary,
  primary,
  className,
  children,
}: DropdownMenuFooterProps) {
  const ctx = useDropdownMenuContext("DropdownMenuFooter")
  return (
    <div
      data-slot="dropdown-menu-footer"
      data-variant={variant}
      // Figma 47365:4800 / 52685:112470: vertical stack, itemSpacing 2. The
      // surface's 4px bottom inset sits below the footer (Dropdown Menu
      // 813:48872 root pb-4; the List drops its pb via data-has-footer).
      className={cn(
        "dropdown-menu-footer flex shrink-0 flex-col gap-[var(--c3-style-spacing-2)] pb-[var(--c3-style-spacing-4)]",
        className,
      )}
    >
      {separator && <Separator padding="2px" />}
      {variant === "menu-item" ? (
        // Figma Footer Items slot (52685:112502): Menu Item rows, full width,
        // no inset (each row's Item Frame owns px-4 + pb-2).
        <Listbox
          role="menu"
          autoFocusable={ctx.autoFocus}
          onValueChange={ctx.dispatchSelect}
          data-footer-items=""
          data-slot="dropdown-menu-footer-items"
        >
          {children}
        </Listbox>
      ) : (
        // Menu Bar: pl-12 pr-4 per Figma node 47365:4801.
        <div className="pl-[var(--c3-style-spacing-12)] pr-[var(--c3-style-spacing-4)]">
          {children ?? (
            <ActionGroup
              scenario="modal-sticky"
              size="sm"
              tertiary={tertiary}
              secondary={secondary}
              primary={primary}
            />
          )}
        </div>
      )}
    </div>
  )
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuHeader,
  DropdownMenuFooter,
}
export type {
  DropdownMenuProps,
  DropdownMenuTriggerProps,
  DropdownMenuItemProps,
  DropdownMenuLabelProps,
  DropdownMenuSeparatorProps,
  DropdownMenuHeaderProps,
  DropdownMenuFooterProps,
}
