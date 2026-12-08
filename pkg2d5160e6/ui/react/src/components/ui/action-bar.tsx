import * as React from "react"
import { ArrowLeft, Pencil } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import "./action-bar.scss"

/**
 * c3 ActionBar — verified against Figma node 44577-1688 ("Action Bar / Action
 * Bar Base"), title subcomponent 46187-26377 ("Action Bar Title").
 *
 * A full-width sticky bar that sits at the top of a page/panel surface. It is a
 * three-column grid — left (title + left-actions), center, right — over a
 * bottom hairline. This is the bar the Page Layout "Compact Bar" header embeds.
 *
 * The Figma set has two axes: Has Title {Yes,No} and Type {Default, C3 Code}.
 * This component builds the `Default` type (48px tall). Each column is a slot
 * and collapses when empty, so the same bar serves title-only, tabs-only, or
 * actions-only layouts.
 *
 * Compose real library components into the slots — <Tabs> for `centerActions`,
 * <ActionGroup> for `rightActions`, a <SearchInput>/<Select> for `leftActions`.
 * Color lives in action-bar.scss; Tailwind here owns layout + typography.
 */

// ─── Action Bar Title ────────────────────────────────────────────────────────

type ActionBarTitleOrientation = "in-line" | "stacked"

type ActionBarTitleProps = Omit<React.ComponentProps<"div">, "title"> & {
  title: React.ReactNode
  subtitle?: React.ReactNode
  /** in-line: title + subtitle side by side (H5). stacked: title over subtitle (H6). */
  orientation?: ActionBarTitleOrientation
  /** Render a leading back button (Figma "Show Back Button"). */
  onBack?: () => void
  backLabel?: string
  /** Optional leading icon/visual before the title (Figma "Show Leading Visuals"). */
  leadingVisual?: React.ReactNode
  /** Trailing slot after the title — typically a <Badge> (Figma "Trailing Visuals"). */
  trailing?: React.ReactNode
  /** Show an edit (pencil) affordance after the title (Figma "Editable Title"). */
  editable?: boolean
  onEdit?: () => void
}

function ActionBarTitle({
  className,
  title,
  subtitle,
  orientation = "in-line",
  onBack,
  backLabel = "Back",
  leadingVisual,
  trailing,
  editable = false,
  onEdit,
  ...props
}: ActionBarTitleProps) {
  const stacked = orientation === "stacked"

  const titleEl = (
    <span
      className={cn(
        "action-bar-title__title min-w-0 max-w-[320px] truncate",
        stacked ? "text-c3-bold-heading-h6" : "text-c3-bold-heading-h5",
      )}
    >
      {title}
    </span>
  )

  const editEl = editable ? (
    <button
      type="button"
      aria-label="Edit title"
      onClick={onEdit}
      className="action-bar-title__edit inline-flex shrink-0 items-center [&_svg]:size-3"
    >
      <Pencil />
    </button>
  ) : null

  const trailingEl = trailing ? (
    <span className="action-bar-title__trailing inline-flex shrink-0 items-center gap-[var(--c3-style-spacing-4)]">
      {trailing}
    </span>
  ) : null

  const subtitleEl = subtitle ? (
    <span
      className={cn(
        "action-bar-title__subtitle min-w-0 truncate",
        stacked ? "max-w-none text-c3-regular-body-p3" : "max-w-[200px] text-c3-regular-body-p2",
      )}
    >
      {subtitle}
    </span>
  ) : null

  return (
    <div
      data-slot="action-bar-title"
      data-orientation={orientation}
      className={cn(
        "action-bar-title flex min-w-0 items-center gap-[var(--c3-style-spacing-8)]",
        className,
      )}
      {...props}
    >
      {onBack ? (
        <Button
          variant="ghost"
          appearance="neutral"
          size="icon-sm"
          aria-label={backLabel}
          onClick={onBack}
          className="action-bar-title__back -ml-[var(--c3-style-spacing-8)] shrink-0"
        >
          <ArrowLeft />
        </Button>
      ) : null}

      {leadingVisual ? (
        <span className="action-bar-title__leading inline-flex shrink-0 items-center [&_svg]:size-4">
          {leadingVisual}
        </span>
      ) : null}

      <div
        className={cn(
          "action-bar-title__header flex min-w-0",
          stacked ? "flex-col items-start" : "items-center gap-[var(--c3-style-spacing-8)]",
        )}
      >
        <div className="action-bar-title__row flex min-w-0 items-center gap-[var(--c3-style-spacing-8)]">
          {titleEl}
          {editEl}
          {stacked ? trailingEl : null}
        </div>
        {subtitleEl}
      </div>

      {!stacked ? trailingEl : null}
    </div>
  )
}

