/**
 * SideNavPanel rows — the leaf item, folder group and section of the
 * SideNavPanel tree (Figma item set 46148-10606, section 48645-94998), plus the
 * shared NavRow they render and the collapsed-rail flyout builder.
 *
 * Split out of side-nav-panel.tsx (2026-10-14), behavior unchanged. Import
 * from "./side-nav-panel" — it re-exports everything here. Each part reads
 * `collapsed` / selection from SideNavPanelContext and renders its expanded or
 * icon-only form; row color lives in side-nav-panel.scss.
 */
import * as React from "react"
import { ChevronDown, ChevronUp, Ellipsis, Folder } from "lucide-react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { Button } from "./button"
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "./dropdown-menu"
import { SideNavPanelContext } from "./side-nav-panel-context"

// Collect every `value` reachable through a group's children (leaf items and
// nested groups). Used so a collapsed folder icon can show the selected state
// when one of its descendants — e.g. a flyout item — is the active selection.
function collectValues(
  children: React.ReactNode,
  acc: Set<string> = new Set<string>(),
): Set<string> {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    const props = child.props as { value?: unknown; children?: React.ReactNode }
    if (typeof props.value === "string") acc.add(props.value)
    if (props.children) collectValues(props.children, acc)
  })
  return acc
}

// Convert a collapsed group's children (SideNavPanelItem / SideNavPanelGroup)
// into DropdownMenu rows for the rail flyout. Leaf items become
// <DropdownMenuItem>; a nested group becomes a <DropdownMenuLabel> (its own
// label) followed by its leaf children — one level of flattening, matching the
// prior inline-flyout behavior. `selectValue` routes the choice (menu semantics:
// a transient action that sets the panel's selection), and the DropdownMenu
// closes itself on select. The panel's current `selectedValue` marks the
// matching row Selected (Figma Menu Item State=Selected, 45033:14136).
function flyoutItemsFromChildren(
  children: React.ReactNode,
  selectValue: (value: string) => void,
  selectedValue: string | undefined,
): React.ReactNode {
  const out: React.ReactNode[] = []
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    if (child.type === SideNavPanelItem) {
      const p = child.props as SideNavPanelItemProps
      out.push(
        <DropdownMenuItem
          key={p.value}
          value={p.value}
          label={p.label}
          leftIcon={p.icon}
          disabled={p.disabled}
          selected={p.value === selectedValue}
          onSelect={() => selectValue(p.value)}
        />,
      )
    } else if (child.type === SideNavPanelGroup) {
      const p = child.props as SideNavPanelGroupProps
      out.push(<DropdownMenuLabel key={`label-${String(p.label)}`}>{p.label}</DropdownMenuLabel>)
      const nested = flyoutItemsFromChildren(p.children, selectValue, selectedValue)
      out.push(...(Array.isArray(nested) ? nested : [nested]))
    }
  })
  return out
}

// ─── Shared row ──────────────────────────────────────────────────────────────
// One presentational row used by leaf items, group headers, and flyout rows.
// Color is inherited so the icon (currentColor SVG), label and trailing recolor
// together via the row's `color` (set per-state in the SCSS).
type NavRowProps = Omit<React.ComponentProps<"button">, "value"> & {
  selected?: boolean
  /** Parent folder whose selected descendant is hidden/among its children
   *  (Figma "State=Selected" on a Has-Child-Items row, 46148-12746 / 46148-10617):
   *  bold fg-primary label, NO background fill — distinct from `selected`, which
   *  is the direct-selection "Selected Folder" fill. */
  containsSelected?: boolean
  collapsed?: boolean
  icon?: React.ReactNode
  label: React.ReactNode
  /** Optional trailing content — a chevron for groups, an overflow button, etc. */
  trailing?: React.ReactNode
}

function NavRow({
  className,
  selected,
  containsSelected,
  collapsed,
  icon,
  label,
  trailing,
  disabled,
  ...props
}: NavRowProps) {
  return (
    <button
      type="button"
      data-slot="side-nav-panel-item"
      data-selected={selected || undefined}
      data-contains-selected={containsSelected || undefined}
      data-collapsed={collapsed || undefined}
      disabled={disabled}
      className={cn(
        "side-nav-panel-item flex shrink-0 items-center rounded-[var(--c3-style-border-radius-6)]",
        collapsed
          ? "justify-center"
          : "w-full gap-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-2)] pl-[var(--c3-style-spacing-8)] pr-[var(--c3-style-spacing-6)] text-left",
        className,
      )}
      {...props}
    >
      {icon ? (
        <span className="side-nav-panel-item__icon inline-flex shrink-0 items-center [&_svg]:size-4">
          {icon}
        </span>
      ) : null}
      {!collapsed ? (
        <>
          <span
            className={cn(
              "side-nav-panel-item__label min-w-px flex-1 truncate",
              selected || containsSelected
                ? "text-c3-bold-body-p2"
                : "text-c3-regular-body-p2",
            )}
          >
            {label}
          </span>
          {trailing ? (
            <span className="side-nav-panel-item__trailing inline-flex shrink-0 items-center [&_svg]:size-4">
              {trailing}
            </span>
          ) : null}
        </>
      ) : null}
    </button>
  )
}

