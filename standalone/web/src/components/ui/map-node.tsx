import * as React from "react"
import { cva } from "class-variance-authority"
import { Plane } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge, Indicator } from "./badge"

/**
 * c3 Map Node — a marker drawn at a point on a map (Figma set "Map Node"
 * 46034-13355, C3-Ion-Library---9.x).
 *
 * Figma (read 2026-10-12): axes Variant {Default, Icon Only, Icon + Number,
 * Number Only, Custom, Federal} × Selected {no, yes} — the full 6 × 2 product.
 * Non-variant props: Indicator (boolean, default false), Label (boolean, default
 * true), Icon (instance swap, default Lucide Icons/plane), Entity Slot (slot,
 * Custom only).
 *
 * Geometry (every value read from the variant symbols):
 *   Default / Number Only / Custom / Icon Only — 36×36 frame, rounded-full, px 8.
 *   Federal — 52×52 frame, rounded-full, px 8.
 *   Icon + Number — hug frame, padding 4, gap 2, radius 6 (47×24 with "123").
 *   BG — chart/chart-1 fill + 2px OUTSIDE basic/border/border stroke; fills the
 *     frame (32 + 2·2 = 36; 43×20 + 2·2 = 47×24, radius 4 + 2 = 6). Hidden in
 *     Custom and Icon Only.
 *   Federal Outer Ring — chart/chart-2 + 2px border/border, fills 52; its BG
 *     (chart-1) is the 36px circle inset 8.
 *   Icon — 20px (16px in Icon + Number), basic/fg/inverse; Icon Only paints it
 *     deco/purple/fg with no BG.
 *   Number ("123") — C3 Regular/Label/L3, basic/fg/inverse.
 *   Selected — 2px OUTSIDE basic/border/accent stroke on the frame (Default,
 *     Number Only, Icon + Number, Federal only; Custom + Icon Only draw none) AND
 *     a 1px INSIDE basic/border/accent stroke on the label.
 *   Label — Soft Badge Primary · sm · Square, hung 4px under the frame (0px for
 *     Icon Only), centered.
 *   Indicator — Indicator Frame Type=Dot (8px basic/fg/accent dot) on the
 *     marker's top-right; offsets measured per variant (see INDICATOR_POSITION).
 *   Effect — Shadow/default/lg on the frame → --c3-style-shadow-default-lg on the
 *     painted shapes (BG / Outer Ring and the label).
 *
 * CODE-ONLY EXTENSION (approved by user 2026-10-12): `fillColor` recolors the
 * chart-1 paint (BG fill; the Icon Only icon) so a map can encode a category or
 * status per node. Figma has no color property — every symbol is chart-1. Pass a
 * role token (`var(--c3-style-chart-*)`). Federal's chart-2 Outer Ring is unchanged.
 */

type MapNodeVariant =
  | "default"
  | "icon-only"
  | "icon-number"
  | "number-only"
  | "custom"
  | "federal"

const mapNodeVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center",
  {
    variants: {
      variant: {
        default: "size-9 rounded-[var(--c3-style-border-radius-rounded)] px-[var(--c3-style-spacing-8)]",
        "number-only": "size-9 rounded-[var(--c3-style-border-radius-rounded)] px-[var(--c3-style-spacing-8)]",
        custom: "size-9 rounded-[var(--c3-style-border-radius-rounded)] px-[var(--c3-style-spacing-8)]",
        "icon-only": "size-9 rounded-[var(--c3-style-border-radius-rounded)] px-[var(--c3-style-spacing-8)]",
        federal: "size-13 rounded-[var(--c3-style-border-radius-rounded)] px-[var(--c3-style-spacing-8)]",
        "icon-number":
          "gap-[var(--c3-style-spacing-2)] rounded-[var(--c3-style-border-radius-6)] p-[var(--c3-style-spacing-4)]",
      },
      // Figma frame stroke: 2px OUTSIDE → an outline at offset 0 (follows the radius).
      ring: {
        true: "outline-2 outline-offset-0 outline-solid outline-[var(--c3-style-basic-border-accent)]",
        false: "",
      },
    },
    defaultVariants: { variant: "default", ring: false },
  }
)

/** Variants whose Selected=yes symbol draws the 2px accent frame stroke. */
const RING_VARIANTS: ReadonlySet<MapNodeVariant> = new Set([
  "default",
  "number-only",
  "icon-number",
  "federal",
])

/** Variants that render the Icon instance-swap slot. */
const ICON_VARIANTS: ReadonlySet<MapNodeVariant> = new Set([
  "default",
  "icon-only",
  "icon-number",
  "federal",
])

/** Variants that render the number text. */
const COUNT_VARIANTS: ReadonlySet<MapNodeVariant> = new Set(["number-only", "icon-number"])

/**
 * Indicator dot (8px) top-left offsets measured from each variant's Indicator
 * Frame bounding box (dot = frame right 2 / top 2):
 *   36px circles — frame (21.51, −1.49) → dot (26.5, 0.5) → right 1.5, top 0.5
 *   Federal 52   — frame (33.88, 1.96)  → dot (38.9, 4)   → right 5,   top 4
 *   Icon + Number — frame (36, −4)      → dot (41, −2)    → right −2,  top −2
 *   Icon Only    — frame (21, 0)        → dot (26, 2)     → right 2,   top 2
 */
const INDICATOR_POSITION: Record<MapNodeVariant, string> = {
  default: "top-[0.5px] right-[1.5px]",
  "number-only": "top-[0.5px] right-[1.5px]",
  custom: "top-[0.5px] right-[1.5px]",
  federal: "top-[4px] right-[5px]",
  "icon-number": "top-[-2px] right-[-2px]",
  "icon-only": "top-[2px] right-[2px]",
}

