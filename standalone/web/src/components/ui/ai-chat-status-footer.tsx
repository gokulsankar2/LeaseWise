/**
 * AiChatStatusFooter — the in-chat working / waiting / idle sparkle status line.
 *
 * Its own Ion component (registry `ai-chat-status-footer`, doc ./ai-chat-status-footer.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatStatusFooter.
 * Figma: AI Chat / Status Footer 45582-13722.
 */
import * as React from "react"

import { cn } from "@/lib/utils"
import { SparkleAiIcon } from "@/components/ui/sparkle-ai-icon"

// ---------------------------------------------------------------------------
// AiChatStatusFooter — Figma "AI Chat / Status Footer" 45582-13722.
// Figma `State` axis (re-read 2026-10-12, user-reported update — the old
// Working=Yes/No boolean is now a three-value State):
//   • State=Working (45582:13721) — the in-chat working sparkle (SparkleAiIcon
//     state="working-in-chat" = the circular star-shuffle, Figma sparkle
//     state=Start) + label "Working" (node 45582:13719) + duration (45780:11967).
//   • State=Waiting for Response (52803:44211) — the SAME animated sparkle +
//     label "Waiting for Response" (52803:44214) + duration (52803:44215). Every
//     token is identical to Working (get_variable_defs 52803:44211); only the
//     label text differs. Shown while the assistant waits on the user (a
//     question / form / plan review).
//   • State=Idle (45582:13723) — the idle sparkle ONLY (no label node; children
//     are ignored).
// Label: L2 Medium 14/16, fg-primary. Duration: P2 Regular 14/20, fg-secondary
// (e.g. "16s"). Label + duration in a gap-4 (spacing-1) row (label group
// 45780:11968 / 52803:44213). Outer row gap-8 (spacing-2), pt-0, pb-16 (spacing-4).
//
// The duration is a static text run (the Figma node shows "16s"); the caller
// supplies the formatted elapsed time via `duration`. The WORKING label
// shimmers (`ai-shimmer`, src/index.css) — USER-APPROVED DEVIATION 2026-10-10
// (scoped to the working label): Figma has no motion here (get_motion_context
// on 45582:13721 and 52803:44211 → no keyframes). The Waiting for Response
// label and the duration do not shimmer. Reduced motion → static label.
// ---------------------------------------------------------------------------

/** Figma `State`. */
type AiChatStatusFooterState = "working" | "waiting-for-response" | "idle"

const DEFAULT_LABEL: Record<Exclude<AiChatStatusFooterState, "idle">, string> = {
  working: "Working",
  "waiting-for-response": "Waiting for Response",
}

type AiChatStatusFooterProps = React.ComponentProps<"div"> & {
  /** Figma `State`. `working` → animated sparkle + "Working" + duration · `waiting-for-response` → animated sparkle + "Waiting for Response" + duration (the assistant is waiting on the user) · `idle` → idle sparkle ONLY (no label). Default `working` (or derived from the deprecated `working` boolean). */
  state?: AiChatStatusFooterState
  /** @deprecated Use `state`. `true` = `state="working"`, `false` = `state="idle"`. Ignored when `state` is set. */
  working?: boolean
  /** Status label override (L2 Medium, fg-primary). Defaults per state: "Working" (45582:13719) / "Waiting for Response" (52803:44214). IGNORED when idle (idle is sparkle-only per Figma 45582:13723). */
  children?: React.ReactNode
  /** Elapsed-time run shown after the label while working / waiting (P2 Regular, fg-secondary; Figma 45780:11967 / 52803:44215, e.g. "16s"). */
  duration?: React.ReactNode
}

function AiChatStatusFooter({
  className,
  state,
  working,
  children,
  duration,
  ...props
}: AiChatStatusFooterProps) {
  const resolved: AiChatStatusFooterState =
    state ?? (working === false ? "idle" : "working")
  const active = resolved !== "idle"
  // Idle (45582:13723) is the sparkle icon ONLY — the symbol has no label node.
  const label = active ? (children ?? DEFAULT_LABEL[resolved]) : null

  return (
    <div
      data-slot="ai-chat-status-footer"
      data-state={resolved}
      data-working={resolved === "working" ? "" : undefined}
      className={cn(
        "flex items-center gap-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-16)]",
        className,
      )}
      {...props}
    >
      <SparkleAiIcon state={active ? "working-in-chat" : "idle"} className="size-4 shrink-0" />
      {active ? (
        // Label group (Figma 45780:11968 / 52803:44213): status label + optional
        // elapsed time, gap-4 (spacing-1). max-h-4 (16px) is ON the Figma node:
        // it clamps the row to the L2 label's 16px line box even though the P2
        // duration run has a 20px line-height, so every state stays 32px tall
        // (45582:13721 / 52803:44211 / 45582:13723) and the thread doesn't shift
        // on a state switch.
        <span className="flex max-h-4 items-center gap-[var(--c3-style-spacing-4)] whitespace-nowrap">
          <span
            className={cn(
              "text-c3-regular-label-l2 text-[var(--c3-style-basic-fg-primary)]",
              resolved === "working" && "ai-shimmer",
            )}
          >
            {label}
          </span>
          {duration != null ? (
            <span className="text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]">
              {duration}
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  )
}

export { AiChatStatusFooter }
export type { AiChatStatusFooterProps, AiChatStatusFooterState }