// ─── Leaf item ───────────────────────────────────────────────────────────────
type SideNavPanelItemProps = Omit<React.ComponentProps<"button">, "value"> & {
  value: string
  icon?: React.ReactNode
  label: React.ReactNode
  /** Trailing icon shown after the label when expanded (Figma "Show Right Icon"). */
  trailing?: React.ReactNode
  /** Overflow (⋯) action (Figma "Show Overflow"): renders a trailing ghost
   *  ellipsis button after the label. Its click does NOT select the row. */
  onOverflow?: (event: React.MouseEvent<HTMLButtonElement>) => void
  overflowLabel?: string
  disabled?: boolean
}

function SideNavPanelItem({
  value,
  icon,
  label,
  trailing,
  onOverflow,
  overflowLabel = "More actions",
  disabled = false,
  onClick,
  ...props
}: SideNavPanelItemProps) {
  const { collapsed, selectedValue, selectValue } = React.useContext(
    SideNavPanelContext,
  )
  const selected = selectedValue === value
  const drawCollapsed = collapsed

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    // Let the caller's handler run first so an action row (e.g. a theme toggle
    // in the footer) can call event.preventDefault() to opt out of selection —
    // it is an action, not a route, and must not drive `onValueChange`.
    onClick?.(event)
    if (event.defaultPrevented) return
    selectValue(value)
  }

  // The overflow (⋯) button is an action, not a route — it must not select the
  // row. HTML forbids a <button> inside the row <button>, so it renders as an
  // absolutely-positioned sibling overlaying the row's trailing edge (matching
  // Figma's Show Overflow, which insets it right-2). Hidden on the collapsed
  // rail (icon-only) since there is no room for a trailing action there.
  const showOverflow = Boolean(onOverflow) && !drawCollapsed

  const row = (
    <NavRow
      selected={selected}
      collapsed={drawCollapsed}
      // Collapsed rows are icon-only; the tooltip is not an accessible name, so
      // label the button directly for screen readers.
      aria-label={
        drawCollapsed && typeof label === "string" ? label : undefined
      }
      aria-current={selected ? "page" : undefined}
      icon={icon}
      label={label}
      // Reserve room so the label never slides under the overflow button.
      trailing={
        showOverflow ? <span aria-hidden className="size-6 shrink-0" /> : trailing
      }
      disabled={disabled}
      onClick={handleClick}
      {...props}
    />
  )

  const withOverflow = showOverflow ? (
    <div className="side-nav-panel-item__wrapper relative flex w-full items-center">
      {row}
      <Button
        variant="ghost"
        appearance="neutral"
        size="icon-sm"
        aria-label={overflowLabel}
        className="side-nav-panel-item__overflow absolute right-[var(--c3-style-spacing-2)] top-1/2 size-6 -translate-y-1/2"
        onClick={(event) => {
          event.stopPropagation()
          onOverflow?.(event)
        }}
      >
        <Ellipsis />
      </Button>
    </div>
  ) : null

  if (drawCollapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{row}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    )
  }
  return withOverflow ?? row
}

// ─── Collapsible folder group ────────────────────────────────────────────────
type SideNavPanelGroupProps = Omit<React.ComponentProps<"div">, "value"> & {
  /** Optional — makes the group row itself selectable (Figma "Selected Folder"). */
  value?: string
  icon?: React.ReactNode
  label: React.ReactNode
  /** Controlled disclosure state. Omit to let the row toggle itself. */
  open?: boolean
  /** Initial disclosure state when uncontrolled. Default `false`. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
  /** Overflow (⋯) action (Figma folder "Show Overflow"): renders a ghost ellipsis
   *  button just before the disclosure chevron. Its click neither selects the
   *  folder nor toggles it open. Hidden on the collapsed rail. */
  onOverflow?: (event: React.MouseEvent<HTMLButtonElement>) => void
  overflowLabel?: string
}

