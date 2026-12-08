import * as React from "react"

import { cn } from "@/lib/utils"
import { Link } from "@/components/ui/link"
import { Badge } from "@/components/ui/badge"
import {
  listHeaderLabelClass,
  listHeaderValueClass,
} from "./list-header-classes"

/**
 * c3 List Header — the label/value core of a list row (Figma set 48910-87231).
 *
 * It is the shared building block that <ListItem> and, via ListItem, the
 * <ListItemGroup> embed: a Label row over a Values block. It is also a
 * standalone stat/definition primitive (label over value) in its own right.
 *
 * Emphasis is TWO INDEPENDENT axes, exactly as Figma models them — not one
 * 3-way prop:
 *   labelEmphasis  (Figma `Label Emphasis`)  no  → P3 12/16 regular, fg-secondary
 *                                            yes → L3 12/12 medium, fg-primary + py-0.5
 *   valueEmphasis  (Figma `Value Emphasis`)  yes → value fg-primary (default)
 *                                            no  → value fg-secondary
 * `valueEmphasis` changes only the value COLOR — never its size/weight. The
 * library List Header renders list text at 12px (P3 / L3); a screen can still
 * swap the Label/Value typography slot (e.g. a KPI value at L2 14px) — use
 * `labelClassName` / `valueClassName` for those node-level overrides.
 *
 * Value modes (mutually exclusive, from the Figma `Link` / `Badges` axes):
 *   default → plain P3 value text
 *   link    → an Ion <Link size="sm"> (L3 12/12, fg-accent)
 *   badges  → a soft <Badge> (L3 label on bg-secondary)
 *
 * Orientation (Figma `Horizontal`):
 *   "stacked" (default, Figma `Horizontal=no`) — label over value
 *   "right"   (Figma `Horizontal=yes - right align`) — label left, value right on one row
 *   "left"    (Figma `Horizontal=yes - left align`)  — label left, value left on one row;
 *             a 3-column grid (label 1 col, values span 2, gap-x 8) per main 2417:36890
 *
 * Label affordances: `labelRequired` (a danger `*`), `labelInfoIcon` (a 12px
 * trailing slot). `showLabel`/`showValue`/`showSecondaryValue` derive from
 * whether the corresponding prop is provided.
 *
 * Pure Tailwind + text-c3-* utilities; no SCSS. Tokens are role-layer
 * --c3-style-* only.
 */

type ListHeaderOrientation = "stacked" | "right" | "left"

