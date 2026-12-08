import * as React from "react"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import { useResizeHandle } from "@/lib/use-resize-handle"
import { useKeyboardScrollable } from "@/lib/use-keyboard-scrollable"
import { Header } from "./header"
import { Button } from "./button"

/**
 * c3 SidePanel — verified against Figma node 44627-2452 (C3-Ion-Library---9.x).
 *
 * A side-pinned container panel: a header (title + close) with a bottom hairline,
 * a flexible content area, and an optional footer (top hairline) — typically an
 * <ActionGroup>. It is a *presentational* container — it does not own open/close
 * state, a backdrop, or slide-in animation (that's Modal's job). The consumer
 * decides when it mounts and where it sits; SidePanel only provides the shell.
 *
 * Anatomy mirrors the Figma symbol exactly: root is p-0 / gap-0; the Header owns
 * its own `px-16 py-10` inset and a `border-b`, the body fills the middle, and the
 * Footer owns its own `p-16` inset and a `border-t`. There is NO drop shadow in
 * this node — the panel is flush ("Push Page Content" is the only Behavior in the
 * set), so `overlay`/elevation is intentionally not modeled here.
 *
 * Two layout axes match the Figma variants:
 *   position     — "right" (border on the left edge) | "left" (border on the right).
 *   contentWidth — "contained" (body keeps a 16px x-inset, matching header/footer)
 *                | "full" (body runs edge-to-edge; header/footer keep their inset).
 *
 * Optional slot from the Figma node: a `tabs` row under the header (compose the
 * library <Tabs variant="bordered">; Figma 47645:56353 — full-width bar with its
 * own bottom hairline).
 *
 * The header row is the library Header component (size md → C3 Regular/Heading/H6,
 * 14/20/500 ls-0.1px + 28px title-row min-h, matching the nested Figma Header
 * instance 46063:26114) with a ghost close button in its `actions`.
 * Color/border live via the `--c3-style-*` tokens; Tailwind owns layout.
 */

type SidePanelPosition = "right" | "left"
type SidePanelContentWidth = "contained" | "full"

/** Default panel width in px (Figma node 44627-2452). */
const DEFAULT_WIDTH = 320
// Figma: every Side Panel variant (44627:2452 → 45781:13582, 49759:56310,
// 45781:13913, 49759:56320) sets `minWidth: 320` (= its 320px width) and
// `maxWidth: 672`. So a panel opens at 320 and can only be dragged wider, up to 672.
const DEFAULT_MIN_WIDTH = 320
const DEFAULT_MAX_WIDTH = 672
/** Step (px) for keyboard arrow resize on the drag handle. */
const KEYBOARD_STEP = 16