function SideNavPanelGroup({
  className,
  value,
  icon,
  label,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  disabled = false,
  onOverflow,
  overflowLabel = "More actions",
  children,
  ...props
}: SideNavPanelGroupProps) {
  const { collapsed, selectedValue, selectValue } = React.useContext(
    SideNavPanelContext,
  )
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  const [flyoutOpen, setFlyoutOpen] = React.useState(false)
  const [tooltipOpen, setTooltipOpen] = React.useState(false)
  const selected = value !== undefined && selectedValue === value
  const drawCollapsed = collapsed

  // A collapsed folder icon shows the selected state when the active selection is
  // one of its descendants (e.g. an item chosen from its flyout), since those
  // children aren't visible on the rail themselves.
  const containsSelected = selectedValue !== undefined && collectValues(children).has(selectedValue)

  // Collapsed rail: the folder icon opens a DropdownMenu flyout (menu semantics:
  // role="menu"/"menuitem", roving focus, type-ahead — dogfooding the audited
  // menu primitive rather than a bespoke popover) listing its children. The
  // parent label is the menu's section-title header; a child selection routes
  // via selectValue and the menu closes itself.
  if (drawCollapsed) {
    return (
      <Tooltip open={tooltipOpen && !flyoutOpen}>
        <span className="side-nav-panel__flyout-anchor relative inline-flex">
          <DropdownMenu
            open={flyoutOpen}
            onOpenChange={setFlyoutOpen}
            side="right"
            align="start"
          >
            {/* Like leaf items, a collapsed folder shows a Tooltip with its label,
                suppressed while the flyout is open. Rather than nest two asChild
                Slot triggers on one node (which Radix can't compose), the single
                NavRow is only the DropdownMenuTrigger, and the Tooltip is driven in
                CONTROLLED mode from the row's own hover/focus. */}
            <DropdownMenuTrigger>
              <NavRow
                selected={selected || containsSelected}
                collapsed
                aria-label={typeof label === "string" ? label : undefined}
                aria-current={containsSelected && !selected ? "page" : undefined}
                aria-haspopup="menu"
                aria-expanded={flyoutOpen}
                icon={icon ?? <Folder />}
                label={label}
                disabled={disabled}
                onMouseEnter={() => setTooltipOpen(true)}
                onMouseLeave={() => setTooltipOpen(false)}
                onFocus={() => setTooltipOpen(true)}
                onBlur={() => setTooltipOpen(false)}
              />
            </DropdownMenuTrigger>
            <DropdownMenuLabel>{label}</DropdownMenuLabel>
            {flyoutItemsFromChildren(children, selectValue, selectedValue)}
          </DropdownMenu>
          {/* Anchor the tooltip bubble to the row: a hidden, zero-interaction
              overlay sized to the relative wrapper so the bubble points at the
              icon; pointer-events-none lets clicks/hover reach the row itself. */}
          <TooltipTrigger
            aria-hidden
            tabIndex={-1}
            className="pointer-events-none absolute inset-0"
          />
        </span>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    )
  }

  const handleClick = () => {
    setOpen(!open)
    if (value !== undefined) selectValue(value)
  }

  // Folder Show Overflow (Figma 46148-12776: hidden ghost ⋯ at x=182, i.e. just
  // left of the chevron at x=218). Same HTML constraint as the leaf — a <button>
  // cannot nest in the row <button> — so it is an absolute sibling. It sits ~30px
  // in from the right so it clears the trailing chevron.
  const showOverflow = Boolean(onOverflow)

  return (
    <div className={cn("side-nav-panel__group shrink-0", className)} {...props}>
      <div className="side-nav-panel__group-row relative flex w-full items-center">
        <NavRow
          selected={selected}
          containsSelected={containsSelected && !selected}
          aria-expanded={open}
          aria-current={selected ? "page" : undefined}
          icon={icon}
          label={label}
          // Reserve room so the label never slides under the overflow button.
          trailing={
            <span className="flex shrink-0 items-center gap-[var(--c3-style-spacing-2)]">
              {showOverflow ? (
                <span aria-hidden className="size-6 shrink-0" />
              ) : null}
              {open ? <ChevronUp /> : <ChevronDown />}
            </span>
          }
          disabled={disabled}
          onClick={handleClick}
        />
        {showOverflow ? (
          <Button
            variant="ghost"
            appearance="neutral"
            size="icon-sm"
            aria-label={overflowLabel}
            className="side-nav-panel__group-overflow absolute right-[calc(var(--c3-style-spacing-6)+var(--c3-style-spacing-24))] top-1/2 size-6 -translate-y-1/2"
            onClick={(event) => {
              event.stopPropagation()
              onOverflow?.(event)
            }}
          >
            <Ellipsis />
          </Button>
        ) : null}
      </div>
      {open && children ? (
        <div className="side-nav-panel__group-children flex flex-col gap-[var(--c3-style-spacing-4)] pt-[var(--c3-style-spacing-4)]">
          {children}
        </div>
      ) : null}
    </div>
  )
}