type ListHeaderProps = React.ComponentProps<"div"> & {
  label: React.ReactNode
  value?: React.ReactNode
  secondaryValue?: React.ReactNode
  /** Figma `Label Emphasis`. false → P3/secondary; true → L3/primary. Default false. */
  labelEmphasis?: boolean
  /** Figma `Value Emphasis`. true → value fg-primary; false → fg-secondary. Default true. */
  valueEmphasis?: boolean
  /** Figma `Horizontal`. "stacked" (no), "right" (yes-right), "left" (yes-left). Default "stacked". */
  orientation?: ListHeaderOrientation
  /** Render the value as an Ion Link (sm). Mutually exclusive with `badges`. */
  link?: boolean
  /** Render the value as a soft Badge. Mutually exclusive with `link`. */
  badges?: boolean
  /** Trailing accent for the badge/link value slot; href for the link mode. */
  href?: string
  /**
   * Leading glyph inside the `link` value — the nested Link's own Figma
   * `Left icon` boolean (Link set 44950:5445; 12px at sm). E.g. File Changes'
   * file popover draws `Lucide file` before each file name (52844:52613).
   * No-op without `link`.
   */
  linkLeadingIcon?: React.ReactNode
  /**
   * The nested Link's Figma `style` (Link set 44950:5445): `accent` (default,
   * fg-accent — List Header's own Link) | `primary` (fg-primary, when an
   * embedder swaps the instance, e.g. File Changes rows 45389:5168). No-op
   * without `link`.
   */
  linkVariant?: "accent" | "primary"
  /** Figma required `*` after the label (fg-danger). */
  labelRequired?: boolean
  /** Figma 12px trailing info slot on the label row. Pass a lucide glyph. */
  labelInfoIcon?: React.ReactNode
  /**
   * Escape hatch for the label text style/color. Figma models `Label Text` as an
   * instance-swappable typography slot, so an embedder can override it (e.g.
   * MetricTile uses L3-secondary). Merged AFTER the emphasis-derived label class,
   * so it wins on conflicting utilities (tailwind-merge). Prefer `labelEmphasis`
   * for the two standard modes; use this only for a documented embedder override.
   */
  labelClassName?: string
  /**
   * Escape hatch for the plain value text style. Figma models the value as a
   * swappable `List/TextTypography` slot (P3 by default, but H4 in MetricTile).
   * Merged AFTER the P3 base, so it wins (tailwind-merge). No-op for the `link`
   * and `badges` value modes (those own their type).
   */
  valueClassName?: string
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function ListHeader({
  className,
  label,
  value,
  secondaryValue,
  labelEmphasis = false,
  valueEmphasis = true,
  orientation = "stacked",
  link = false,
  badges = false,
  href,
  linkLeadingIcon,
  linkVariant = "accent",
  labelRequired = false,
  labelInfoIcon,
  labelClassName,
  valueClassName,
  ...props
}: ListHeaderProps) {
  const showLabel = label != null
  const showValue = value != null || link || badges
  const showSecondary = secondaryValue != null

  // Label typography: P3 secondary by default; L3 medium primary + py-0.5 when emphasized.
  // labelClassName is an embedder escape hatch (Figma's swappable Label Text), merged last.
  const labelText = cn(listHeaderLabelClass(labelEmphasis), labelClassName)
  const horizontal = orientation !== "stacked"

  // Text overflow (references/agents/text-overflow.md): in a horizontal row the
  // label and value share one line, so each truncates to one line instead of
  // wrapping into the trailing badges/actions. Only the label gives way in a
  // `right` row: the values column doesn't shrink (capped at the row width), so
  // a short value ("1 available", "v1.0") stays whole beside a long label and
  // only a value wider than the whole row truncates.
  const labelBlock = showLabel ? (
    <div
      data-slot="list-header-label"
      className={cn(
        "flex items-center gap-0.5",
        horizontal ? "min-w-0 flex-[0_1_auto]" : "shrink-0",
      )}
    >
      <span
        data-slot="list-header-label-text"
        className={cn(horizontal ? "min-w-0 truncate" : "inline-flex items-center", labelText)}
      >
        {label}
      </span>
      {labelRequired ? (
        <span
          aria-hidden="true"
          className="text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-danger)]"
        >
          *
        </span>
      ) : null}
      {labelInfoIcon ? (
        <span className="inline-flex size-3 shrink-0 items-center justify-center text-[var(--c3-style-basic-fg-secondary)] [&_svg]:size-3">
          {labelInfoIcon}
        </span>
      ) : null}
    </div>
  ) : null

  // The primary value node — plain text, a Link, or a soft Badge.
  let valueNode: React.ReactNode = null
  if (showValue) {
    if (link) {
      valueNode = (
        <Link size="sm" variant={linkVariant} href={href} leadingIcon={linkLeadingIcon} data-slot="list-header-link">
          {value}
        </Link>
      )
    } else if (badges) {
      valueNode = (
        <Badge variant="soft" appearance="neutral" data-slot="list-header-badge">
          {value}
        </Badge>
      )
    } else {
      valueNode = (
        <span
          data-slot="list-header-value-text"
          className={cn("min-w-px flex-1", horizontal && "truncate", listHeaderValueClass(valueEmphasis), valueClassName)}
        >
          {value}
        </span>
      )
    }
  }

  // Figma `Horizontal=yes - left align` (library main 2417:36890) is a GRID, not a
  // flex row: 3 equal columns, column-gap 8 / row-gap 4, Label spans 1 column and
  // Values span 2 — so the value column starts at the same x on every row.
  const leftGrid = orientation === "left"
  const valuesAlign = orientation === "right" ? "items-end text-right" : "items-start"

  const valuesBlock = showValue || showSecondary ? (
    <div
      data-slot="list-header-values"
      className={cn(
        "flex min-w-px flex-col gap-1",
        // In a horizontal row the values column grows (right) or spans 2 grid
        // columns (left), and aligns per orientation.
        horizontal ? cn(leftGrid ? "col-span-2" : "min-w-0 max-w-full flex-[1_0_auto]", valuesAlign) : "w-full items-start",
        // Figma `Link=yes` horizontal variants (48910:87568, 51437:8322, 48910:87575): the
        // Values frame has pt spacing-05 (2px), centering the 12px L3 link on the 16px P3
        // label line. Text and badge values are 16px tall and get no pad.
        horizontal && link && "pt-0.5",
      )}
    >
      {valueNode ? (
        <div
          className={cn(
            "flex w-full items-center",
            orientation === "right" && "justify-end",
          )}
        >
          {valueNode}
        </div>
      ) : null}
      {showSecondary ? (
        <span
          data-slot="list-header-secondary"
          className={cn(
            "text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]",
            orientation === "right" && "text-right",
          )}
        >
          {secondaryValue}
        </span>
      ) : null}
    </div>
  ) : null

  return (
    <div
      data-slot="list-header"
      data-orientation={orientation}
      data-label-emphasis={labelEmphasis ? "" : undefined}
      data-value-emphasis={valueEmphasis ? "" : undefined}
      className={cn(
        leftGrid
          ? "grid min-w-px grid-cols-3 items-start gap-x-2 gap-y-1"
          : cn("flex min-w-px gap-1", horizontal ? "flex-row items-start" : "flex-col"),
        className,
      )}
      {...props}
    >
      {labelBlock}
      {valuesBlock}
    </div>
  )
}

export { ListHeader }
export type { ListHeaderProps, ListHeaderOrientation }
