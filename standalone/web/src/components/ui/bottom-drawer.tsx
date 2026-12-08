import * as React from "react"
import { cva } from "class-variance-authority"
import { ChevronsDown, ChevronsUp } from "lucide-react"

import { cn } from "@/lib/utils"
import { useResizeHandle } from "@/lib/use-resize-handle"
import { useControllableState } from "@/lib/use-controllable-state"
import { useKeyboardScrollable } from "@/lib/use-keyboard-scrollable"
import { Button } from "./button"
import { Header } from "./header"

/**
 * c3 BottomDrawer — Figma component set "Bottom Drawer" (48161-20168,
 * C3-Ion-Library---9.x).
 *
 * A bottom-pinned, collapsible container: a header bar with an expand/collapse
 * control, a content area and an optional footer. Its main use is the
 * PageFooter `freeContent` slot, so it sits flush along the bottom of a page.
 *
 * Figma axes → props:
 *   Open?      {yes, no}          → open / defaultOpen / onOpenChange
 *   Variation  {Default, Compact} → variation "default" | "compact"
 *   Full Width {yes, no}          → contentWidth "full" | "contained"
 *
 * Full Width only changes the content slot padding (48161:19924 vs 48171:23077,
 * 48232:6144 vs 48208:33316):
 *   Default  contained → px-16 pb-16 (pt-0)   Default  full → 0
 *   Compact  contained → px-16 pb-16 (pt-0)   Compact  full → pb-16 only
 * Open?=no exists only with Full Width=no. A closed drawer has no content area,
 * so contentWidth is a no-op while closed.
 *
 * Default header (48161:19919): Header Content slot (pl-16 py-10) holding the
 * Ion Header (Size=Default (Container) → size="md") and a ghost neutral sm
 * icon button (50029:103450) in a py-10 frame. Row: gap-4 pr-16, bottom
 * hairline. Default has NO tabs (re-read 2026-10-15: `Show Tabs` binds only
 * the Compact layers), so `tabs` is a no-op in `default`.
 *
 * Compact header (48208:43059): a fixed 40px row (space-between) with a Title
 * frame (px-16 py-6 gap-8: icon, avatar, H6 title, P3 subtitle, badges), an
 * optional Browser Tab Bar that fills the rest (with a bg-secondary header
 * backdrop, 48232:6960), and a ghost neutral md icon button in a p-4 frame.
 * The drawn Browser Tab Bar (48208:43066): Overflow?=No, Show Tab Action off,
 * Editor Tabs with Close Button off (drawer tabs are NOT closeable), and an
 * md List icon button in Overflow Actions (48208:43065).
 *
 * Icons: Lucide chevrons-down when open (14580:339872), chevrons-up when
 * closed (14580:339884).
 *
 * Figma strokes are INSIDE strokes: the root's top hairline and the header's
 * bottom hairline overlap the header box instead of adding to it. CSS borders
 * add height, so the header paddings below are 1px smaller than the node
 * values on the bordered edges. That keeps the closed heights at 48 / 40 and
 * every child at its Figma offset.
 *
 * Code-only (approved 2026-10-15): the open drawer's top edge is a drag
 * handle (`resizable`, default true), like SidePanel. It opens at the Figma
 * height (462px).
 */

type BottomDrawerVariation = "default" | "compact"
type BottomDrawerContentWidth = "contained" | "full"

/** Open height in px: every open variant is FIXED 462 (48161:20166 …). */
const DEFAULT_HEIGHT = 462
/** Code-only resize bounds (Figma sets no min/max height). */
const DEFAULT_MIN_HEIGHT = 160
const DEFAULT_MAX_HEIGHT = 720
/** Step (px) for keyboard arrow resize on the drag handle. */
const KEYBOARD_STEP = 16

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

// Content slot padding per Variation × Full Width (see the header comment).
const contentVariants = cva(
  "min-h-0 w-full flex-1 flex-col gap-[var(--c3-style-spacing-16)] overflow-y-auto pt-[var(--c3-style-spacing-0)]",
  {
    variants: {
      variation: { default: "", compact: "" },
      contentWidth: { contained: "", full: "" },
    },
    compoundVariants: [
      {
        contentWidth: "contained",
        class: "px-[var(--c3-style-spacing-16)] pb-[var(--c3-style-spacing-16)]",
      },
      { variation: "default", contentWidth: "full", class: "p-[var(--c3-style-spacing-0)]" },
      {
        variation: "compact",
        contentWidth: "full",
        class: "px-[var(--c3-style-spacing-0)] pb-[var(--c3-style-spacing-16)]",
      },
    ],
    defaultVariants: { variation: "default", contentWidth: "contained" },
  },
)

