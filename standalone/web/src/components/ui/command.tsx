"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { Button } from "./button"
import { DropdownMenuHeader } from "./dropdown-menu"
import { EmptyState } from "./empty-state"
import { Listbox, ListboxItem, ListboxHeader } from "./listbox"
import { ModalOverlay, ModalPortal } from "./modal"
import { SparkleAiIcon } from "./sparkle-ai-icon"

/**
 * c3 Command — Figma "Command" set (Ion library 52988-9169), axis State:
 *   - State=Default     (48744:69366) — search bar + grouped results
 *   - State=Empty State (52988:9170)  — search bar + Ion Empty State (CommandEmpty)
 * Both are 500×400 in the set (the surface is a FIXED 400px tall; the list
 * clips and scrolls). Figma builds it from ONE Dropdown Menu instance
 * (47513:16784 · Show Menu Header = true · Show Menu Footer = false · Show
 * Scroll Bar = false), so every part reuses the shipped Dropdown Menu / Listbox:
 *   - search bar → DropdownMenuHeader `search` (Menu Header Style=Search, 47365:4080)
 *   - groups     → ListboxHeader (_Menu Section Title) + ListboxItem (Menu Item)
 *   - separator  → the ListboxSeparator rule (presentational row; see CommandSeparator)
 *   - empty      → EmptyState Alignment=Center · Size=md (45401:17205 via 52988:9353)
 * No Command state draws a Menu Footer (re-read 2026-10-16), so there is none.
 *
 * Unlike DropdownMenu, focus STAYS in the search field: the field is an APG
 * combobox and drives the highlighted result (`aria-activedescendant`) with
 * ArrowUp/ArrowDown/Home/End; Enter runs it. Results are whatever the consumer
 * renders — Command does not filter; pass the rows that match `search`, or a
 * `<CommandEmpty>` when nothing matches.
 *
 *   <CommandDialog open={open} onOpenChange={setOpen} search={q} onSearchChange={setQ}>
 *     {rows.length ? (
 *       <CommandGroup label="Recent">
 *         <CommandItem label="Calendar" subLabel="Last opened 1d ago" icon={<Calendar />} onSelect={…} />
 *       </CommandGroup>
 *     ) : (
 *       <CommandEmpty onAskAssistant={(query) => askAssistant(query)} />
 *     )}
 *   </CommandDialog>
 *
 * `CommandDialog` = Command inside the Ion "Modal Frame" (43849:14903): the
 * `opacity/primary/60` scrim with the Command centered on both axes, 600px wide
 * (Guidelines & Common Interactions 849-45433, instances 849:61031 / 851:75665,
 * both 600×400).
 */

type CommandContextValue = {
  /** The current search text (CommandEmpty hands it to "Ask C3 AI Assistant"). */
  search: string
  register: (value: string, onSelect?: () => void) => void
  unregister: (value: string) => void
  /** Clear the search and put focus back in the field ("Try Searching Again"). */
  resetSearch: () => void
  /** Close the host CommandDialog, if any. */
  close: () => void
}

const CommandContext = React.createContext<CommandContextValue | null>(null)

function useCommandContext(component: string): CommandContextValue {
  const ctx = React.useContext(CommandContext)
  if (!ctx) throw new Error(`<${component}> must be used inside <Command>`)
  return ctx
}

/** Closes the host dialog after a result runs (provided by CommandDialog). */
const CommandCloseContext = React.createContext<(() => void) | null>(null)

const OPTION_SELECTOR = '[role="option"]:not([data-disabled])'

type CommandProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Controlled search text. */
  search?: string
  /** Uncontrolled initial search text. Default `""`. */
  defaultSearch?: string
  /** Called on every keystroke in the search field. */
  onSearchChange?: (value: string) => void
  /** Search field placeholder (Figma "Search"). */
  placeholder?: string
  /** Accessible name of the search field. Default: the placeholder. */
  searchLabel?: string
  /** Focus the search field on mount (CommandDialog sets this). Default `false`. */
  autoFocus?: boolean
  /**
   * Groups, items and separators (State=Default), or one `<CommandEmpty>`
   * (State=Empty State) — when a CommandEmpty is present it replaces the list.
   */
  children?: React.ReactNode
}

