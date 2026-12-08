import * as React from "react"
import { TriangleAlert } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Ion EmptyState — the centered/left-aligned "nothing here yet" block used to
 * fill an empty page, panel, or content region: an optional illustration, a
 * title + subtitle, an optional description, and an optional action slot.
 *
 * Figma set `45401:17005` defines TWO axes:
 *   Alignment: Center | Left  → `alignment`
 *   Size:      lg - Pages | md - Components → `size`
 *
 * Layout differs by BOTH axes (read from the four variant nodes):
 *   - alignment=center → column is items-center, text-center; the action slot
 *     stacks its buttons vertically (column, gap-8px, centered).
 *   - alignment=left   → column is items-start, text-start; the action slot
 *     lays actions out in a row (an inline ActionGroup), left-aligned.
 *   - size=lg (Pages)  → root gap 32px; illustration 48px; title H3-bold 20/28,
 *     subtitle H5-regular 16/24, description P2 14/20.
 *   - size=md (Components) → root gap 16px; illustration 24px; title H6-bold
 *     14/20, subtitle H6-regular 14/20, description P3 12/16.
 * Content gap (title→subtitle→description) is 8px at lg, 4px at md.
 * Root padding is 16px in every variant. The frame paints NO surface — no fill,
 * border, or shadow (Figma paints none); it is a transparent block.
 *
 * Slots (Figma non-variant props):
 *   illustration     — the Figma `Illustration` instance-swap slot. Default is a
 *                      lucide `triangle-alert` glyph, sized 48px (lg) / 24px (md).
 *   showIllustration — Figma boolean (default true).
 *   title / subtitle — the two always-present Content lines.
 *   description      — Figma `showDescription` (default false → only rendered
 *                      when a value is passed).
 *   actions          — the Figma `Action Slot` (default true). Rendered only when
 *                      passed; its layout (column vs row) follows `alignment`.
 *
 * Figma → code name map: `Alignment` → `alignment` (Center→center, Left→left);
 * `Size` (lg - Pages / md - Components) → `size` (lg / md); `showIllustration`
 * → `showIllustration`; `showDescription`/`showActionGroup` → render (or omit)
 * `description` / `actions`; the `Illustration` / `Action Slot` instance-swaps →
 * the `illustration` / `actions` slots.
 */

type EmptyStateAlignment = "center" | "left"
type EmptyStateSize = "lg" | "md"

// Root column. gap + alignment are set by the two axes; padding is a constant 16px.
const emptyStateVariants = cva(
  "flex flex-col justify-center overflow-hidden p-[var(--c3-style-spacing-16)]",
  {
    variants: {
      alignment: {
        center: "items-center text-center",
        left: "items-start text-left",
      },
      size: {
        // lg → 32px root gap; md → 16px root gap
        lg: "gap-[var(--c3-style-spacing-32)]",
        md: "gap-[var(--c3-style-spacing-16)]",
      },
    },
    defaultVariants: { alignment: "center", size: "lg" },
  },
)

// Default illustration glyph sizes (Figma: lg 48px, md 24px).
const ILLUSTRATION_SIZE: Record<EmptyStateSize, string> = {
  lg: "size-12", // 48px
  md: "size-6", // 24px
}

// Content column gap (Figma: lg 8px, md 4px).
const CONTENT_GAP: Record<EmptyStateSize, string> = {
  lg: "gap-[var(--c3-style-spacing-8)]", // 8px
  md: "gap-[var(--c3-style-spacing-4)]", // 4px
}

// Title text style per size (Figma: lg H3-bold 20/28/500, md H6-bold 14/20/600).
const TITLE_TEXT: Record<EmptyStateSize, string> = {
  lg: "text-c3-bold-heading-h3",
  md: "text-c3-bold-heading-h6",
}

// Subtitle text style per size (Figma: lg H5-regular 16/24/500, md H6-regular 14/20/500).
const SUBTITLE_TEXT: Record<EmptyStateSize, string> = {
  lg: "text-c3-regular-heading-h5",
  md: "text-c3-regular-heading-h6",
}

// Description text style per size (Figma: lg P2 14/20/400, md P3 12/16/400).
const DESCRIPTION_TEXT: Record<EmptyStateSize, string> = {
  lg: "text-c3-regular-body-p2",
  md: "text-c3-regular-body-p3",
}