type BottomDrawerProps = Omit<React.ComponentProps<"section">, "title"> & {
  /** Figma `Variation`. `default` uses the Ion Header (48px row); `compact` is a 40px row. Default `"default"`. */
  variation?: BottomDrawerVariation
  /**
   * Figma `Full Width`. `contained` (Full Width=no) insets the content 16px on the
   * left, right and bottom. `full` (Full Width=yes) runs it edge to edge (Compact
   * keeps its 16px bottom padding, as drawn). No-op while closed. Default `"contained"`.
   */
  contentWidth?: BottomDrawerContentWidth
  /** Controlled open state (Figma `Open?`). Use with `onOpenChange`. */
  open?: boolean
  /** Initial open state when uncontrolled. Default `true` (Figma `Open?=yes`). */
  defaultOpen?: boolean
  /** Fired when the expand/collapse control is pressed. */
  onOpenChange?: (open: boolean) => void
  /**
   * Drawer title (Figma `title`, "Drawer Name"). Always shown in `default`. In
   * `compact`, omitting it hides the title block (Figma `Show Header` off).
   */
  title?: React.ReactNode
  /** Subtitle. Default: under the title (Header md). Compact: inline after the title (P3, Figma `- Show Subtitle`). */
  subtitle?: React.ReactNode
  /** 16px leading icon (Header `leadingIcon`; Compact `- Show Header Icon`, default glyph `TrendingUp`). */
  icon?: React.ReactNode
  /** Avatar slot (Header `avatar`; Compact `- Header Avatar`, a 28px `<Avatar size="sm">`). */
  avatar?: React.ReactNode
  /** Badges after the title (Header `badges`; Compact `- Header Badges`). */
  badges?: React.ReactNode
  /** `default` only: right-aligned header actions (the Ion Header `right actions` slot). No-op in `compact`. */
  actions?: React.ReactNode
  /**
   * `compact` only (Figma `Show Tabs`; no-op in `default`, which draws no tabs).
   * Pass `<BrowserTabBar overflow={false} showTabAction={false} overflowActions={…md List
   * button…}>` of `EditorTab`s, each with `closeButton={false}`: drawer tabs are not
   * closeable (48208:43066). Fills the header row and turns the header bg-secondary.
   */
  tabs?: React.ReactNode
  /** Footer slot (Figma `Show Footer` + `Footer Content`), typically `<ActionGroup scenario="modal-sticky" size="sm">`. Hidden while closed. */
  footer?: React.ReactNode
  /** Hide the expand/collapse control (Figma `Show Expand Icon` off). Default `false`. */
  hideToggle?: boolean
  /** Accessible name of the control while open. Default `"Collapse drawer"`. */
  collapseLabel?: string
  /** Accessible name of the control while closed. Default `"Expand drawer"`. */
  expandLabel?: string
  /** Code-only: drag the open drawer's top edge to resize it. Default `true`. */
  resizable?: boolean
  /** Initial (uncontrolled) open height in px. Default `462` (Figma). */
  defaultHeight?: number
  /** Controlled open height in px. Use with `onHeightChange`. */
  height?: number
  /** Fired on every resize with the new (clamped) height in px. */
  onHeightChange?: (height: number) => void
  /** Fired once when a drag or keyboard resize ends, with the final height. */
  onResizeEnd?: (height: number) => void
  /** Min open height in px when `resizable`. Default `160` (code-only). */
  minHeight?: number
  /** Max open height in px when `resizable`. Default `720` (code-only). */
  maxHeight?: number
}

