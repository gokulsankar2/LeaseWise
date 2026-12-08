/**
 * AiChatProcesses — the "Used N tools" tool-call disclosures in a reasoning trace.
 *
 * Its own Ion component (registry `ai-chat-processes`, doc ./ai-chat-processes.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatProcesses, AiChatProcessInstance, AiChatThinkingProcess
 * (the one parent process per thinking block; live/summary label),
 * AiChatSubAgent (the subagent entry row — opens its read-only log).
 * Figma: AI Message / AI Processes 45599-28000 · its child set AI Process
 *   Instance 45599-26222 · Sub Agent 52723-27310.
 */
import * as React from "react"
import { Bot, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { ListItem } from "./list-item"
import { formatAiChatProcessActiveLabel } from "./ai-chat-utils"
import { captureScrollAnchor } from "./ai-chat-scroll"

/** Collapse / expand animation length (grid-rows + opacity + chevron). */
const PROCESS_COLLAPSE_MS = 300

// ---------------------------------------------------------------------------
// AiChatProcessInstance — Figma "AI Chat / AI Message / AI Processes / AI Process
// Instance" 45599-26222 (re-read 2026-10-09 22:56 after the user's 2nd update).
// A collapsible "Used N tools" disclosure. Header (py-2): a REGULAR label + a
// 16px chevron that TRAILS the label (4px gap) in both states — right when
// closed, up when open. Label type depends on `Type` (re-read 2026-10-12):
// Within Thinking = C3 Regular/Body/P2 (14/20); Top-Level = C3 Regular/Label/L2
// (14/16/500); the header is 24px in both. Figma `State`: Idle = label + chevron fg-secondary; Hover =
// both fg-primary (CSS :hover on the header). Figma `Expanded` = the `open`
// prop. (Nodes 45601:10876 closed / 45601:10871 open, both a tight `flex gap-1`
// of a hugging title + shrink-0 chevron; the chevron is NOT pushed to the
// row's far edge). When open it shows the process body (an R2 14/24 description
// — the response body's size — + any tool-call cards passed as children). w-320.
//
// Figma `Type`:
//   "within-thinking" (default; symbols 45599:26221/26223, 52712:148000/148057)
//     — collapsed: gap-0, padding 0 (24px). Open: gap-8, padding 0; content gap-8.
//   "top-level" (symbols 52744:65530 Idle/True · 52744:65538 Hover/True ·
//     52744:65546 Idle/False · 52744:65554 Hover/False) — no separator.
//     Collapsed: gap-8, pb-16 (24 + 16 = 40px). Open: gap-16, pb-16.
//
// Toggling: controlled via `open` + `onOpenChange`, OR uncontrolled — omit
// `open` and the header self-toggles from `defaultOpen` (default collapsed).
// onOpenChange fires in both modes. (Figma `Open=Yes/No` are the two states;
// the runtime toggle between them is the uncontrolled behavior.)
// ---------------------------------------------------------------------------

type AiChatProcessInstanceType = "within-thinking" | "top-level"

type AiChatProcessInstanceProps = Omit<React.ComponentProps<"div">, "title"> & {
  /**
   * Figma `Type`. "within-thinking" (default) = a process inside a thinking
   * block. "top-level" = the process that wraps a response's whole trace:
   * 16px header→content gap and 16px bottom padding (no separator).
   */
  type?: AiChatProcessInstanceType
  /** Header label (Figma "Used 2 tools"). */
  label: React.ReactNode
  /** Figma `Open`. Controlled open state — pair with `onOpenChange`. Omit for uncontrolled (see `defaultOpen`). */
  open?: boolean
  /** Uncontrolled initial open state (ignored when `open` is provided). Default false (collapsed). */
  defaultOpen?: boolean
  /** Called with the next open state when the header is toggled. Fires in both controlled and uncontrolled modes. */
  onOpenChange?: (open: boolean) => void
  /** Expanded content (Figma "Accordian Content" — description + tool cards). */
  children?: React.ReactNode
  /**
   * The instance overrides the AI Response applies to its Top-Level wrapper
   * (Figma instance 52712:151845, Type=Top-Level, inside 45601:11449): padding
   * spacing/0 on ALL sides (the set's open state has pb-16) and the content
   * slot gap spacing/0 (set default 8), so the wrapped Thinking Blocks stack
   * flush and the rail stays continuous. The root gap (16, header → blocks)
   * is untouched. Content
   * inherits no text style (the blocks style their own prose). Default false.
   * You rarely set this directly — use AiChatResponse `thinkingLabel`, which
   * renders `type="top-level" flush` for you.
   */
  flush?: boolean
  /**
   * The process is working right now → the header label shimmers (`ai-shimmer`).
   * USER-APPROVED DEVIATION 2026-10-10 (no motion in Figma 45599-26222). Default
   * false. AiChatThinkingProcess sets it while `status="running"`.
   */
  active?: boolean
}

function AiChatProcessInstance({
  className,
  label,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  type = "within-thinking",
  flush = false,
  active = false,
  children,
  ...props
}: AiChatProcessInstanceProps) {
  const topLevel = type === "top-level"
  // Controlled when `open` is supplied; otherwise self-manage (uncontrolled) so
  // the header toggles out of the box. onOpenChange still fires in both modes.
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  // Keep the header at the same spot in the scroll when the USER toggles it:
  // capture its position just before the toggle, restore it in the same frame
  // once the content has re-laid out (before paint — no visible jump).
  const headerRef = React.useRef<HTMLButtonElement>(null)
  const anchorRef = React.useRef<ReturnType<typeof captureScrollAnchor>>(null)
  React.useLayoutEffect(() => {
    anchorRef.current?.restore()
    anchorRef.current = null
  }, [open])
  const toggle = () => {
    anchorRef.current = captureScrollAnchor(headerRef.current)
    setOpen(!open)
  }
  // The content clips (overflow-hidden) only while collapsed or mid-animation,
  // so at rest an open process never clips its children's focus rings. Reset
  // on every open change (controlled ones included, e.g. the response's
  // auto-collapse), released once the height transition has run.
  const [animating, setAnimating] = React.useState(false)
  const [prevOpen, setPrevOpen] = React.useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    setAnimating(true)
  }
  React.useEffect(() => {
    if (!animating) return
    const t = setTimeout(() => setAnimating(false), PROCESS_COLLAPSE_MS)
    return () => clearTimeout(t)
  }, [animating])
  return (
    <div
      data-slot="ai-chat-process-instance"
      data-open={open ? "" : undefined}
      data-type={type}
      data-flush={flush ? "" : undefined}
      data-active={active ? "" : undefined}
      className={cn(
        // Root gap 0: the Figma header → content gap (Top-Level spacing/16
        // open, 52744:65530; Within Thinking spacing/8 open, 45599:26221) is
        // the content's TOP PADDING instead, so it collapses WITH the content
        // (a root gap would snap at the start / end of the animation). Closed,
        // nothing follows the header, so the set's collapsed gaps (8 / 0)
        // never show — the at-rest geometry is unchanged.
        "flex w-full flex-col items-start gap-[var(--c3-style-spacing-0)]",
        // Bottom padding: Top-Level only — spacing/16 open AND collapsed
        // (52744:65530 / 52744:65546). Within Thinking has padding 0 in both
        // states (45599:26221 / 45599:26223). `flush` zeroes it.
        flush
          ? "p-[var(--c3-style-spacing-0)]"
          : topLevel && "pb-[var(--c3-style-spacing-16)]",
        className,
      )}
      {...props}
    >
      <button
        ref={headerRef}
        type="button"
        aria-expanded={open}
        onClick={toggle}
        data-slot="ai-chat-process-header"
        // Figma State=Idle → label + chevron fg-secondary; State=Hover (52712:148000
        // closed / 52712:148057 open) → BOTH fg-primary. Children inherit the color.
        // The Process Header frame HUGS its content (45601:10876: 104 wide = 84
        // label + 4 gap + 16 chevron), so the hit/hover area is only the label +
        // chevron — w-fit, capped at the row (max-w-full) so a long label truncates.
        // min-h-6: every variant's header is 24px (Figma 45599:26222, re-read
        // 2026-10-12) — Top-Level's 16px L2 label is centered in it (y=4), so
        // py-2 alone (→ 20px) would undershoot.
        className="flex min-h-6 w-fit max-w-full min-w-0 items-center gap-[var(--c3-style-spacing-4)] py-[var(--c3-style-spacing-2)] text-left text-[var(--c3-style-basic-fg-secondary)] hover:text-[var(--c3-style-basic-fg-primary)]"
      >
        {/* Figma label (re-read 2026-10-12, 45601:10877 / 52744:65532): Within
            Thinking = C3 Regular/Body/P2 (14/20/400); Top-Level = C3 Regular/Label/L2
            (14/16/500). Both keep the 24px header (py-2 + the 20px label / the
            row's 16px chevron + label, centered). */}
        <span
          className={cn(
            "min-w-0 truncate",
            topLevel ? "text-c3-regular-label-l2" : "text-c3-regular-body-p2",
            active && "ai-shimmer",
          )}
        >
          {label}
        </span>
        <span className="flex size-4 shrink-0 items-center justify-center">
          {/* Figma 45599:26222: Expanded=False → chevron-right; Expanded=True →
              chevron-down. One chevron-right ROTATED 90° when open (identical
              glyph to chevron-down), so it turns in step with the collapse. */}
          <ChevronRight
            className={cn(
              "size-4 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
              open && "rotate-90",
            )}
          />
        </span>
      </button>
      {/* ALWAYS mounted; collapsed animates it to 0 height. Unmounting on
          collapse would reset any live content inside — the plan trace's
          streaming prose and process ticks — so re-expanding re-streamed it,
          and collapsing mid-run stalled the turn. The height animates via
          grid-template-rows 1fr ⇄ 0fr (the same technique as the user
          message footer) with an opacity fade; collapsed content is `inert`
          (unfocusable, out of the a11y tree). Reduced motion → instant. */}
      <div
        data-slot="ai-chat-process-collapse"
        inert={!open}
        className={cn(
          "grid w-full transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        {/* The clipper: min-h-0 lets the 0fr row shrink it to 0 (the padded
            content inside can't shrink below its padding itself). */}
        <div className={cn("min-h-0 w-full", (!open || animating) && "overflow-hidden")}>
          <div
            data-slot="ai-chat-process-content"
            className={cn(
              "flex w-full flex-col",
              topLevel ? "pt-[var(--c3-style-spacing-16)]" : "pt-[var(--c3-style-spacing-8)]",
              flush
                ? "gap-[var(--c3-style-spacing-0)]"
                : // Figma Accordian Content note (45599:26178, re-read 2026-10-12):
                  // C3 Regular/Body Reading/R2 (14/24) fg-secondary — the same size
                  // as the response body.
                  "items-start gap-[var(--c3-style-spacing-8)] text-c3-regular-body-reading-r2 text-[var(--c3-style-basic-fg-secondary)]",
            )}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// AiChatThinkingProcess — the ONE thinking process a thinking block shows.
// Figma AI Response 45601:11449 (re-read 2026-10-09): it is an AI Process
// Instance (45599-26222; e.g. 52731:64327) placed DIRECTLY in the thinking
// block's content. Its content holds the step's AiChatProcessInstance rows
// DIRECTLY (Accordian Content gap-8) — never wrap them in AiChatProcesses
// (user 2026-10-09; Figma State=Idle 45601:11449). Only the
// header label is derived from `status`:
//   running  → `activeLabel` (the most recent process, e.g. "Reading ai-chat.md")
//   complete → `summary`     (e.g. "Ran 2 commands, Read 4 files" — build it
//                              with formatAiChatProcessSummary)
// It has no prose of its own. A subagent is NOT a process row — it gets an
// AiChatSubAgent row below this process (Figma Sub Agent 52723-27310), which
// opens the subagent's own read-only log.
// ---------------------------------------------------------------------------

type AiChatThinkingProcessStatus = "running" | "complete"

type AiChatThinkingProcessProps = Omit<AiChatProcessInstanceProps, "label"> & {
  /** "running" shows `activeLabel`; "complete" shows `summary`. Default "running". */
  status?: AiChatThinkingProcessStatus
  /** The most recent process (shown while running) — pass the row's own
   *  past-tense label; a string is shown in PRESENT tense ("Ran x" → "Running x")
   *  via formatAiChatProcessActiveLabel. */
  activeLabel: React.ReactNode
  /** The roll-up of every nested process (shown once complete). Falls back to `activeLabel`. */
  summary?: React.ReactNode
  /** The step's AiChatProcessInstance rows, passed DIRECTLY (content gap-8) —
   *  NOT wrapped in <AiChatProcesses>. No description/prose of its own. */
  children?: React.ReactNode
}

function AiChatThinkingProcess({
  status = "running",
  activeLabel,
  summary,
  active,
  children,
  ...props
}: AiChatThinkingProcessProps) {
  const running = status === "running"
  // The current process reads in PRESENT tense while running ("Ran x" →
  // "Running x"); rows and the completed summary stay past tense.
  const live =
    typeof activeLabel === "string" ? formatAiChatProcessActiveLabel(activeLabel) : activeLabel
  return (
    <AiChatProcessInstance
      data-thinking-process=""
      data-status={status}
      aria-busy={running || undefined}
      // Shimmers while running; pass active={false} to stop it (e.g. paused at a gate).
      active={active ?? running}
      label={<span aria-live="polite">{running ? live : (summary ?? activeLabel)}</span>}
      {...props}
    >
      {children}
    </AiChatProcessInstance>
  )
}

// ---------------------------------------------------------------------------
// AiChatProcesses — Figma "AI Chat / AI Message / AI Processes" 45599-28000.
// The column wrapper stacking one or more AiChatProcessInstance rows. Rows stack
// flush: the set's "AI Processes" slot (45599:28219) has itemSpacing 0, so two
// collapsed 28px rows occupy 56px (as drawn in AI Response 45601:11449).
// ---------------------------------------------------------------------------

function AiChatProcesses({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="ai-chat-processes"
      className={cn("flex w-full flex-col items-start gap-[var(--c3-style-spacing-0)]", className)}
      {...props}
    >
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// AiChatSubAgent — Figma "Sub Agent" 52723-27310 (AI Chat frame 43812:4091;
// re-read 2026-10-09 after the redesign). The ENTRY POINT to a subagent's chat
// log. Drawn inside a thinking block's content, BELOW its AI Processes column
// (instances 52723:27756 / 52727:26296 / 52731:54276, thinking-content gap-12).
// Composition (re-read 2026-10-09 from 52723:27310 + instances 52731:54276 /
// 52731:54598 in AI Response 45601:11449):
//   List Item (52731:57959) gap-8, items-START (Top Align on), padding 0
//     → <ListItem topAlign vSpacing={0} hSpacing={0}> (36px tall)
//   leading Lucide Icons/bot (48914:94049), 16px, basic/fg-secondary
//     → leftIcon={<Bot />} (ListItem's 16px fg-secondary icon slot)
//   List Header (48914:94050) Horizontal=no, Label Emphasis=yes, Value
//     Emphasis=NO (re-read 2026-10-09 16:53) → labelEmphasis
//     valueEmphasis={false}: L3 12/12 fg-primary "Sub Agent Name" (the
//     subagent's name) over the value P3 12/16 fg-SECONDARY "Status".
//   avatar / badges / Right Text / actions / Hover / Select / Border — hidden.
// No Card, no arrow button, no hover chrome (the old Card + Header + Ghost
// arrow composition was removed from the node). The node draws no click
// affordance; when `onOpen` is set the row stays the keyboard/click entry to
// the subagent's read-only log (drawn views 52712:144869 / 52723:27564) as a
// chrome-less role="button" with only a focus-visible ring — a code-side
// interaction, recorded in the registry parity notes.
// ---------------------------------------------------------------------------

type AiChatSubAgentProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** The subagent's name (Figma label "Sub Agent Name"). */
  title: React.ReactNode
  /** The subagent's status line (Figma value "Status"; e.g. "Completed"). */
  status?: React.ReactNode
  /** Open the subagent's log. Makes the row a (chrome-less) button. */
  onOpen?: () => void
  /** Accessible name prefix when `onOpen` is set. Default "View subagent". */
  openLabel?: string
  /**
   * The subagent is working right now → the `status` line shimmers
   * (`ai-shimmer`). USER-APPROVED DEVIATION 2026-10-11 (no motion in Figma
   * 52723-27310). Default false. The title never shimmers.
   */
  active?: boolean
}

function AiChatSubAgent({
  className,
  title,
  status,
  onOpen,
  openLabel = "View subagent",
  active = false,
  onClick,
  onKeyDown,
  ...props
}: AiChatSubAgentProps) {
  const interactive = onOpen != null
  return (
    <ListItem
      data-slot="ai-chat-sub-agent"
      topAlign
      vSpacing={0}
      hSpacing={0}
      leftIcon={<Bot aria-hidden="true" />}
      labelEmphasis
      valueEmphasis={false}
      label={title}
      value={active && status != null ? <span className="ai-shimmer">{status}</span> : status}
      data-active={active ? "" : undefined}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={
        interactive && typeof title === "string" ? `${openLabel}: ${title}` : undefined
      }
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) onOpen?.()
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (!interactive || e.defaultPrevented) return
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen?.()
        }
      }}
      className={cn(
        interactive &&
          "cursor-pointer rounded-[var(--c3-style-border-radius-4)] outline-none focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
        className,
      )}
      {...props}
    />
  )
}

export { AiChatProcesses, AiChatProcessInstance, AiChatThinkingProcess, AiChatSubAgent }
export type {
  AiChatProcessInstanceProps,
  AiChatProcessInstanceType,
  AiChatThinkingProcessProps,
  AiChatThinkingProcessStatus,
  AiChatSubAgentProps,
}
