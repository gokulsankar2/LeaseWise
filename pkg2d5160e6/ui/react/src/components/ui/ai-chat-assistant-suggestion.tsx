/**
 * AiChatAssistantSuggestion — a sparkle suggestion pill.
 *
 * Its own Ion component (registry `ai-chat-assistant-suggestion`, doc ./ai-chat-assistant-suggestion.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatAssistantSuggestion.
 * Figma: AI Chat / Assistant Suggestion 44644-1913.
 */
import * as React from "react"

import { cn } from "@/lib/utils"
import { SparkleAiIcon } from "@/components/ui/sparkle-ai-icon"

// ---------------------------------------------------------------------------
// AiChatAssistantSuggestion — Figma "AI Chat / Assistant Suggestion" 44644-1913.
// A clickable suggestion pill: bg-secondary, border-border, radius-4, px-8 py-6,
// min-h-32. A 14px sparkle mark + an L2 label (fg-primary). Rendered as a button.
// ---------------------------------------------------------------------------

type AiChatAssistantSuggestionProps = Omit<
  React.ComponentProps<"button">,
  "children"
> & {
  /** The suggestion text (Figma "Assistant Suggestion"). */
  children?: React.ReactNode
}

function AiChatAssistantSuggestion({
  className,
  children,
  ...props
}: AiChatAssistantSuggestionProps) {
  return (
    <button
      type="button"
      data-slot="ai-chat-assistant-suggestion"
      className={cn(
        "flex min-h-8 min-w-20 items-center gap-[var(--c3-style-spacing-8)] overflow-hidden rounded-[var(--c3-style-border-radius-4)] border border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-secondary)] px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-6)] text-left",
        className,
      )}
      {...props}
    >
      <SparkleAiIcon state="idle" className="size-3.5 shrink-0" width={14} height={14} />
      <span className="min-w-px flex-1 text-c3-regular-label-l2 text-[var(--c3-style-basic-fg-primary)]">
        {children}
      </span>
    </button>
  )
}

export { AiChatAssistantSuggestion }
export type { AiChatAssistantSuggestionProps }