function BottomDrawer({
  className,
  variation = "default",
  contentWidth = "contained",
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  title,
  subtitle,
  icon,
  avatar,
  badges,
  actions,
  tabs,
  footer,
  hideToggle = false,
  collapseLabel = "Collapse drawer",
  expandLabel = "Expand drawer",
  resizable = true,
  defaultHeight = DEFAULT_HEIGHT,
  height: heightProp,
  onHeightChange,
  onResizeEnd,
  minHeight = DEFAULT_MIN_HEIGHT,
  maxHeight = DEFAULT_MAX_HEIGHT,
  style,
  children,
  ...props
}: BottomDrawerProps) {
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  const [internalHeight, setInternalHeight] = React.useState(() =>
    resizable ? clamp(defaultHeight, minHeight, maxHeight) : defaultHeight,
  )
  const rawHeight = heightProp ?? internalHeight
  const currentHeight = resizable ? clamp(rawHeight, minHeight, maxHeight) : rawHeight

  const titleId = React.useId()
  const contentId = React.useId()
  const contentRef = useKeyboardScrollable<HTMLDivElement>()
  const compact = variation === "compact"

  const applyHeight = (next: number) => {
    const clamped = clamp(next, minHeight, maxHeight)
    if (heightProp == null) setInternalHeight(clamped)
    onHeightChange?.(clamped)
    return clamped
  }

  // Dragging the top edge UP (negative dy) grows the drawer.
  const handle = useResizeHandle({
    size: currentHeight,
    min: minHeight,
    max: maxHeight,
    axis: "y",
    direction: -1,
    growKey: "ArrowUp",
    shrinkKey: "ArrowDown",
    step: KEYBOARD_STEP,
    apply: applyHeight,
    onResizeEnd,
  })

  const titleNode = title != null ? <span id={titleId}>{title}</span> : null

  const toggle = hideToggle ? null : (
    <Button
      data-slot="bottom-drawer-toggle"
      variant="ghost"
      appearance="neutral"
      // Default: Ghost Icon Button sm (50029:103450); Compact: md (48208:43067).
      size={compact ? "icon-md" : "icon-sm"}
      aria-expanded={open}
      aria-controls={contentId}
      aria-label={open ? collapseLabel : expandLabel}
      onClick={() => setOpen(!open)}
    >
      {open ? <ChevronsDown aria-hidden /> : <ChevronsUp aria-hidden />}
    </Button>
  )

  const header = compact ? (
    // Compact header (48208:43059): FIXED 40px incl. both inside strokes →
    // 39px box after the root's 1px top border; children center at the Figma
    // offsets (title row y=6, control y=4).
    <div
      data-slot="bottom-drawer-header"
      className={cn(
        "flex h-[39px] w-full shrink-0 items-center justify-between overflow-hidden",
        "border-b border-solid border-[var(--c3-style-basic-border-border)]",
        // BG rectangle 48232:6960 — visible only with Show Tabs.
        tabs ? "bg-[var(--c3-style-basic-bg-secondary)]" : undefined,
      )}
    >
      {titleNode ? (
        <div
          data-slot="bottom-drawer-title"
          className={cn(
            "flex max-h-[40px] min-w-0 items-center gap-[var(--c3-style-spacing-8)] px-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-6)]",
            // Overflow only (Figma: title hugs, tabs fill): a long title may take
            // at most half the row so the tab bar never collapses to 0.
            tabs ? "max-w-[50%]" : undefined,
          )}
        >
          {icon ? (
            <span
              data-slot="bottom-drawer-icon"
              className="flex h-7 shrink-0 items-center text-[var(--c3-style-basic-fg-primary)] [&_svg]:size-4"
            >
              {icon}
            </span>
          ) : null}
          {avatar ? (
            <span data-slot="bottom-drawer-avatar" className="flex shrink-0 items-center self-stretch">
              {avatar}
            </span>
          ) : null}
          <div className="flex min-h-7 min-w-0 items-center gap-[var(--c3-style-spacing-4)] py-[var(--c3-style-spacing-4)]">
            <span className="min-w-0 truncate text-c3-regular-heading-h6 text-[var(--c3-style-basic-fg-primary)]">
              {titleNode}
            </span>
            {subtitle ? (
              <span
                data-slot="bottom-drawer-subtitle"
                className="min-w-0 truncate text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]"
              >
                {subtitle}
              </span>
            ) : null}
            {badges ? (
              <div
                data-slot="bottom-drawer-badges"
                className="flex min-h-5 shrink-0 items-center gap-[var(--c3-style-spacing-8)]"
              >
                {badges}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      {tabs ? (
        <div data-slot="bottom-drawer-tabs" className="flex min-w-0 flex-1 items-center">
          {tabs}
        </div>
      ) : null}
      {toggle ? (
        <div data-slot="bottom-drawer-control" className="flex shrink-0 items-center p-[var(--c3-style-spacing-4)]">
          {toggle}
        </div>
      ) : null}
    </div>
  ) : (
    // Default header (48161:19919): items-start gap-4 pr-16 + bottom hairline.
    <div
      data-slot="bottom-drawer-header"
      className={cn(
        "flex w-full shrink-0 items-start gap-[var(--c3-style-spacing-4)] pr-[var(--c3-style-spacing-16)]",
        "border-b border-solid border-[var(--c3-style-basic-border-border)]",
      )}
    >
      {/* Header Content slot (48161:19920): FILL, pl-16 py-10 → 9px on both
          bordered edges (inside strokes). */}
      <div
        data-slot="bottom-drawer-header-content"
        className="flex min-w-px flex-1 flex-col gap-[var(--c3-style-spacing-12)] pt-[9px] pb-[9px] pl-[var(--c3-style-spacing-16)]"
      >
        <Header
          size="md"
          title={titleNode}
          subtitle={subtitle}
          leadingIcon={icon}
          avatar={avatar}
          badges={badges}
          actions={actions}
        />
      </div>
      {toggle ? (
        // "Close" frame (50029:103449): py-10, self-stretch.
        <div data-slot="bottom-drawer-control" className="flex shrink-0 items-start self-stretch pt-[9px]">
          {toggle}
        </div>
      ) : null}
    </div>
  )

  return (
    <section
      data-slot="bottom-drawer"
      data-variation={variation}
      data-content-width={contentWidth}
      data-state={open ? "open" : "closed"}
      data-resizable={resizable ? "" : undefined}
      aria-labelledby={titleNode && !props["aria-label"] ? titleId : undefined}
      className={cn(
        "relative flex w-full min-w-[320px] flex-col overflow-hidden",
        "border-t border-solid border-[var(--c3-style-basic-border-border)]",
        "bg-[var(--c3-style-basic-bg-primary)]",
        className,
      )}
      style={open ? { ...style, height: currentHeight } : style}
      {...props}
    >
      {open && resizable ? (
        <div
          data-slot="bottom-drawer-resize-handle"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize drawer"
          aria-valuenow={currentHeight}
          aria-valuemin={minHeight}
          aria-valuemax={maxHeight}
          tabIndex={0}
          onPointerDown={handle.onPointerDown}
          onKeyDown={handle.onKeyDown}
          className={cn(
            "group absolute inset-x-0 top-0 z-10 h-[6px] cursor-row-resize touch-none select-none",
            "outline-none focus-visible:bg-[var(--c3-style-basic-border-accent)]/40",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute inset-x-0 top-0 h-px bg-transparent transition-colors",
              "group-hover:bg-[var(--c3-style-basic-border-accent)] group-focus-visible:bg-[var(--c3-style-basic-border-accent)]",
            )}
          />
        </div>
      ) : null}

      {header}

      <div
        ref={contentRef}
        id={contentId}
        data-slot="bottom-drawer-content"
        hidden={!open}
        className={cn(contentVariants({ variation, contentWidth }), open ? "flex" : "hidden")}
      >
        {children}
      </div>

      {footer && open ? (
        // Footer Content slot (48161:19926): p-16 gap-8 + top hairline (inside
        // stroke → pt-15). Children stretch (slot stretchChildOnInsert).
        <div
          data-slot="bottom-drawer-footer"
          className={cn(
            "flex w-full shrink-0 flex-col items-stretch justify-end gap-[var(--c3-style-spacing-8)]",
            "border-t border-solid border-[var(--c3-style-basic-border-border)]",
            "px-[var(--c3-style-spacing-16)] pt-[15px] pb-[var(--c3-style-spacing-16)]",
          )}
        >
          {footer}
        </div>
      ) : null}
    </section>
  )
}

export { BottomDrawer }
export type { BottomDrawerProps, BottomDrawerVariation, BottomDrawerContentWidth }
