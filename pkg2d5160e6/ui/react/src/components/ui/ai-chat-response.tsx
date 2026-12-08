/**
 * AiChatResponse — an assistant response (+ its reasoning-trace timeline parts).
 *
 * Its own Ion component (registry `ai-chat-response`, doc ./ai-chat-response.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatResponse, AiChatThinkingBlock, AiChatStepContainer.
 * Figma: AI Response 52379-85184 (State=Idle 45601-11449) · its child sets
 *   AI Response / Thinking Block 45467-7812 · AI Response / Step Container
 *   45599-25798.
 */
import * as React from "react"
import { ChevronDown, ChevronUp } from "lucide-react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { AiChatStatusIcon } from "./ai-chat-shared"
import { AiChatFeedbackBar } from "./ai-chat-feedback-bar"
import { AiChatProcessInstance } from "./ai-chat-processes"

// ---------------------------------------------------------------------------
// AiChatResponse — Figma "AI Chat / AI Response" 52379-85184.
// A left-aligned assistant response: an optional "thinking" slot (compose
// AiChatThinkingBlock / AiChatProcesses into it), a result body (paragraphs of
// R2 14/24 fg-primary, gap-12), and an optional feedback footer (left-oriented).
// Column gap-8 (re-read 2026-10-09 22:56, both states), pb-40 (spacing-10).
//
// Thinking wrapper (Figma 45601:11449 → instance 52712:151845): pass
// `thinkingLabel` ("Worked for 1m 23s") and the whole trace renders inside ONE
// AiChatProcessInstance type="top-level" flush (Figma Type=Top-Level: header ·
// 16 · blocks, no separator; flush = padding 0, content gap 0).
// Collapsing it hides every thinking block, leaving only the result. Open by default (Figma Expanded=True); self-toggles unless controlled.
//
// Footer visibility (Figma states 45601:11449 State=Idle vs 52379:85185
// State=Hover or Latest Response):
//   - status="generating" (the response is still working / idle)  → NO footer
//     at all (not even reserved) — the Idle state hides it.
//   - status="complete" & latest           → footer ALWAYS visible (the most
//     recent response keeps its feedback bar on).
//   - status="complete" & !latest (a past, settled response) → footer space is
//     reserved and the bar is HIDDEN on idle, REVEALED on hover / focus-within
//     (opacity toggle; height is stable so the thread doesn't shift).
// ---------------------------------------------------------------------------

type AiChatResponseProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The assistant result body (Figma "AI Result Slot"). */
  children?: React.ReactNode
  /**
   * The response's file-change summary — pass an `<AiChatFileChanges>`. Rendered
   * as the LAST child of the result slot (after the body, gap-12), exactly where
   * Figma places "AI Chat / File Changes" in the AI Result Slot (52379:85193 /
   * 45601:11312). Omit when the response changed no files.
   */
  fileChanges?: React.ReactNode
  /** Figma "AI Think Slot" — the reasoning trace region (AiChatThinkingBlock, etc.). */
  thinking?: React.ReactNode
  /**
   * Header label of the collapsible process that wraps the whole `thinking`
   * trace (Figma instance 52712:151845, "Worked for 1m 23s"). When set, the
   * trace renders inside a flush AiChatProcessInstance (0 padding, 0 content
   * gap) so the user can collapse the thinking and see only the result. Omit
   * to render `thinking` unwrapped (legacy layout).
   */
  thinkingLabel?: React.ReactNode
  /** Controlled open state of the thinking wrapper — pair with `onThinkingOpenChange`. */
  thinkingOpen?: boolean
  /** Uncontrolled initial open state of the thinking wrapper. Default true (Figma draws Expanded=True). */
  defaultThinkingOpen?: boolean
  /** Fires with the next open state when the thinking wrapper is toggled. */
  onThinkingOpenChange?: (open: boolean) => void
  /**
   * The trace is still working ("Working for 12s") → the `thinkingLabel`
   * shimmers. USER-APPROVED DEVIATION 2026-10-10 (no motion in Figma). Default
   * false — turn it off once the label settles to "Worked for …".
   */
  thinkingActive?: boolean
  /**
   * Figma `State`. "generating" = the response is still working/idle → the
   * footer is NOT shown. "complete" = the response is settled → footer shows
   * (always if `latest`, else on hover/focus). Default "complete".
   */
  status?: "generating" | "complete"
  /**
   * The most-recent response in the thread. When true (and complete), the
   * footer is ALWAYS visible; when false, a completed response reveals its
   * footer only on hover / focus-within. Default false.
   */
  latest?: boolean
  /** Figma footer — a feedback bar. Pass true for the default, a node to customize, or false to omit entirely (overrides the status/latest rule). */
  footer?: React.ReactNode | boolean
  /** Timestamp forwarded to the default footer bar. */
  timestamp?: React.ReactNode
  /** Token usage forwarded to the default footer bar. */
  tokenUsage?: React.ReactNode
  /** Default footer only: the feedback bar's Copy action. */
  onCopy?: () => void
  /** Default footer only: the feedback bar's Reply action (Figma 52771:68667) — the host quotes this response into its composer (`AiChatInput` `quote`). */
  onReply?: () => void
  /** Default footer only: show the feedback bar's Reply action. Default true. Pass false in a
   *  subagent's read-only log — there is no composer to reply into. */
  showReply?: boolean
}

