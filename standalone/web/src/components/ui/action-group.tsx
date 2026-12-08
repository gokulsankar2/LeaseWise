import * as React from "react"
import { MoreHorizontal } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { ButtonAppearance, ButtonVariant } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * c3 ActionGroup — the canonical, ordered action cluster shared by PageLayout,
 * DataGridToolbar, modal footers, and inline content actions.
 *
 * Figma set `50079:61699` defines TWO axes: `scenario` × `size`. Each scenario is
 * a DISTINCT order + alignment (the layout encodes action priority — do not reorder):
 *
 *   header      (50079:61718) — RIGHT-aligned; tertiary → secondary → primary
 *                               │ divider │ iconActions → overflow ellipsis.
 *                               The ONLY scenario with utilities/overflow.
 *   inline      (50079:61751) — LEFT-aligned; primary → secondary → tertiary.
 *                               No divider, no utilities.
 *   modal-sticky(50079:61700) — SPLIT; tertiary far-left, secondary + primary
 *                               far-right (primary rightmost). No divider/utilities.
 *
 * Each hierarchy slot has a canonical Button styling. Callers set `variant` +
 * `appearance` explicitly on every Button (library rule: no Button relies on
 * defaults); the slot fills in only MISSING props as a fallback, and an explicit
 * `variant`/`appearance`/`size` always wins. Tertiary and secondary accept one or
 * many Buttons; primary is a single Button. Tertiary/secondary are NEUTRAL (Figma tertiary +
 * secondary text = `--basic-fg-neutral` #525252), primary is the accent solid:
 *   tertiary  → variant="ghost"   appearance="neutral"  (text-only neutral)
 *   secondary → variant="outline" appearance="neutral"  (neutral-bordered)
 *   primary   → variant="solid"   appearance="accent"   (the accent CTA)
 *
 * Utilities (iconActions + overflow menu, and the divider that precedes them) exist
 * ONLY in the `header` scenario — Figma's Inline and Modal/Sticky have no utilities.
 * They are ignored (no-op) under other scenarios. The divider is opt-in via
 * `showDivider` (default false); even when true it renders only when there is BOTH a
 * hierarchy button AND something trailing.
 */

type ActionGroupScenario = "header" | "inline" | "modal-sticky"

type ActionGroupSize = "sm" | "md" | "lg"

const ICON_SIZE: Record<ActionGroupSize, "icon-sm" | "icon-md" | "icon-lg"> = {
  sm: "icon-sm",
  md: "icon-md",
  lg: "icon-lg",
}

// Vertical rule height per group size — an items-center row doesn't give the
// vertical rule a height, so pin it to the button height of the group. (Figma's
// Separator is horizontal-only; this vertical toolbar rule is a layout-level
// element, not the Separator component — see registry parity notes.)
const DIVIDER_HEIGHT: Record<ActionGroupSize, string> = {
  sm: "h-[var(--c3-style-height-h-28)]",
  md: "h-[var(--c3-style-height-h-32)]",
  lg: "h-[var(--c3-style-height-h-36)]",
}

// Modal/Sticky tertiary optical-alignment offset (Figma `50079:61700` Ghost Button
// x=-12 at md / -16 at lg; the sm ghost pads 8). The left-pinned tertiary is a GHOST
// button, so its label is inset from its box by the button's horizontal padding. We
// pull the box left by exactly that padding so the tertiary LABEL aligns with the
// surface's left content edge (the modal title/body column) instead of sitting
// slightly indented. Scoped to modal-sticky — the node offsets the tertiary ONLY
// there (header's leftmost ghost is flush at x=0). Tokens are px-named, so the
// ghost's per-size padding is: sm=8 (spacing-8), md=12 (spacing-12), lg=16 (spacing-16).
const TERTIARY_STICKY_OFFSET: Record<ActionGroupSize, string> = {
  sm: "-ml-[var(--c3-style-spacing-8)]",
  md: "-ml-[var(--c3-style-spacing-12)]",
  lg: "-ml-[var(--c3-style-spacing-16)]",
}

type SlotDefaults = { variant: ButtonVariant; appearance: ButtonAppearance }

// Canonical per-slot Button styling. Tertiary + secondary are NEUTRAL to match
// Figma (tertiary/secondary label = --basic-fg-neutral #525252, secondary border =
// the neutral input border); primary is the accent solid CTA.
const SLOT_DEFAULTS: Record<"tertiary" | "secondary" | "primary", SlotDefaults> = {
  tertiary: { variant: "ghost", appearance: "neutral" },
  secondary: { variant: "outline", appearance: "neutral" },
  primary: { variant: "solid", appearance: "accent" },
}

// The slot props accept "one or many <Button>s (array or fragment)". React.Children
// does NOT look inside fragments, so flatten them first — otherwise the Buttons in
// a fragment never get the slot defaults (e.g. the group's `size`).
function flattenSlot(node: React.ReactNode): React.ReactNode[] {
  return React.Children.toArray(node).flatMap((child) =>
    React.isValidElement(child) && child.type === React.Fragment
      ? flattenSlot((child.props as { children?: React.ReactNode }).children)
      : [child],
  )
}

// Clone a passed <Button> applying the slot's canonical defaults without
// clobbering anything the caller set explicitly.
function withSlotDefaults(
  node: React.ReactNode,
  slot: "tertiary" | "secondary" | "primary",
  size: ActionGroupSize,
  key?: React.Key,
): React.ReactNode {
  if (!React.isValidElement(node)) return node
  const props = node.props as {
    variant?: ButtonVariant
    appearance?: ButtonAppearance
    size?: string
  }
  const defaults = SLOT_DEFAULTS[slot]
  return React.cloneElement(node as React.ReactElement<Record<string, unknown>>, {
    key,
    variant: props.variant ?? defaults.variant,
    appearance: props.appearance ?? defaults.appearance,
    size: props.size ?? size,
  })
}

type ActionGroupProps = Omit<React.ComponentProps<"div">, "title"> & {
  /**
   * Layout scenario — sets the order + alignment (Figma `Scenario` axis):
   *   "header"       right-aligned, tertiary→secondary→primary, supports utilities.
   *   "inline"       left-aligned, primary→secondary→tertiary, no utilities.
   *   "modal-sticky" tertiary far-left, secondary+primary far-right, no utilities.
   * Default "header".
   */
  scenario?: ActionGroupScenario
  /** Lowest-emphasis action(s) — one or many <Button>s (array or fragment). */
  tertiary?: React.ReactNode
  /** Medium-emphasis actions — one or many <Button>s (array or fragment). */
  secondary?: React.ReactNode
  /** Highest-emphasis action — a single <Button>. */
  primary?: React.ReactNode
  /** Extra trailing icon buttons (header scenario only), placed after the divider,
   *  before the overflow. Ignored in inline / modal-sticky (Figma has no utilities there). */
  iconActions?: React.ReactNode
  /** Overflow menu items (header scenario only) — when present, renders a trailing
   *  ellipsis icon button that opens a <DropdownMenu>. Ignored in other scenarios. */
  menu?: React.ReactNode
  /** aria-label for the overflow ellipsis trigger. */
  menuLabel?: string
  /** Show the vertical divider between the hierarchy and the trailing utilities
   *  (header scenario only). Maps to Figma's `utilitiesDivider` boolean (default false).
   *  Even when true it renders only if there is both a hierarchy button and something
   *  trailing (iconActions / menu). */
  showDivider?: boolean
  /** Drives the button sizing for the whole group. Default "md". */
  size?: ActionGroupSize
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function ActionGroup({
  className,
  scenario = "header",
  tertiary,
  secondary,
  primary,
  iconActions,
  menu,
  menuLabel = "More actions",
  showDivider = false,
  size = "md",
  ...props
}: ActionGroupProps) {
  const tertiaryNodes = flattenSlot(tertiary).map((child, i) =>
    withSlotDefaults(child, "tertiary", size, `tertiary-${i}`),
  )
  const secondaryNodes = flattenSlot(secondary).map((child, i) =>
    withSlotDefaults(child, "secondary", size, `secondary-${i}`),
  )
  const primaryNode = withSlotDefaults(primary, "primary", size)

  // Utilities (iconActions + overflow, and the divider before them) exist ONLY in
  // the header scenario — Figma's inline / modal-sticky have none.
  const utilitiesAllowed = scenario === "header"
  const hasHierarchy = tertiaryNodes.length > 0 || secondaryNodes.length > 0 || primary != null
  const hasTrailing = utilitiesAllowed && (iconActions != null || menu != null)
  // Divider is opt-in (showDivider, default false); even when requested it only
  // renders if there's both a hierarchy button and something trailing to divide.
  const renderDivider = showDivider && hasHierarchy && hasTrailing

  const overflow =
    utilitiesAllowed && menu != null ? (
      <DropdownMenu align="end">
        <DropdownMenuTrigger>
          <Button
            variant="ghost"
            appearance="neutral"
            size={ICON_SIZE[size]}
            aria-label={menuLabel}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
    ) : null

  const divider = renderDivider ? (
    <div
      role="presentation"
      aria-hidden="true"
      className={cn(
        "w-px shrink-0 bg-[var(--c3-style-basic-border-border)]",
        DIVIDER_HEIGHT[size],
        "mx-[var(--c3-style-spacing-2)]",
      )}
    />
  ) : null

  const rowBase = "flex items-center gap-[var(--c3-style-spacing-8)]"

  // INLINE (50079:61751): left-aligned, primary → secondary → tertiary. No utilities.
  if (scenario === "inline") {
    return (
      <div data-slot="action-group" data-scenario="inline" className={cn(rowBase, className)} {...props}>
        {primaryNode}
        {secondaryNodes}
        {tertiaryNodes}
      </div>
    )
  }

  // MODAL/STICKY (50079:61700): tertiary far-left, secondary + primary far-right
  // (primary rightmost). No divider/utilities. justify-between splits the two groups;
  // when there's no tertiary, the right group stays right-aligned via ml-auto.
  // The left-pinned tertiary (a ghost button) is pulled left by its own horizontal
  // padding (TERTIARY_STICKY_OFFSET) so its LABEL — not its box — aligns with the
  // surface's left content edge (Figma `50079:61700` Ghost Button x=-12/md).
  if (scenario === "modal-sticky") {
    return (
      <div
        data-slot="action-group"
        data-scenario="modal-sticky"
        className={cn("flex items-center justify-between gap-[var(--c3-style-spacing-8)]", className)}
        {...props}
      >
        {tertiaryNodes.length > 0 ? (
          <div className={cn(rowBase, TERTIARY_STICKY_OFFSET[size])}>{tertiaryNodes}</div>
        ) : null}
        <div className={cn(rowBase, tertiary == null && "ml-auto")}>
          {secondaryNodes}
          {primaryNode}
        </div>
      </div>
    )
  }

  // HEADER (50079:61718): right-aligned; tertiary → secondary → primary │ utilities.
  return (
    <div
      data-slot="action-group"
      data-scenario="header"
      className={cn(rowBase, "justify-end", className)}
      {...props}
    >
      {tertiaryNodes}
      {secondaryNodes}
      {primaryNode}
      {divider}
      {iconActions}
      {overflow}
    </div>
  )
}

export { ActionGroup }
export type { ActionGroupProps, ActionGroupScenario, ActionGroupSize }