// ─── Section (Nav Accordion) ─────────────────────────────────────────────────
type SideNavPanelSectionProps = React.ComponentProps<"div"> & {
  label: React.ReactNode
  infoIcon?: React.ReactNode
  /** Make the section header a collapse toggle (Figma "Nav Accordion"). */
  collapsible?: boolean
  /** Controlled open state (collapsible only). Omit to let the header toggle it. */
  open?: boolean
  /** Initial open state when uncontrolled. Default `true`. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * Draw an OPT-IN bottom hairline below the section. Default FALSE — the Figma
   * Nav Accordion (46148-16103) closes with NO divider (its `border` line is
   * `hidden="true"`, border-width 0). Set true only if a specific layout wants a
   * code-only separator; it has no Figma counterpart.
   */
  divider?: boolean
}

function SideNavPanelSection({
  className,
  label,
  infoIcon,
  collapsible = false,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  divider = false,
  children,
  ...props
}: SideNavPanelSectionProps) {
  const { collapsed } = React.useContext(SideNavPanelContext)
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)

  return (
    <div
      data-slot="side-nav-panel-section"
      className={cn(
        "side-nav-panel__section flex shrink-0 flex-col gap-[var(--c3-style-spacing-4)]",
        // Nav Accordion (Figma 46148-16103 → "Accordion / Accordion Items" frame
        // 46148-15748): the frame has py-8 (spacing-2 = 8px top AND bottom) and an
        // 8px gap between its header and content block (gap-8); items keep the 4px
        // rhythm (gap-4). px-0. The plain (non-collapsible) section keeps the 4px
        // item rhythm and its own header padding, no wrapper py.
        collapsible &&
          "gap-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-8)]",
        divider &&
          cn(
            "side-nav-panel__section--divider",
            // py-8 already supplies the collapsible accordion's bottom padding;
            // only the plain section needs the extra pb-8 under the divider.
            !collapsible && "pb-[var(--c3-style-spacing-8)]",
          ),
        className,
      )}
      {...props}
    >
      {!collapsed ? (
        collapsible ? (
          // Nav Accordion header (Figma 46148-16103): title + disclosure chevron,
          // the chevron sits IMMEDIATELY AFTER the title (title is shrink-0), not
          // pushed to the far right. Header content band is py-6 (spacing-15=6px)
          // around the 16px P3 title = 28px; pl-8 start inset, gap-4 title↔chevron.
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="side-nav-panel__section-header flex items-center gap-[var(--c3-style-spacing-4)] pl-[var(--c3-style-spacing-8)] py-[var(--spacing-15)] text-left"
          >
            <span className="side-nav-panel__section-label side-nav-panel__section-label--accordion min-w-px max-w-full truncate text-c3-bold-body-p3">
              {label}
            </span>
            <span className="side-nav-panel__section-chevron inline-flex shrink-0 items-center [&_svg]:size-4">
              {open ? <ChevronUp /> : <ChevronDown />}
            </span>
          </button>
        ) : (
          <div className="side-nav-panel__section-header flex items-center gap-[var(--c3-style-spacing-4)] px-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-2)] pt-[var(--c3-style-spacing-8)]">
            <span className="side-nav-panel__section-label truncate text-c3-regular-label-l3">
              {label}
            </span>
            {infoIcon ? (
              <span className="side-nav-panel__section-info inline-flex shrink-0 items-center [&_svg]:size-3">
                {infoIcon}
              </span>
            ) : null}
          </div>
        )
      ) : null}
      {open ? (
          <div
            className={cn(
              "side-nav-panel__section-items flex flex-col gap-[var(--c3-style-spacing-4)]",
            )}
          >
          {children}
        </div>
      ) : null}
    </div>
  )
}

export { SideNavPanelItem, SideNavPanelGroup, SideNavPanelSection }
export type { SideNavPanelItemProps, SideNavPanelGroupProps, SideNavPanelSectionProps }