// ─── Action Bar ──────────────────────────────────────────────────────────────

type ActionBarProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Left column — a title block. Pass an <ActionBarTitle> (or any node). */
  title?: React.ReactNode
  /** Left column — content after the title (search/select). Rendered beside `title`. */
  leftActions?: React.ReactNode
  /** Center column — typically a <Tabs> row. Centered. */
  centerActions?: React.ReactNode
  /** Right column — typically an <ActionGroup>. Right-aligned. */
  rightActions?: React.ReactNode
}

function ActionBar({
  className,
  title,
  leftActions,
  centerActions,
  rightActions,
  ...props
}: ActionBarProps) {
  return (
    <div
      data-slot="action-bar"
      className={cn(
        // Layout note (deviation from Figma's literal 1fr/1fr/1fr grid, user-approved
        // 2026-09-28): Figma authors this symbol at a fixed 1200px with all three
        // columns full, so equal thirds never starve. In real, narrower app bars an
        // empty center/right would still reserve its third and clip the title (even
        // "Map" clipped to "M" on the ~590px Canvas bar). We size the columns to
        // content instead — left hugs the title (+ its own 320px title cap), center
        // flexes and stays centered, right hugs its actions — so the title only
        // truncates when it genuinely runs out of room.
        //
        // Refinement (user-approved 2026-10-02, option B): content-sizing the
        // side columns de-centered `centerActions` whenever left/right differ in
        // width (List Page tabs sat 178px left of the bar's center). So when a
        // center slot IS present, the side columns are equal flexible tracks
        // (`1fr auto 1fr`) and the center lands on the bar's true horizontal
        // center, as in Figma. With no center slot the content-sized layout
        // above is kept, so sparse bars still give the title maximum room.
        // Vertical placement is pure full-height centering (h-12 + items-center),
        // NOT a py-8 content box. The Figma bar is 48px with the in-line title (24px)
        // centered within it; a `py-8` box is only 32px, so a 36px *stacked* title
        // (orientation="stacked") overflowed it top-biased and crowded the bottom
        // hairline. Centering in the full 48px keeps the in-line title at 12/12px
        // and the stacked title symmetric at 6/6px (user-approved 2026-10-07).
        "action-bar grid h-12 min-h-12 w-full items-center gap-x-[var(--c3-style-spacing-16)] px-[var(--c3-style-spacing-16)]",
        centerActions
          ? "grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
          : "grid-cols-[minmax(0,auto)_minmax(0,1fr)_minmax(0,auto)]",
        className,
      )}
      {...props}
    >
      <div className="action-bar__left col-start-1 flex min-w-0 items-center gap-[var(--c3-style-spacing-16)]">
        {/* Title is protected: it keeps its intrinsic size (truncating only at its
            own 320px cap) so leftActions can't crowd it out. leftActions (e.g. a
            Combobox/search) takes the remaining room and shrinks/truncates first.
            When centered (1fr side columns) the title may shrink too, so it
            truncates inside its half instead of spilling under the center slot. */}
        {title ? (
          <div className={cn("flex min-w-0 items-center", centerActions ? "shrink" : "shrink-0")}>{title}</div>
        ) : null}
        {leftActions ? (
          <div className="flex min-w-0 flex-1 items-center">{leftActions}</div>
        ) : null}
      </div>

      <div className="action-bar__center col-start-2 flex min-w-0 items-center justify-center">
        {centerActions}
      </div>

      <div className="action-bar__right col-start-3 flex min-w-0 items-center justify-end gap-[var(--c3-style-spacing-8)]">
        {rightActions}
      </div>
    </div>
  )
}

export { ActionBar, ActionBarTitle }
export type { ActionBarProps, ActionBarTitleProps, ActionBarTitleOrientation }