type EmptyStateProps = Omit<React.ComponentProps<"div">, "title"> &
  VariantProps<typeof emptyStateVariants> & {
    /** Figma `Illustration` instance-swap slot. Default = lucide triangle-alert,
     *  sized 48px (lg) / 24px (md). Pass any node (icon, image) to replace it. */
    illustration?: React.ReactNode
    /** Figma `showIllustration` boolean. Default true. */
    showIllustration?: boolean
    /** The primary line (Content title). H3-bold (lg) / H6-bold (md), fg-primary. */
    title?: React.ReactNode
    /** The secondary line (Content subtitle). H5-regular (lg) / H6-regular (md), fg-secondary. */
    subtitle?: React.ReactNode
    /** Figma `showDescription` — optional third line (P2/P3, fg-secondary). Rendered only when passed. */
    description?: React.ReactNode
    /** Figma `Action Slot` — buttons/ActionGroup. Rendered only when passed. In
     *  `center` it stacks vertically (column, gap-8px); in `left` it lays out in a row. */
    actions?: React.ReactNode
  }

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function EmptyState({
  className,
  alignment = "center",
  size = "lg",
  illustration,
  showIllustration = true,
  title,
  subtitle,
  description,
  actions,
  ...props
}: EmptyStateProps) {
  const resolvedAlignment: EmptyStateAlignment = alignment ?? "center"
  const resolvedSize: EmptyStateSize = size ?? "lg"

  // Figma binds the illustration glyph to basic/fg/secondary (#737373) in every variant
  // (45401-17005). The color sits on the slot wrapper so a swapped icon inherits it too.
  const defaultIllustration = (
    <TriangleAlert aria-hidden="true" className={ILLUSTRATION_SIZE[resolvedSize]} strokeWidth={2} />
  )

  return (
    <div
      data-slot="empty-state"
      data-alignment={resolvedAlignment}
      data-size={resolvedSize}
      className={cn(emptyStateVariants({ alignment: resolvedAlignment, size: resolvedSize }), className)}
      {...props}
    >
      {showIllustration ? (
        <div
          data-slot="empty-state-illustration"
          className="flex shrink-0 items-center text-[color:var(--c3-style-basic-fg-secondary)]"
        >
          {illustration ?? defaultIllustration}
        </div>
      ) : null}

      <div
        data-slot="empty-state-content"
        className={cn(
          "flex w-full flex-col not-italic [word-break:break-word]",
          CONTENT_GAP[resolvedSize],
          resolvedAlignment === "center" ? "items-center" : "items-start",
        )}
      >
        {title != null ? (
          <p
            data-slot="empty-state-title"
            className={cn(
              "font-sans",
              TITLE_TEXT[resolvedSize],
              "text-[color:var(--c3-style-basic-fg-primary)]",
            )}
          >
            {title}
          </p>
        ) : null}
        {subtitle != null ? (
          <p
            data-slot="empty-state-subtitle"
            className={cn(
              // Figma Subtitle: FILL width, maxWidth 600 (all four variants of 45401-17005).
              "w-full max-w-[600px] font-sans",
              SUBTITLE_TEXT[resolvedSize],
              "text-[color:var(--c3-style-basic-fg-secondary)]",
            )}
          >
            {subtitle}
          </p>
        ) : null}
        {description != null ? (
          <p
            data-slot="empty-state-description"
            className={cn(
              "max-w-[600px] font-sans",
              DESCRIPTION_TEXT[resolvedSize],
              "text-[color:var(--c3-style-basic-fg-secondary)]",
            )}
          >
            {description}
          </p>
        ) : null}
      </div>

      {actions != null ? (
        <div
          data-slot="empty-state-actions"
          className={cn(
            "flex shrink-0 gap-[var(--c3-style-spacing-8)]",
            // center → vertical stack, centered; left → horizontal row (inline ActionGroup).
            resolvedAlignment === "center" ? "flex-col items-center" : "flex-row items-start",
          )}
        >
          {actions}
        </div>
      ) : null}
    </div>
  )
}

export { EmptyState }
export type { EmptyStateProps, EmptyStateAlignment, EmptyStateSize }