type SidePanelProps = React.ComponentProps<"div"> & {
  /** Which edge the panel pins to — sets the border side. Default "right". */
  position?: SidePanelPosition
  contentWidth?: SidePanelContentWidth
  title: React.ReactNode
  subtitle?: React.ReactNode
  /** Fired when the header close button is pressed. Omit + set `hideClose` to drop the button. */
  onClose?: () => void
  hideClose?: boolean
  /** Optional tab row rendered directly under the header (Figma 47645:56353).
   *  Compose the library <Tabs variant="bordered">…</Tabs>; hidden when omitted. */
  tabs?: React.ReactNode
  /** Footer slot — typically an <ActionGroup scenario="modal-sticky" size="sm">. Hidden when not provided. */
  footer?: React.ReactNode
  /**
   * When true, the panel's border edge becomes a drag handle so the user can
   * widen/narrow the panel. The panel opens at `defaultWidth` and the width is
   * clamped to [`minWidth`, `maxWidth`]. Default `true` — every side panel is
   * resizable unless opted out. Pass `resizable={false}` for a fixed 320px panel.
   * (The left SideNavPanel is resizable too — 200–356px, default 256.) */
  resizable?: boolean
  /** Initial (uncontrolled) width in px when `resizable`. Default 320. */
  defaultWidth?: number
  /** Controlled width in px. When set, the panel is a controlled width; use with `onWidthChange`. */
  width?: number
  /** Fired on every resize with the new (clamped) width in px. */
  onWidthChange?: (width: number) => void
  /** Fired once when a drag/keyboard resize gesture ends, with the final width. */
  onResizeEnd?: (width: number) => void
  /** Min width in px when `resizable`. Default 320 (Figma's side panel min width). */
  minWidth?: number
  /** Max width in px when `resizable`. Default 672 (Figma's side panel max width). */
  maxWidth?: number
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

function SidePanel({
  className,
  position = "right",
  contentWidth = "contained",
  title,
  subtitle,
  onClose,
  hideClose = false,
  tabs,
  footer,
  children,
  resizable = true,
  defaultWidth = DEFAULT_WIDTH,
  width,
  onWidthChange,
  onResizeEnd,
  minWidth = DEFAULT_MIN_WIDTH,
  maxWidth = DEFAULT_MAX_WIDTH,
  style,
  ...props
}: SidePanelProps) {
  const contained = contentWidth === "contained"
  // The body keeps a 16px x-inset in "contained"; in "full" it runs edge-to-edge.
  // Header + Footer always keep their own 16px x-inset regardless of contentWidth.
  const bodyInset = contained ? "px-[var(--c3-style-spacing-16)]" : undefined

  // Width state: controlled when `width` is passed, else uncontrolled from
  // `defaultWidth`. Only meaningful when `resizable`; a fixed panel stays 320px.
  const isControlled = width != null
  const [internalWidth, setInternalWidth] = React.useState(() =>
    clamp(defaultWidth, minWidth, maxWidth),
  )
  const currentWidth = clamp(isControlled ? width : internalWidth, minWidth, maxWidth)
  const rootRef = React.useRef<HTMLDivElement>(null)
  // Content scrolls — keep it keyboard-reachable while it overflows.
  const bodyRef = useKeyboardScrollable<HTMLDivElement>()

  const applyWidth = (next: number) => {
    const clamped = clamp(next, minWidth, maxWidth)
    if (!isControlled) setInternalWidth(clamped)
    onWidthChange?.(clamped)
    return clamped
  }

  // Pointer-drag on the border edge. Dragging the RIGHT panel's left border
  // rightward narrows it; the LEFT panel's right border widens it as it moves
  // right — so the delta sign (and the arrow keys) flip with `position`.
  const handle = useResizeHandle({
    size: currentWidth,
    min: minWidth,
    max: maxWidth,
    axis: "x",
    direction: position === "right" ? -1 : 1,
    growKey: position === "right" ? "ArrowLeft" : "ArrowRight",
    shrinkKey: position === "right" ? "ArrowRight" : "ArrowLeft",
    step: KEYBOARD_STEP,
    enabled: resizable,
    apply: applyWidth,
    onResizeEnd,
  })

  const closeButton = hideClose ? undefined : (
    <Button
      variant="ghost"
      appearance="neutral"
      size="icon-sm"
      onClick={onClose}
      aria-label="Close"
    >
      <X />
    </Button>
  )

  return (
    <div
      ref={rootRef}
      data-slot="side-panel"
      data-position={position}
      data-content-width={contentWidth}
      data-resizable={resizable ? "" : undefined}
      className={cn(
        "relative flex h-full flex-col overflow-hidden bg-[var(--c3-style-basic-bg-primary)]",
        // Fixed 320px unless resizable — then the inline width below drives it.
        !resizable && "w-[320px]",
        // Border pins to the edge OPPOSITE the content: right panel → left border.
        position === "right"
          ? "border-l border-[var(--c3-style-basic-border-border)]"
          : "border-r border-[var(--c3-style-basic-border-border)]",
        className,
      )}
      style={resizable ? { ...style, width: currentWidth } : style}
      {...props}
    >
      {/* Drag handle — sits on the border edge (left for a right panel, right
          for a left panel). A 6px-wide hit area straddling the edge; keyboard
          resizable via arrow keys (role="separator" + aria-valuenow). */}
      {resizable ? (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panel"
          aria-valuenow={currentWidth}
          aria-valuemin={minWidth}
          aria-valuemax={maxWidth}
          tabIndex={0}
          onPointerDown={handle.onPointerDown}
          onKeyDown={handle.onKeyDown}
          className={cn(
            "group absolute top-0 z-10 h-full w-[6px] cursor-col-resize touch-none select-none",
            "outline-none focus-visible:bg-[var(--c3-style-basic-border-accent)]/40",
            // Straddle the border edge opposite the content.
            position === "right" ? "left-0 -translate-x-1/2" : "right-0 translate-x-1/2",
          )}
        >
          {/* Thin visual grip on hover/focus, centered on the edge. */}
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors",
              "group-hover:bg-[var(--c3-style-basic-border-accent)] group-focus-visible:bg-[var(--c3-style-basic-border-accent)]",
            )}
          />
        </div>
      ) : null}

      {/* Header — owns its px-16 py-10 inset. Its bottom hairline (Figma
          47645:56052) is dropped when a tabs row follows, since the tabs row
          then provides the divider (matching the Figma Header frame).
          Figma draws that hairline as an INSIDE stroke: the frame stays 48px
          (10 + 28 + 10) and the stroke overlaps the bottom padding. A CSS
          border adds to a content-sized box, so the bottom padding is
          10px − 1px when the border is present — keeping the header 48px and
          its hairline level with a 48px Action Bar beside it (Pages 304-3166). */}
      <Header
        size="md"
        title={title}
        subtitle={subtitle}
        actions={closeButton}
        className={cn(
          "shrink-0 items-center px-[var(--c3-style-spacing-16)] pt-[10px]",
          tabs ? "pb-[10px]" : "pb-[9px] border-b border-[var(--c3-style-basic-border-border)]",
        )}
      />

      {/* Optional tabs row — full-width bar under the header with its own bottom
          hairline + 16px x-inset (Figma 47645:56353). Compose <Tabs variant="bordered">. */}
      {tabs ? (
        <div className="shrink-0 border-b border-[var(--c3-style-basic-border-border)] px-[var(--c3-style-spacing-16)]">
          {tabs}
        </div>
      ) : null}

      {/* Content — fills the middle; edge-to-edge in "full", inset in "contained". */}
      <div
        ref={bodyRef}
        data-slot="side-panel-body"
        className={cn(
          "min-h-px w-full flex-1 overflow-y-auto py-[var(--c3-style-spacing-16)]",
          bodyInset,
        )}
      >
        {children}
      </div>

      {footer ? (
        // Footer — owns its p-16 inset + a top hairline (Figma 45781:13585).
        <div className="flex w-full shrink-0 items-center justify-end border-t border-[var(--c3-style-basic-border-border)] p-[var(--c3-style-spacing-16)]">
          {footer}
        </div>
      ) : null}
    </div>
  )
}

export { SidePanel }
export type { SidePanelProps, SidePanelPosition, SidePanelContentWidth }
