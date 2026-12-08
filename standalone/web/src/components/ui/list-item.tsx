import * as React from "react"

import { cn } from "@/lib/utils"
import { ListHeader, type ListHeaderOrientation } from "@/components/ui/list-header"
import { ListItemGroupContext } from "@/components/ui/list-item-group-context"

/**
 * c3 List Item — one row of a list (Figma set 48914-90005).
 *
 * A List Item is a leading affordance (an avatar OR a small icon) + an embedded
 * <ListHeader> (the label/value core) + trailing affordances (badges, right
 * text, a ghost-icon action, and/or a selection indicator), over an optional
 * bottom border, and it can paint a hover or selected overlay.
 *
 * Emphasis follows Figma's TWO independent axes, forwarded to the embedded
 * ListHeader: `labelEmphasis` (P3 secondary -> L3 primary) and `valueEmphasis`
 * (value color primary <-> secondary). All text is 12px (P3/L3) — never 14px.
 *
 * Spacing is Figma's Top Align + Horizontal/Vertical Spacing axes:
 *   topAlign  — Figma `Top Align`. false (default, `Top Align=off`) -> items-center;
 *               true (`Top Align=on`) -> items-start. Verified on set 48914:90005:
 *               off 48914:92326 centers actions/badges/selection (y=10/22/16 in a
 *               52px row); on 48914:94236 pins them all to the top padding (y=8).
 *   hSpacing  — Figma `Horizontal Spacing`. 0 | 4 | 8 | 12 | 16 -> inline padding.
 *   vSpacing  — Figma `Vertical Spacing`. 0 | 4 | 8 | 12 | 16 -> block padding.
 * (A ListItemGroup preset supplies these + emphasis via context; explicit props win.)
 *
 * Adornments are slots (matches Header): pass an <Avatar/> (`avatar`), a lucide
 * glyph (`leftIcon`), a <Badge/> (`badges`), a ghost <Button/> (`actions`, alias
 * `rightAction`), or a <Checkbox/>/<Radio/>/check glyph (`selectionIndicator`).
 *
 * States: `hover` and `selected` paint a full-bleed overlay (Figma Hover /
 * Select rectangles, inset:0) using basic-bg-hover / basic-bg-selected.
 * `selected` is also announced: aria-selected on a selectable role, else
 * aria-current="true".
 *
 * Pure Tailwind + text-c3-* utilities; no SCSS. Role-layer --c3-style-* tokens only.
 */

// 24 is not a library-variant step: it's the per-instance padding override the
// Pages Column Comparison screen (520-28779) applies to its value List Items
// (instance pt/pb 24 over a main component of 0/12). Added so the screen can
// express it without a className hack (approved 2026-10-02).
type ListSpacing = 0 | 4 | 8 | 12 | 16 | 24

const SPACING_CLASS_Y: Record<ListSpacing, string> = {
  0: "py-0",
  4: "py-1",
  8: "py-2",
  12: "py-3",
  16: "py-4",
  24: "py-6",
}
const SPACING_CLASS_X: Record<ListSpacing, string> = {
  0: "px-0",
  4: "px-1",
  8: "px-2",
  12: "px-3",
  16: "px-4",
  24: "px-6",
}

// Roles on which aria-selected is valid (WAI-ARIA 1.2).
const SELECTABLE_ROLES = new Set(["option", "row", "gridcell", "tab", "treeitem", "columnheader", "rowheader"])