/**
 * The Command surface (Figma Dropdown Menu 47513:16784 chrome): bg-overlay,
 * 1px border-border, radius 6, Shadow/default/lg, py-4. Fills its container's
 * width; fixed 400px tall (both State symbols), capped by its container.
 */
function Command({
  search: searchProp,
  defaultSearch = "",
  onSearchChange,
  placeholder = "Search",
  searchLabel,
  autoFocus = false,
  className,
  children,
  ref,
  ...props
}: CommandProps) {
  const [search, setSearch] = useControllableState(searchProp, defaultSearch, onSearchChange)
  // The highlighted result + its option id (for aria-activedescendant). Both are
  // resolved from the DOM in event handlers, never during render.
  const [activeState, setActiveState] = React.useState<{ value: string; id: string } | null>(null)
  const registryRef = React.useRef<Map<string, (() => void) | undefined>>(new Map())
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const closeDialog = React.useContext(CommandCloseContext)
  const listId = `command-list-${React.useId()}`

  const close = () => closeDialog?.()
  const register = (value: string, onSelect?: () => void) => {
    registryRef.current.set(value, onSelect)
  }
  const unregister = (value: string) => {
    registryRef.current.delete(value)
  }
  const dispatchSelect = (value: string | null) => {
    if (value == null || !registryRef.current.has(value)) return
    registryRef.current.get(value)?.()
    close()
  }
  const resetSearch = () => {
    setSearch("")
    setActiveState(null)
    rootRef.current?.querySelector<HTMLInputElement>('[role="combobox"]')?.focus()
  }

  // State=Empty State: a CommandEmpty child replaces the results list.
  const childArray = React.Children.toArray(children)
  const empty = childArray.find(
    (c): c is React.ReactElement => React.isValidElement(c) && c.type === CommandEmpty,
  )

  const options = () =>
    Array.from(rootRef.current?.querySelectorAll<HTMLElement>(OPTION_SELECTOR) ?? [])

  const toActive = (el: HTMLElement) => ({ value: el.getAttribute("data-value") ?? "", id: el.id })

  const setActiveValue = (value: string | null) => {
    if (value == null) return setActiveState(null)
    const el = options().find((o) => o.getAttribute("data-value") === value)
    setActiveState(el ? toActive(el) : null)
  }

  const active = activeState?.value ?? null

  const move = (delta: number) => {
    const list = options()
    if (list.length === 0) return
    const idx = list.findIndex((o) => o.getAttribute("data-value") === active)
    const next = idx < 0 ? (delta > 0 ? 0 : list.length - 1) : (idx + delta + list.length) % list.length
    const el = list[next]
    el.scrollIntoView?.({ block: "nearest" })
    setActiveState(toActive(el))
  }
  const jump = (edge: "first" | "last") => {
    const list = options()
    const el = edge === "first" ? list[0] : list[list.length - 1]
    if (!el) return
    el.scrollIntoView?.({ block: "nearest" })
    setActiveState(toActive(el))
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      move(1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      move(-1)
    } else if (e.key === "Home" && active != null) {
      // Home/End move within the results only once one is highlighted; before
      // that they keep their caret meaning in the field.
      e.preventDefault()
      jump("first")
    } else if (e.key === "End" && active != null) {
      e.preventDefault()
      jump("last")
    } else if (e.key === "Enter" && active != null) {
      e.preventDefault()
      dispatchSelect(active)
    }
  }

  const ctx: CommandContextValue = { search, register, unregister, resetSearch, close }

  const setRefs = (node: HTMLDivElement | null) => {
    rootRef.current = node
    if (typeof ref === "function") ref(node)
    else if (ref) ref.current = node
  }

  return (
    <div
      {...props}
      ref={setRefs}
      data-slot="command"
      data-state={empty ? "empty" : "default"}
      className={cn(
        // Figma: both State symbols are 400 tall (Dropdown Menu h-400, py-4).
        "flex h-[400px] max-h-full w-full flex-col overflow-hidden",
        "rounded-[var(--c3-style-border-radius-6)] border border-[var(--c3-style-basic-border-border)]",
        "bg-[var(--c3-style-basic-bg-overlay)] text-[var(--c3-style-basic-fg-primary)]",
        "shadow-[var(--c3-style-shadow-default-lg)]",
        className,
      )}
    >
      <CommandContext.Provider value={ctx}>
        {/* Menu Header Style=Search (47365:4080): pt-4 · px-4 · SearchInput sm · 2px separator. */}
        <DropdownMenuHeader
          search
          searchValue={search}
          searchPlaceholder={placeholder}
          onSearchChange={(v) => {
            setSearch(v)
            // The results change with the search; a stale highlight can't survive.
            setActiveState(null)
          }}
          searchProps={{
            autoFocus,
            role: "combobox",
            "aria-label": searchLabel ?? placeholder,
            "aria-expanded": !empty,
            "aria-controls": empty ? undefined : listId,
            "aria-autocomplete": "list",
            "aria-activedescendant": empty ? undefined : activeState?.id,
            onKeyDown,
          }}
        />
        {empty ?? (
          <Listbox
            id={listId}
            value={null}
            autoFocusable={false}
            activeValue={active}
            onActiveValueChange={setActiveValue}
            onValueChange={dispatchSelect}
            aria-label="Results"
            data-slot="command-list"
            data-has-header=""
            className="min-h-0 flex-1"
          >
            {childArray}
          </Listbox>
        )}
      </CommandContext.Provider>
    </div>
  )
}