const BG_CLASS =
  "absolute border-2 border-[var(--c3-style-basic-border-border)] bg-clip-padding"

/** chart/chart-1 BG fill, overridable per node via `fillColor` (→ --map-node-fill). */
const FILL_CLASS = "bg-[var(--map-node-fill,var(--c3-style-chart-chart-1))]"

type MapNodeProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Figma `Variant`. Default `"default"`. */
  variant?: MapNodeVariant
  /** Figma `Selected`. Default `false`. */
  selected?: boolean
  /** Figma `Indicator` — the accent dot on the marker's top-right. Default `false`. */
  indicator?: boolean
  /**
   * Figma `Label` (boolean) + its Soft Badge text. Rendered under the marker when
   * provided; omit to hide (Label=false).
   */
  label?: React.ReactNode
  /**
   * Figma `Icon` instance swap. Default `<Plane />` (Lucide Icons/plane, the Figma
   * default). Used by default / icon-only / icon-number / federal; ignored otherwise.
   */
  icon?: React.ReactNode
  /** The number text (Figma "123"). Used by number-only / icon-number; ignored otherwise. */
  count?: React.ReactNode
  /** Figma `Entity Slot` — the marker content for `variant="custom"`; ignored otherwise. */
  children?: React.ReactNode
  /**
   * CODE-ONLY (no Figma property). Replaces the chart-1 paint — the BG fill, and
   * the icon color for `icon-only` — e.g. to color nodes by status. Pass a role
   * token: `"var(--c3-style-chart-success)"`. Default: chart-1 (the Figma value).
   */
  fillColor?: string
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function MapNode({
  className,
  variant = "default",
  selected = false,
  indicator = false,
  label,
  icon,
  count,
  children,
  fillColor,
  style,
  ...props
}: MapNodeProps) {
  const showIcon = ICON_VARIANTS.has(variant)
  const showCount = COUNT_VARIANTS.has(variant)
  const hasLabel = label !== undefined && label !== null && label !== false

  return (
    <div
      data-slot="map-node"
      data-variant={variant}
      data-selected={selected || undefined}
      style={fillColor ? ({ "--map-node-fill": fillColor, ...style } as React.CSSProperties) : style}
      className={cn(
        mapNodeVariants({ variant, ring: selected && RING_VARIANTS.has(variant) }),
        variant === "icon-only"
          ? "text-[var(--map-node-fill,var(--c3-style-deco-purple-fg))]"
          : "text-[var(--c3-style-basic-fg-inverse)]",
        className,
      )}
      {...props}
    >
      {/* Shapes — BG (and Federal's Outer Ring). Custom + Icon Only hide BG. */}
      {variant === "federal" ? (
        <>
          <span
            data-slot="map-node-ring"
            aria-hidden="true"
            className={cn(
              BG_CLASS,
              "inset-0 rounded-[var(--c3-style-border-radius-rounded)] bg-[var(--c3-style-chart-chart-2)] shadow-[var(--c3-style-shadow-default-lg)]",
            )}
          />
          <span
            data-slot="map-node-bg"
            aria-hidden="true"
            className={cn(
              BG_CLASS,
              FILL_CLASS,
              "inset-[var(--c3-style-spacing-8)] rounded-[var(--c3-style-border-radius-rounded)]",
            )}
          />
        </>
      ) : variant === "default" || variant === "number-only" || variant === "icon-number" ? (
        <span
          data-slot="map-node-bg"
          aria-hidden="true"
          className={cn(
            BG_CLASS,
            FILL_CLASS,
            "inset-0 shadow-[var(--c3-style-shadow-default-lg)]",
            variant === "icon-number"
              ? "rounded-[var(--c3-style-border-radius-6)]"
              : "rounded-[var(--c3-style-border-radius-rounded)]",
          )}
        />
      ) : null}

      {showIcon && (
        <span
          data-slot="map-node-icon"
          aria-hidden="true"
          className={cn(
            "relative inline-flex shrink-0 items-center justify-center [&_svg]:size-full",
            variant === "icon-number" ? "size-4" : "size-5",
          )}
        >
          {icon ?? <Plane />}
        </span>
      )}

      {showCount && (
        <span
          data-slot="map-node-count"
          className="relative shrink-0 whitespace-nowrap font-sans text-c3-regular-label-l3"
        >
          {count}
        </span>
      )}

      {variant === "custom" && (
        <div
          data-slot="map-node-entity"
          className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-center"
        >
          {children}
        </div>
      )}

      {indicator && (
        <span
          data-slot="map-node-indicator"
          aria-hidden="true"
          className={cn("absolute inline-flex", INDICATOR_POSITION[variant])}
        >
          <Indicator appearance="accent" />
        </span>
      )}

      {hasLabel && (
        // Wrapper owns the absolute position — badge.scss sets `.badge { position:
        // relative }` (unlayered), which would beat a Tailwind `absolute` on the Badge.
        <span
          data-slot="map-node-label"
          className={cn(
            "absolute left-1/2 inline-flex -translate-x-1/2",
            variant === "icon-only"
              ? "top-full"
              : "top-[calc(100%+var(--c3-style-spacing-4))]",
          )}
        >
          <Badge
            variant="soft"
            appearance="primary"
            size="sm"
            shape="square"
            className={cn(
              "shadow-[var(--c3-style-shadow-default-lg)]",
              // Selected: 1px INSIDE basic/border/accent stroke on the Soft Badge.
              selected &&
                "outline-1 -outline-offset-1 outline-solid outline-[var(--c3-style-basic-border-accent)]",
            )}
          >
            {label}
          </Badge>
        </span>
      )}
    </div>
  )
}

export { MapNode }
export type { MapNodeProps, MapNodeVariant }