type ListItemProps = React.ComponentProps<"div"> & {
  label: React.ReactNode
  value?: React.ReactNode
  secondaryValue?: React.ReactNode
  /** Forwarded to ListHeader. Figma `Label Emphasis`. Default false. */
  labelEmphasis?: boolean
  /** Forwarded to ListHeader. Figma `Value Emphasis`. Default true. */
  valueEmphasis?: boolean
  /** Forwarded to ListHeader. Figma `Horizontal`. Default "stacked". */
  orientation?: ListHeaderOrientation
  /** Render the value as an Ion Link (sm) — forwarded to ListHeader. */
  link?: boolean
  /** The link value's destination (with `link`) — forwarded to ListHeader `href`. */
  href?: string
  /** Leading glyph inside the `link` value (the nested Link's Figma `Left icon`) — forwarded to ListHeader. */
  linkLeadingIcon?: React.ReactNode
  /** The nested Link's Figma `style` — `accent` (default) | `primary`; forwarded to ListHeader. */
  linkVariant?: "accent" | "primary"
  /** Render the value as a soft Badge — forwarded to ListHeader. */
  badgeValue?: boolean
  /** Leading avatar slot (Figma `leftAvatar`, 32px). Pass an <Avatar/>. */
  avatar?: React.ReactNode
  /** Leading 16px icon slot (Figma `leftIcon`). Pass a lucide glyph. */
  leftIcon?: React.ReactNode
  /** Trailing badges slot (Figma `rightBadges`). Pass a <Badge/>. */
  badges?: React.ReactNode
  /** Trailing right-aligned text (Figma `Right Text`). */
  rightText?: React.ReactNode
  /** Trailing action slot (Figma `actions`). Pass a ghost icon <Button/>. */
  actions?: React.ReactNode
  /** Alias for `actions` (back-compat with the prior API). */
  rightAction?: React.ReactNode
  /** Trailing selection indicator slot. Pass a <Checkbox/>, <Radio/>, or a check glyph. */
  selectionIndicator?: React.ReactNode
  /** Figma `bottomBorder`. A 1px basic-border-border bottom rule. Default false. */
  hasBorder?: boolean
  /** Figma `Top Align`. false (default, `Top Align=off`) -> items-center; true (`Top Align=on`) -> items-start. */
  topAlign?: boolean
  /** Figma `Vertical Spacing` (block padding). Default 12. */
  vSpacing?: ListSpacing
  /** Figma `Horizontal Spacing` (inline padding). Default 0. */
  hSpacing?: ListSpacing
  /** Figma Hover overlay. */
  hover?: boolean
  /** Figma Select overlay. Also exposed to assistive tech: `aria-selected` when the
   *  row has a selectable `role` (`option` / `row` / `gridcell` / `tab` / `treeitem` /
   *  `columnheader` / `rowheader`; the consumer owns the matching `listbox` / `grid` container), otherwise
   *  `aria-current="true"`. An explicit `aria-selected` / `aria-current` wins. */
  selected?: boolean
  /** Forwarded to ListHeader `labelClassName` — the swappable Figma `Label Text`
   *  typography slot (escape hatch; prefer `labelEmphasis`). */
  labelClassName?: string
  /** Forwarded to ListHeader `valueClassName` — the swappable Figma value
   *  typography slot, e.g. `text-c3-regular-label-l2` when a screen overrides the
   *  value to L2 (Pages Comparison KPI cards). Plain-text values only. */
  valueClassName?: string
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function ListItem({
  className,
  label,
  value,
  secondaryValue,
  labelEmphasis: labelEmphasisProp,
  valueEmphasis: valueEmphasisProp,
  orientation: orientationProp,
  link,
  href,
  linkLeadingIcon,
  linkVariant,
  badgeValue,
  avatar,
  leftIcon,
  badges,
  rightText,
  actions,
  rightAction,
  selectionIndicator,
  hasBorder: hasBorderProp,
  topAlign: topAlignProp,
  vSpacing: vSpacingProp,
  hSpacing: hSpacingProp,
  hover = false,
  selected = false,
  labelClassName,
  valueClassName,
  ...props
}: ListItemProps) {
  // Group context supplies defaults; explicit props override.
  const group = React.useContext(ListItemGroupContext)
  const labelEmphasis = labelEmphasisProp ?? group?.labelEmphasis ?? false
  const valueEmphasis = valueEmphasisProp ?? group?.valueEmphasis ?? true
  const orientation = orientationProp ?? group?.orientation ?? "stacked"
  const hasBorder = hasBorderProp ?? group?.hasBorder ?? false
  const topAlign = topAlignProp ?? group?.topAlign ?? false
  const vSpacing = vSpacingProp ?? group?.vSpacing ?? 12
  const hSpacing = hSpacingProp ?? group?.hSpacing ?? 0

  const rightActionNode = actions ?? rightAction

  // `selected` is state, not just paint. aria-selected is only valid on these roles;
  // a plain row (no role) exposes it as aria-current="true" instead. Set before the
  // props spread so a consumer's explicit aria-selected / aria-current wins.
  const selectableRole = props.role != null && SELECTABLE_ROLES.has(props.role)
  const selectionAria = selectableRole
    ? { "aria-selected": selected }
    : selected
      ? { "aria-current": true as const }
      : null

  return (
    <div
      data-slot="list-item"
      data-orientation={orientation}
      data-top-align={topAlign ? "" : undefined}
      data-hover={hover ? "" : undefined}
      data-selected={selected ? "" : undefined}
      {...selectionAria}
      className={cn(
        "relative flex w-full gap-2",
        topAlign ? "items-start" : "items-center",
        SPACING_CLASS_Y[vSpacing],
        SPACING_CLASS_X[hSpacing],
        className,
      )}
      {...props}
    >
      {/* State overlays — full-bleed, behind content (Figma Hover / Select rects, inset:0). */}
      {hover ? (
        <span
          aria-hidden="true"
          data-slot="list-item-hover"
          className="pointer-events-none absolute inset-0 bg-[var(--c3-style-basic-bg-hover)]"
        />
      ) : null}
      {selected ? (
        <span
          aria-hidden="true"
          data-slot="list-item-selected"
          className="pointer-events-none absolute inset-0 bg-[var(--c3-style-basic-bg-selected)]"
        />
      ) : null}

      {/*
        Bottom border (Figma `Border`, node ...;48914:92659). Positioned 1px BELOW
        the row box (`-bottom-px`), NOT an inset `border-b`. This matches Figma: every
        row — including the last — carries a border, but the parent ListItemGroup's
        `overflow-hidden` clips the final row's rule (Figma group is `Clip content`),
        so it never shows. An inset border would stay inside the last row and remain
        visible, which is drift.
      */}
      {hasBorder ? (
        <span
          aria-hidden="true"
          data-slot="list-item-border"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-[var(--c3-style-basic-border-border)]"
        />
      ) : null}

      {/* Leading affordance: avatar (32px) or a 16px icon. */}
      {avatar ? (
        <span data-slot="list-item-avatar" className="relative z-[1] flex shrink-0 items-center">
          {avatar}
        </span>
      ) : null}
      {!avatar && leftIcon ? (
        <span
          data-slot="list-item-left-icon"
          className="relative z-[1] inline-flex size-4 shrink-0 items-center justify-center text-[var(--c3-style-basic-fg-secondary)] [&_svg]:size-4"
        >
          {leftIcon}
        </span>
      ) : null}

      {/* The label/value core. */}
      <ListHeader
        className="relative z-[1] flex-1"
        label={label}
        value={value}
        secondaryValue={secondaryValue}
        labelEmphasis={labelEmphasis}
        valueEmphasis={valueEmphasis}
        orientation={orientation}
        link={link}
        href={href}
        linkLeadingIcon={linkLeadingIcon}
        linkVariant={linkVariant}
        badges={badgeValue}
        labelClassName={labelClassName}
        valueClassName={valueClassName}
      />

      {/* Trailing affordances. */}
      {badges ? (
        <span
          data-slot="list-item-badges"
          className="relative z-[1] flex shrink-0 items-center justify-end gap-1"
        >
          {badges}
        </span>
      ) : null}
      {rightText != null ? (
        <span
          data-slot="list-item-right-text"
          className="relative z-[1] shrink-0 self-stretch text-c3-regular-body-p3 text-right text-[var(--c3-style-basic-fg-secondary)]"
        >
          {rightText}
        </span>
      ) : null}
      {rightActionNode ? (
        <span
          data-slot="list-item-actions"
          className="relative z-[1] flex shrink-0 items-center justify-end"
        >
          {rightActionNode}
        </span>
      ) : null}
      {selectionIndicator ? (
        <span
          data-slot="list-item-selection"
          className="relative z-[1] flex shrink-0 items-center"
        >
          {selectionIndicator}
        </span>
      ) : null}
    </div>
  )
}

export { ListItem }
export type { ListItemProps, ListSpacing }
