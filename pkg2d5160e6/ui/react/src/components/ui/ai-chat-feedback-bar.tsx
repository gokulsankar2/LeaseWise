/**
 * AiChatFeedbackBar — timestamp + feedback / token metadata under a message.
 *
 * Its own Ion component (registry `ai-chat-feedback-bar`, doc ./ai-chat-feedback-bar.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatFeedbackBar.
 * Figma: AI Chat / FeedbackMetadataBar 45575-12850.
 */
import * as React from "react"
import { Copy, Reply, ThumbsDown, ThumbsUp } from "lucide-react"

import { cn } from "@/lib/utils"
import { GhostIconButton } from "./ai-chat-shared"

// ---------------------------------------------------------------------------
// AiChatFeedbackBar — Figma "AI Chat / FeedbackMetadataBar" 45575-12850.
// Two orientations:
//   left  (Figma Orientation=Left 45575:12849) — leading feedback actions, in
//                                      Figma order (re-read 2026-10-10):
//                                      copy 45575:12838 · reply 52771:68667 ·
//                                      thumbs up 45575:12839 · thumbs down
//                                      45575:12840 (12px, gap-8) + timestamp +
//                                      "• N tokens". Used under an AI response.
//                                      Reply (`onReply`) quotes the response
//                                      into the composer's Quote Bar.
//   right (Figma Orientation=Right) — timestamp + a trailing action slot (12px).
//                                      Used under a user message (hover).
// min-h-24, gap-16. Text = P3 fg-secondary.
// ---------------------------------------------------------------------------

type AiChatFeedbackOrientation = "left" | "right"

type AiChatFeedbackBarProps = React.ComponentProps<"div"> & {
  /** Figma `Orientation`. Default "right". */
  orientation?: AiChatFeedbackOrientation
  /** Timestamp text (Figma "10:32am"). */
  timestamp?: React.ReactNode
  /** Token-usage text, left orientation only (Figma "1543 tokens"). */
  tokenUsage?: React.ReactNode
  /** Figma `actions` — left: leading feedback icons; default = copy / reply / thumbs up / thumbs down. */
  leftActions?: React.ReactNode
  /** Figma right-orientation trailing action slot. */
  rightActions?: React.ReactNode
  /** Default left actions only: fired by the Copy action. */
  onCopy?: () => void
  /** Default left actions only: fired by the Reply action (Figma 52771:68667) — quote this response into the composer. */
  onReply?: () => void
  /** Default left actions only: render the Reply action. Default true. Pass false where the
   *  response can't be replied to — e.g. a subagent's read-only log (no composer to quote into). */
  showReply?: boolean
}

function AiChatFeedbackBar({
  className,
  orientation = "right",
  timestamp,
  tokenUsage,
  leftActions,
  rightActions,
  onCopy,
  onReply,
  showReply = true,
  ...props
}: AiChatFeedbackBarProps) {
  const isLeft = orientation === "left"

  const defaultLeftActions = (
    <>
      <GhostIconButton size="icon-sm" className="size-3" aria-label="Copy" onClick={onCopy}>
        <Copy className="size-3" />
      </GhostIconButton>
      {showReply ? (
        <GhostIconButton size="icon-sm" className="size-3" aria-label="Reply" onClick={onReply}>
          <Reply className="size-3" />
        </GhostIconButton>
      ) : null}
      <GhostIconButton size="icon-sm" className="size-3" aria-label="Good response">
        <ThumbsUp className="size-3" />
      </GhostIconButton>
      <GhostIconButton size="icon-sm" className="size-3" aria-label="Bad response">
        <ThumbsDown className="size-3" />
      </GhostIconButton>
    </>
  )

  return (
    <div
      data-slot="ai-chat-feedback-bar"
      data-orientation={orientation}
      className={cn(
        "flex min-h-6 items-center gap-[var(--c3-style-spacing-16)]",
        className,
      )}
      {...props}
    >
      {isLeft ? (
        <div data-slot="ai-chat-feedback-actions" className="flex items-center gap-[var(--c3-style-spacing-8)]">
          {leftActions ?? defaultLeftActions}
        </div>
      ) : null}

      {(timestamp != null || (isLeft && tokenUsage != null)) ? (
        <div className="flex items-center gap-1 whitespace-nowrap text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]">
          {timestamp != null ? <span>{timestamp}</span> : null}
          {isLeft && tokenUsage != null ? (
            <>
              <span aria-hidden="true">•</span>
              <span>{tokenUsage}</span>
            </>
          ) : null}
        </div>
      ) : null}

      {!isLeft && rightActions != null ? (
        <div data-slot="ai-chat-feedback-actions" className="flex items-center gap-[var(--c3-style-spacing-8)]">
          {rightActions}
        </div>
      ) : null}
    </div>
  )
}

export { AiChatFeedbackBar }
export type { AiChatFeedbackBarProps, AiChatFeedbackOrientation }