function AiChatResponse({
  className,
  children,
  fileChanges,
  thinking,
  thinkingLabel,
  thinkingOpen,
  defaultThinkingOpen = true,
  onThinkingOpenChange,
  thinkingActive = false,
  status = "complete",
  latest = false,
  footer = true,
  timestamp,
  tokenUsage,
  onCopy,
  onReply,
  showReply = true,
  ...props
}: AiChatResponseProps) {
  // A generating/idle response never shows a footer (Figma State=Idle); an
  // explicit footer={false} also omits it entirely.
  const showFooter = footer !== false && footer != null && status !== "generating"

  const footerNode = !showFooter ? null : footer === true ? (
    <AiChatFeedbackBar
      orientation="left"
      timestamp={timestamp}
      tokenUsage={tokenUsage}
      onCopy={onCopy}
      onReply={onReply}
      showReply={showReply}
    />
  ) : (
    footer
  )

  // Latest response → footer always visible. A completed, non-latest response →
  // reserve the space but reveal the bar only on hover / focus-within.
  const revealOnHover = showFooter && !latest

  return (
    <div
      data-slot="ai-chat-response"
      data-status={status}
      data-latest={latest ? "" : undefined}
      className={cn(
        "group/response flex w-full flex-col items-start gap-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-40)]",
        className,
      )}
      {...props}
    >
      {thinking != null ? (
        <div data-slot="ai-chat-response-thinking" className="flex w-full flex-col items-start">
          {thinkingLabel != null ? (
            <AiChatProcessInstance
              // Figma 52712:151845 = AI Process Instance Type=Top-Level (gap-16,
              // no separator) with flush overrides (p-0, content gap-0).
              type="top-level"
              flush
              label={thinkingLabel}
              active={thinkingActive}
              open={thinkingOpen}
              defaultOpen={defaultThinkingOpen}
              onOpenChange={onThinkingOpenChange}
            >
              {thinking}
            </AiChatProcessInstance>
          ) : (
            thinking
          )}
        </div>
      ) : null}
      {children != null || fileChanges != null ? (
        <div
          data-slot="ai-chat-response-result"
          // Figma AI Result Slot text (45601:11310) = C3 Regular/Body Reading/R2 (14/24).
          className="flex w-full flex-col items-start gap-[var(--c3-style-spacing-12)] text-c3-regular-body-reading-r2 text-[var(--c3-style-basic-fg-primary)]"
        >
          {children}
          {/* Figma: File Changes is the last child of the AI Result Slot, FILL width. */}
          {fileChanges}
        </div>
      ) : null}
      {footerNode != null ? (
        <div
          data-slot="ai-chat-response-footer"
          className={cn(
            // Reserve the footer height so revealing it never shifts the thread.
            "flex min-h-6 w-full items-center",
            revealOnHover
              ? "opacity-0 transition-opacity group-hover/response:opacity-100 group-focus-within/response:opacity-100"
              : "opacity-100",
          )}
        >
          {footerNode}
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// AiChatThinkingBlock — Figma "AI Chat / AI Response / Thinking Block" 45467-7812.
// One node in the reasoning timeline: a 24px timeline rail (an up-line, an 8px
// dot, a down-line — all basic-bg-neutral) beside a content column. gap-16. The
// content slot carries a 24px bottom padding (Figma node 45467:7807 / instanced
// 45601:11306: content ends 24px above the block's bottom edge), through which
// the flex-1 down-line runs to meet the next block's dot — so consecutive blocks
// (stacked flush, no gap) form one continuous rail with 24px rhythm per node.
//
// Axes:
//   sequence  (Figma `Sequence`) — position in the trace, controls which rail
//     lines show:  first      → no up-line
//                  middle     → both lines (Figma "Default")
//                  last       → no down-line
//                  only       → neither line (Figma "First Time", an isolated node)
//   compact   (Figma `Screen Size` sm - side panel) — hides the rail entirely
//     (the side-panel layout drops the timeline). Tri-state: `true` forces it
//     off, `false` forces it on, and `undefined` (DEFAULT) is RESPONSIVE — the
//     rail shows but auto-hides when the block's own width drops below 500px, via
//     a CSS container query (`@container` + `@max-[500px]:hidden`), no JS needed.
// ---------------------------------------------------------------------------

type AiChatThinkingSequence = "first" | "middle" | "last" | "only"

type AiChatThinkingBlockProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Figma `Sequence`. Default "middle". */
  sequence?: AiChatThinkingSequence
  /** Figma `Screen Size` = sm → hide the timeline rail (compact). Tri-state:
   *  `true` forces compact (no rail), `false` forces the rail always-on, and
   *  `undefined` (default) is RESPONSIVE — the rail is shown but auto-hides when
   *  the block's own width drops below 500px (a container query), matching the
   *  side-panel compact layout without the caller measuring anything. */
  compact?: boolean
  /** The thinking content (a step container, a paragraph, …). */
  children?: React.ReactNode
}

function AiChatThinkingBlock({
  className,
  sequence = "middle",
  compact,
  children,
  ...props
}: AiChatThinkingBlockProps) {
  const showUpLine = sequence === "middle" || sequence === "last"
  const showDownLine = sequence === "middle" || sequence === "first"
  // Tri-state `compact`:
  //   true      → never render the rail (forced compact).
  //   false     → always render the rail (forced full).
  //   undefined → responsive: render the rail, but a container query hides it
  //               when the block narrows below 500px. We mark the block as a
  //               `@container` and apply `@max-[500px]:hidden` to the rail, so
  //               detection is on the block's OWN width (not the viewport) and
  //               needs no JS/ResizeObserver. Hiding the rail (display:none)
  //               also collapses the flex gap-16, since gap only applies between
  //               siblings — the content reflows flush, matching compact.
  const isAuto = compact === undefined
  const showRail = compact !== true
  return (
    <div
      data-slot="ai-chat-thinking-block"
      data-sequence={sequence}
      className={cn(
        "flex w-full items-stretch gap-[var(--c3-style-spacing-16)] overflow-clip",
        isAuto && "@container",
        className,
      )}
      {...props}
    >
      {showRail ? (
        <div
          data-slot="ai-chat-thinking-rail"
          aria-hidden="true"
          className={cn(
            "flex w-6 shrink-0 flex-col items-center",
            // Responsive compact: hide the rail once the block is < 500px wide.
            isAuto && "@max-[500px]:hidden",
          )}
        >
          <span
            className={cn(
              "h-[7px] w-px bg-[var(--c3-style-basic-bg-neutral)]",
              showUpLine ? "" : "opacity-0",
            )}
          />
          {/* Figma dot (node 45467:7816) is a SOLID 8px filled circle, no stroke.  */}
          {/* Use a plain filled round span — not lucide <Circle>, whose 1.5 stroke  */}
          {/* paints a ~7.2px ring that reads slightly off-center against the 1px     */}
          {/* line. A solid 8px dot is crisp and dead-centered on the rail.           */}
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full bg-[var(--c3-style-basic-bg-neutral)]"
          />
          <span
            className={cn(
              "min-h-px w-px flex-1 bg-[var(--c3-style-basic-bg-neutral)]",
              showDownLine ? "" : "opacity-0",
            )}
          />
        </div>
      ) : null}
      {/* Content slot carries Figma's 24px bottom padding (node 45467:7807 /     */}
      {/* instanced 45601:11306: content ends 24px above the block's bottom edge). */}
      {/* The flex-1 down-line runs through this padding to the next block's dot,  */}
      {/* giving the timeline its vertical rhythm. */}
      <div
        data-slot="ai-chat-thinking-content"
        // Figma Content (all 5 variants of 45467-7812): vertical, gap spacing/12
        // between the prose and its AI Processes, pb spacing/24.
        className="flex min-w-px flex-1 flex-col gap-[var(--c3-style-spacing-12)] pb-[var(--c3-style-spacing-24)]"
      >
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// AiChatStepContainer — Figma "AI Chat / AI Response / Step Container" 45599-25798.
// DEPRECATED: kept for existing usages only. New work puts an AiChatProcesses
// group directly inside an AiChatThinkingBlock (no step card).
// A collapsible step card: border-border, radius-6. Header (px-12 py-4): a 16px
// status icon (spinner In Progress / check Complete) + an H6 title + a chevron
// (up when open, down when closed — Figma collapse icon: Open=Yes nodes
// 45599:25796/25797 draw the base chevron rotated 180° = ChevronUp; Open=No nodes
// 45599:25846/25842 draw it unrotated = ChevronDown). The chevron fill is
// fg-primary #0a0a0a (Figma icon fill), not fg-neutral. When open, the header gets
// a bottom border and the content region shows below. The content slot owns its
// padding (px-12 pt-8 pb-12 — px-12 aligns with the header inset; pt-8/pb-12 per
// the sibling To-Do List accordion-content convention 45389-4236). Figma's slot
// carries none, so children must NOT add their own padding.
//
// Axes:
//   status  (Figma `Status`) — "in-progress" (spinner) | "complete" (check).
//   open    (Figma `Open`)   — expanded (chevron down, content shown) vs collapsed.
// Toggling: controlled via `open` + `onOpenChange`, OR uncontrolled — omit `open`
// and the header self-toggles from `defaultOpen` (default true/expanded).
// onOpenChange fires in both modes.
// ---------------------------------------------------------------------------

type AiChatStepStatus = "in-progress" | "complete"

type AiChatStepContainerProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Figma `Status`. Default "in-progress". */
  status?: AiChatStepStatus
  /** Figma `Open`. Controlled open state — pair with `onOpenChange`. Omit for uncontrolled (see `defaultOpen`). */
  open?: boolean
  /** Uncontrolled initial open state (ignored when `open` is provided). Default true (expanded). */
  defaultOpen?: boolean
  /** Called with the next open state when the header is toggled. Fires in both controlled and uncontrolled modes. */
  onOpenChange?: (open: boolean) => void
  /** Header label (Figma "Accordion Header"). */
  title: React.ReactNode
  /** Expanded content (Figma "Accordian Content"). */
  children?: React.ReactNode
}

/**
 * @deprecated Use an `AiChatProcesses` group directly inside an
 * `AiChatThinkingBlock` instead. Kept for existing screens not yet migrated.
 */
function AiChatStepContainer({
  className,
  status = "in-progress",
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  title,
  children,
  ...props
}: AiChatStepContainerProps) {
  // Controlled when `open` is supplied; otherwise self-manage (uncontrolled) so
  // the header toggles out of the box. onOpenChange still fires in both modes.
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  const toggle = () => setOpen(!open)
  return (
    <div
      data-slot="ai-chat-step-container"
      data-status={status}
      data-open={open ? "" : undefined}
      className={cn(
        "flex w-full flex-col items-start overflow-hidden rounded-[var(--c3-style-border-radius-6)] border border-[var(--c3-style-basic-border-border)]",
        className,
      )}
      {...props}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        data-slot="ai-chat-step-header"
        className={cn(
          "flex w-full items-center gap-[var(--c3-style-spacing-12)] px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-4)] text-left",
          open ? "border-b border-[var(--c3-style-basic-border-border)]" : "",
        )}
      >
        <AiChatStatusIcon status={status === "complete" ? "complete" : "in-progress"} />
        <span className="min-w-px flex-1 truncate text-c3-regular-heading-h6 text-[var(--c3-style-basic-fg-primary)]">
          {title}
        </span>
        <span className="flex size-4 shrink-0 items-center justify-center py-[var(--c3-style-spacing-6)] text-[var(--c3-style-basic-fg-primary)]">
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </span>
      </button>
      {open ? (
        // Content slot owns its padding (px-12 to align with the header's 12px
        // inset; pt-8/pb-12 per the sibling To-Do List accordion-content
        // convention, node 45389-4236). Figma's slot (45599:25756) carries no
        // intrinsic padding — slotted content brings its own — so the component
        // owns it here to prevent per-callsite drift.
        <div
          data-slot="ai-chat-step-content"
          className="w-full px-[var(--c3-style-spacing-12)] pt-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-12)]"
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}

export { AiChatResponse, AiChatThinkingBlock, AiChatStepContainer }
export type {
  AiChatResponseProps,
  AiChatThinkingBlockProps,
  AiChatThinkingSequence,
  AiChatStepContainerProps,
  AiChatStepStatus,
}