type CommandGroupProps = Omit<React.ComponentProps<"li">, "children"> & {
  /** Section title (Figma _Menu Section Title, L3 fg-secondary). */
  label?: React.ReactNode
  children: React.ReactNode
}

/**
 * A titled run of results (Figma `_Menu Section Title` + `Items`). Renders the
 * title row and its rows as siblings (the listbox's children stay flat);
 * `className` and other props land on the title row.
 */
function CommandGroup({ label, children, className, ...props }: CommandGroupProps) {
  return (
    <>
      {label != null && (
        <ListboxHeader {...props} data-slot="command-group-label" className={cn(className)}>
          {label}
        </ListboxHeader>
      )}
      {children}
    </>
  )
}

/**
 * Rule between groups (Figma Separator, 2px · 1px · 2px). Inside a `listbox`
 * a `separator` child is invalid ARIA (axe aria-required-children), so this is
 * the ListboxSeparator visual on a presentational row, like ListboxHeader.
 */
function CommandSeparator({ className, ...props }: Omit<React.ComponentProps<"li">, "children">) {
  return (
    <li {...props} role="presentation" data-slot="command-separator" className={cn("listbox-separator", className)}>
      <div aria-hidden="true" className="h-px w-full shrink-0 bg-[var(--c3-style-basic-border-border)]" />
    </li>
  )
}

type CommandItemProps = Omit<React.ComponentProps<"li">, "onSelect" | "onClick" | "children"> & {
  /** Stable key for the row. Default: a generated id. */
  value?: string
  /** Row label (Figma Menu Item label, L2 fg-primary). */
  label: React.ReactNode
  /** Second line (Figma Menu Item description, P3 fg-secondary), e.g. "Last opened 1d ago". */
  subLabel?: React.ReactNode
  /** Leading 16px icon (Figma Menu Item left icon). */
  icon?: React.ReactNode
  disabled?: boolean
  /** Runs on click or Enter; a CommandDialog then closes. */
  onSelect?: () => void
  className?: string
}

/** One result row (Figma Menu Item, 45033-13283 rhythm via ListboxItem). */
function CommandItem({ value, label, subLabel, icon, disabled, onSelect, className, ...props }: CommandItemProps) {
  const ctx = useCommandContext("CommandItem")
  const reactId = React.useId()
  const itemValue = value ?? reactId

  React.useEffect(() => {
    ctx.register(itemValue, onSelect)
    return () => ctx.unregister(itemValue)
  }, [ctx, itemValue, onSelect])

  return (
    <ListboxItem
      {...props}
      value={itemValue}
      label={label}
      subLabel={subLabel}
      leftIcon={icon}
      disabled={disabled}
      data-slot="command-item"
      className={className}
    />
  )
}

type CommandEmptyProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Empty State title (H6-bold). Default Figma copy "No Results Found". */
  title?: React.ReactNode
  /** Empty State subtitle (H6-regular). Default Figma copy. */
  subtitle?: React.ReactNode
  /**
   * "Ask C3 AI Assistant" (Outline neutral sm + sparkle). Receives the current
   * search text (trimmed) so the host can open the assistant (region H) and
   * send it as a message; the dialog closes first. Omit and the button is not
   * shown (a button with nothing to do is never rendered).
   */
  onAskAssistant?: (query: string) => void
  /** "Try Searching Again" (Ghost neutral sm). Default: clear the search and refocus the field. */
  onTryAgain?: () => void
}

/**
 * State=Empty State (52988:9170): Ion EmptyState Alignment=Center · Size=md
 * (52988:9353, Show Description = false) filling the list area. Copy and
 * actions are the drawn ones: "No Results Found" / "Please search with another
 * term or ask C3 AI Assistant for help." · Outline neutral sm "Ask C3 AI
 * Assistant" (SparkleAiIcon idle) · Ghost neutral sm "Try Searching Again".
 * Render it as Command's only child when nothing matches.
 */
function CommandEmpty({
  title = "No Results Found",
  subtitle = "Please search with another term or ask C3 AI Assistant for help.",
  onAskAssistant,
  onTryAgain,
  className,
  ...props
}: CommandEmptyProps) {
  const ctx = useCommandContext("CommandEmpty")
  return (
    <EmptyState
      {...props}
      role="status"
      data-slot="command-empty"
      alignment="center"
      size="md"
      title={title}
      subtitle={subtitle}
      actions={
        <>
          {onAskAssistant && (
            <Button
              variant="outline"
              appearance="neutral"
              size="sm"
              // Figma Left icon 52988:9373;14619:485439 is 16px (Button sm would size it 12).
              leadingIcon={<SparkleAiIcon className="size-4" />}
              onClick={() => {
                const query = ctx.search.trim()
                ctx.close()
                onAskAssistant(query)
              }}
            >
              Ask C3 AI Assistant
            </Button>
          )}
          <Button variant="ghost" appearance="neutral" size="sm" onClick={onTryAgain ?? ctx.resetSearch}>
            Try Searching Again
          </Button>
        </>
      }
      className={cn("min-h-0 w-full flex-1", className)}
    />
  )
}

type CommandDialogProps = CommandProps & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Dialog name for screen readers (visually hidden; Figma draws no title). Default "Search". */
  title?: string
  /** Command width in px. Default 600 (Guidelines 849:61031 / 851:75665). */
  width?: number
  /** Radix close-autofocus hook — `e.preventDefault()` to move focus yourself. */
  onCloseAutoFocus?: (e: Event) => void
}

/**
 * Command in the Ion Modal Frame (43849:14903): `opacity/primary/60` scrim,
 * Command centered on both axes. The search field takes focus on open, so
 * people can type at once; Escape or a scrim click closes it.
 */
function CommandDialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  title = "Search",
  width = 600,
  onCloseAutoFocus,
  className,
  style,
  ...commandProps
}: CommandDialogProps) {
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <ModalPortal>
        <ModalOverlay data-slot="command-dialog-overlay" />
        <DialogPrimitive.Content
          data-slot="command-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={onCloseAutoFocus}
          // Modal Frame slot (44141:3399): vertical, centered on both axes.
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-var(--c3-style-spacing-64))] -translate-x-1/2 -translate-y-1/2 flex-col",
            // engineering-ignore E3 -- the dialog container never takes focus (the search field does)
            "outline-none",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
            "motion-reduce:animate-none!",
          )}
          style={{ width, maxWidth: "calc(100vw - var(--c3-style-spacing-32))", ...style }}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          <CommandCloseContext.Provider value={() => setOpen(false)}>
            <Command {...commandProps} autoFocus className={className} />
          </CommandCloseContext.Provider>
        </DialogPrimitive.Content>
      </ModalPortal>
    </DialogPrimitive.Root>
  )
}

export { Command, CommandDialog, CommandGroup, CommandItem, CommandSeparator, CommandEmpty }
export type {
  CommandProps,
  CommandDialogProps,
  CommandGroupProps,
  CommandItemProps,
  CommandEmptyProps,
}
