/**
 * AiChatEmptyState — the AI-specific "What can I help you with today?" prompt.
 *
 * Its own Ion component (registry `ai-chat-empty-state`, doc ./ai-chat-empty-state.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatEmptyState. NOT the generic EmptyState (./empty-state.tsx).
 * Figma: AI Chat / Empty State 46241-11004.
 */
import * as React from "react"

import { cn } from "@/lib/utils"
import { SparkleAiIcon } from "@/components/ui/sparkle-ai-icon"

// ---------------------------------------------------------------------------
// AiChatEmptyState — Figma "AI Chat / Empty State" 46241-11004. Two sizes:
//   sm (Figma Size=sm) — sparkle 32px, title H5-regular 16/24, gap-24.
//   lg (Figma Size=lg) — sparkle 48px, title H1-bold 30/36, gap-32.
// Centered column, no surface. Title default "What can I help you with today?".
// The sparkle is the static idle mark (SparkleAiIcon state="idle").
// ---------------------------------------------------------------------------

type AiChatEmptyStateSize = "sm" | "lg"

type AiChatEmptyStateProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Figma `Size`. Default "sm". */
  size?: AiChatEmptyStateSize
  /** The prompt line. Default "What can I help you with today?". */
  title?: React.ReactNode
}

function AiChatEmptyState({
  className,
  size = "sm",
  title = "What can I help you with today?",
  ...props
}: AiChatEmptyStateProps) {
  const isLg = size === "lg"
  return (
    <div
      data-slot="ai-chat-empty-state"
      data-size={size}
      className={cn(
        "flex flex-col items-center justify-center",
        isLg ? "gap-[var(--c3-style-spacing-32)]" : "gap-[var(--c3-style-spacing-24)]",
        className,
      )}
      {...props}
    >
      <SparkleAiIcon
        state="idle"
        className={cn("shrink-0", isLg ? "size-12" : "size-8")}
        width={isLg ? 48 : 32}
        height={isLg ? 48 : 32}
      />
      <p
        data-slot="ai-chat-empty-state-title"
        className={cn(
          "text-center font-sans text-[color:var(--c3-style-basic-fg-primary)]",
          isLg ? "text-c3-bold-heading-h1" : "text-c3-regular-heading-h5",
        )}
      >
        {title}
      </p>
    </div>
  )
}

export { AiChatEmptyState }
export type { AiChatEmptyStateProps, AiChatEmptyStateSize }
