import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/* =============================================================================
   c3 Tooltip — dark bubble with an arrow on Top/Bottom/Left/Right.
   Pass `side="..."` for placement. Every tooltip has an arrow (design,
   2026-10-14). `showArrow={false}` (the Figma "None" variant, node 15139-15897)
   is only for the drop-zone exception: a label centered over a drag-and-drop
   target, with no trigger to point at (C3 Code workspace). Don't use it elsewhere.

   `avoidOverlap` (default true) nudges the bubble onto a side that doesn't cover
   a neighboring button / action — Radix only avoids the viewport edges, so this
   adds element-aware placement on top (see TooltipContent).

   Optional sub-parts (composed as children of TooltipContent):
     - TooltipIcon / TooltipAvatar     leading 16×16 slot
     - TooltipTitle                    label (L3 medium, inverse fg)
     - TooltipSubtitle                 secondary line (L4 medium)
   ============================================================================= */

function TooltipProvider({
  delayDuration = 200,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root data-slot="tooltip" {...props} />
    </TooltipProvider>
  )
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

type Side = "top" | "right" | "bottom" | "left"

type TooltipContentProps = React.ComponentProps<typeof TooltipPrimitive.Content> & {
  /** Render the small caret arrow pointing at the trigger. Default true. */
  showArrow?: boolean
  /**
   * Try to place the bubble on a side that doesn't cover a neighboring button /
   * action. Radix's built-in collision handling only avoids the viewport edges;
   * this additionally nudges the tooltip off nearby interactive elements when a
   * better side is available. Falls back to the preferred `side` if every side
   * overlaps. Default true.
   */
  avoidOverlap?: boolean
  /**
   * Called after Radix has positioned the bubble (once it is mounted + placed).
   * Radix 1.2 consumes `onPlaced` internally and no longer forwards it on
   * `Tooltip.Content`, so we re-expose it here and fire it from a layout effect
   * after the content mounts.
   */
  onPlaced?: () => void
}

/** Interactive elements a tooltip should try not to cover. */
const INTERACTIVE_SELECTOR =
  'button, a[href], input, select, textarea, [role="button"], [role="menuitem"], [role="tab"], [role="link"], [data-slot="button"], [tabindex]:not([tabindex="-1"])'

/** Area (px²) of the overlap between two rects; 0 when they don't intersect. */
function overlapArea(a: DOMRect, b: DOMRect): number {
  const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
  const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  return x * y
}

/**
 * Given the trigger (anchor) rect and the measured content size, project where
 * the content box would land on `side` with the given gap. Mirrors Radix/
 * floating-ui's default center alignment so the estimate matches the real place.
 */
function projectRect(anchor: DOMRect, w: number, h: number, side: Side, gap: number): DOMRect {
  let x = 0
  let y = 0
  switch (side) {
    case "top":
      x = anchor.left + anchor.width / 2 - w / 2
      y = anchor.top - gap - h
      break
    case "bottom":
      x = anchor.left + anchor.width / 2 - w / 2
      y = anchor.bottom + gap
      break
    case "left":
      x = anchor.left - gap - w
      y = anchor.top + anchor.height / 2 - h / 2
      break
    case "right":
      x = anchor.right + gap
      y = anchor.top + anchor.height / 2 - h / 2
      break
  }
  return new DOMRect(x, y, w, h)
}

function TooltipContent({
  className,
  side = "top",
  sideOffset,
  showArrow = true,
  avoidOverlap = true,
  onPlaced,
  // Keep the bubble fully on screen (library rule, 2026-10-13): 8px from every
  // viewport edge, and it slides along the edge rather than going off it
  // ("always", not Radix's default "partial"). Radix still flips to the opposite
  // side when the preferred side has no room. Overridable per instance.
  collisionPadding = 8,
  sticky = "always",
  children,
  ...props
}: TooltipContentProps) {
  // The bubble sits 4px from the trigger on every side (library rule,
  // 2026-10-13), with or without the arrow. The arrow's 4px tip reaches into
  // that gap and points at the trigger.
  const resolvedSideOffset = sideOffset ?? 4

  const contentRef = React.useRef<HTMLDivElement>(null)
  // The side we actually render. Starts at the preferred `side`; the overlap
  // check below may switch it to a side that clears nearby buttons/actions.
  const [resolvedSide, setResolvedSide] = React.useState<Side>(side as Side)

  // Reset to the author's preferred side whenever it changes (the "store the
  // previous prop" render-time pattern — avoids a setState-in-effect cascade;
  // see AGENTS.md → React conventions / quality-check lint gate).
  const [prevSide, setPrevSide] = React.useState<Side>(side as Side)
  if (prevSide !== (side as Side)) {
    setPrevSide(side as Side)
    setResolvedSide(side as Side)
  }

  // After Radix places the bubble, see if the current side sits on top of an
  // interactive element. If so, pick the side with the least overlap. We compute
  // every candidate from the trigger rect + measured content size in ONE pass
  // (no measure→flip→measure loop), so this converges immediately.
  const chooseSide = React.useCallback(() => {
    const content = contentRef.current
    if (!content || !avoidOverlap) return
    // Radix links the trigger to the content via aria-describedby, but the id
    // lives on an inner visually-hidden description node inside the content —
    // NOT on the content root. Read that inner id, then find the trigger that
    // points at it; the trigger is our positioning anchor.
    const descId =
      content.querySelector("[id]")?.id ?? content.getAttribute("aria-describedby") ?? ""
    const trigger = descId
      ? document.querySelector<HTMLElement>(`[aria-describedby="${descId}"]`)
      : null
    if (!trigger) return
    const anchor = trigger.getBoundingClientRect()
    const rect = content.getBoundingClientRect()
    const w = rect.width
    const h = rect.height

    const interactive = Array.from(
      document.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR),
    ).filter((el) => el !== trigger && !content.contains(el) && el.offsetParent !== null)
    const neighborRects = interactive.map((el) => el.getBoundingClientRect())

    const vw = window.innerWidth
    const vh = window.innerHeight
    // Same edge margin Radix uses (collisionPadding), so "fits" means fully on screen.
    const pad = typeof collisionPadding === "number" ? collisionPadding : 0
    const fitsViewport = (r: DOMRect) =>
      r.left >= pad && r.top >= pad && r.right <= vw - pad && r.bottom <= vh - pad

    // Candidate order: preferred side first, then its opposite, then the cross axis.
    const opposite: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" }
    const cross: Record<Side, Side[]> = {
      top: ["right", "left"],
      bottom: ["right", "left"],
      left: ["top", "bottom"],
      right: ["top", "bottom"],
    }
    const preferred = side as Side
    const candidates: Side[] = [preferred, opposite[preferred], ...cross[preferred]]

    let best: Side = preferred
    let bestOverlap = Infinity
    for (const cand of candidates) {
      const projected = projectRect(anchor, w, h, cand, resolvedSideOffset)
      // Skip sides that would push the bubble off-screen (Radix would shift it,
      // changing the overlap we measured) unless nothing else fits.
      const offscreenPenalty = fitsViewport(projected) ? 0 : 1
      const total =
        neighborRects.reduce((sum, nr) => sum + overlapArea(projected, nr), 0) +
        offscreenPenalty * 1e9
      if (total < bestOverlap) {
        bestOverlap = total
        best = cand
      }
      if (total === 0) break // clean side found; stop at the highest-priority one
    }
    setResolvedSide((prev) => (prev === best ? prev : best))
  }, [avoidOverlap, side, resolvedSideOffset, collisionPadding])

  // Radix 1.2's Tooltip.Content omits `onPlaced` from its props (it's consumed
  // internally), so run the overlap check from a CALLBACK REF on the content —
  // i.e. each time the bubble element mounts (every open). A mount-time
  // useLayoutEffect does NOT work here: this wrapper is mounted while the
  // tooltip is still closed (Radix only renders the inner Content on open), so
  // the effect ran once with no content node and never re-ran — avoidOverlap
  // was silently a no-op (real bug: the collapsed SideNavPanel's Back tooltip
  // sat on top of the expand toggle directly above it).
  const setContentNode = (node: HTMLDivElement | null) => {
    contentRef.current = node
    if (!node) return
    chooseSide()
    onPlaced?.()
  }

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        ref={setContentNode}
        data-slot="tooltip-content"
        side={resolvedSide}
        sideOffset={resolvedSideOffset}
        collisionPadding={collisionPadding}
        sticky={sticky}
        className={cn(
          "gap-[var(--c3-style-spacing-4)] rounded-[var(--c3-style-border-radius-4)] px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)] bg-[var(--c3-style-basic-bg-tooltip)] text-[var(--c3-style-basic-fg-inverse)]",
          // Bubble default type = the Figma title style (15139:15899: L3, Inter
          // Medium 12/12), so a bare-string child (`<TooltipContent>Label</…>`)
          // matches Figma instead of inheriting the page's 16/24 body text.
          // TooltipSubtitle sets its own L4 style and overrides this.
          "font-sans text-c3-regular-label-l3",
          // Max width 280px (library rule, 2026-10-06); long text WRAPS inside
          // (break-word so long unbroken values like ids/paths wrap too).
          "z-50 inline-flex max-w-[280px] items-start whitespace-normal break-words [overflow-wrap:anywhere]",
          // engineering-ignore E3 -- tooltip content is never focusable (role=tooltip, no tabIndex)
          "outline-hidden",
          "data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          "data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1",
          "motion-reduce:animate-none!",
          className,
        )}
        {...props}
      >
        {children}
        {showArrow && (
          <TooltipPrimitive.Arrow
            data-slot="tooltip-arrow"
            className="fill-[var(--c3-style-basic-bg-tooltip)]"
            width={8}
            height={4}
          />
        )}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

function TooltipText({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="tooltip-text"
      // min-w-0 lets the text column shrink inside the 280px bubble so it wraps.
      className={cn("flex min-w-0 flex-col gap-[var(--c3-style-spacing-2)]", className)}
      {...props}
    />
  )
}

function TooltipTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="tooltip-title"
      className={cn(
        "tooltip-content__title",
        "font-sans text-c3-regular-label-l3",
        className,
      )}
      {...props}
    />
  )
}

function TooltipSubtitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="tooltip-subtitle"
      className={cn(
        // Figma node 15512:919 paints the subtitle with basic-fg-neutral-inverse
        // (#f5f5f5, near-white) so it stays legible on the dark tooltip surface —
        // NOT fg-secondary (#737373), which reads as dim low-contrast gray on the
        // dark bubble. Updated 2026-10-06: the design now uses C3 Regular/Label/L4
        // (Inter Medium 10/10) for the subtitle, inheriting the Text Container's
        // font-weight/l (500) — not the old P3 regular 12/16.
        "font-sans text-c3-regular-label-l4 text-[var(--c3-style-basic-fg-neutral-inverse)]",
        className,
      )}
      {...props}
    />
  )
}

function TooltipIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="tooltip-icon"
      aria-hidden
      className={cn(
        "tooltip-content__icon inline-flex size-4 shrink-0 items-center justify-center [&>svg]:size-4",
        className,
      )}
      {...props}
    />
  )
}

function TooltipAvatar({
  className,
  src,
  alt = "",
  ...props
}: React.ComponentProps<"img">) {
  return (
    <img
      data-slot="tooltip-avatar"
      src={src}
      alt={alt}
      className={cn(
        "tooltip-content__avatar size-4 shrink-0 rounded-full object-cover",
        className,
      )}
      {...props}
    />
  )
}

export {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
  TooltipText,
  TooltipTitle,
  TooltipSubtitle,
  TooltipIcon,
  TooltipAvatar,
}
