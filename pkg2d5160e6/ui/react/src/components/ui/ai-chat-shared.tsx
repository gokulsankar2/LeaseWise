/**
 * AiChat — shared internals (registry `ai-chat` → code.parts; NOT a component).
 *
 * Internal building blocks shared by the AI Chat component files. Not documented
 * on their own; `GhostIconButton` is public only as `AiChatGhostIconButton` (via
 * the ai-chat barrel). Figma: ghost icon button 46764-59355 · status glyphs
 * (lucide circle / circle-check / loader-circle) used by step container + to-do.
 */
import * as React from "react"
import { Circle, CircleCheck } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

// ---------------------------------------------------------------------------
// Shared ghost / solid icon buttons (Figma "Ghost Icon Button" 46764-59355 and
// "Solid Icon Button"): 16px glyph. Ghost = neutral ghost Button icon-md; the
// composer send button is a solid accent Button icon-md (bg-accent-inverse).
// ---------------------------------------------------------------------------

function GhostIconButton({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      variant="ghost"
      appearance="neutral"
      size="icon-md"
      className={cn("size-7 rounded-[var(--c3-style-border-radius-4)]", className)}
      {...props}
    >
      {children}
    </Button>
  )
}

// Elevation for whatever card occupies the AiChat sticky slot — Figma Sticky
// Section 52153-24468 drop shadow = effect style Shadow/default/2xl
// (0 25px 50px -12px #0a0a0a1a). Applied on the CARD (AiChatToDoList,
// AiChatPinnedMessage) — not the full-width sticky wrapper — so the shadow
// hugs the card's rounded outline. Shared so both sticky cards stay identical.
const STICKY_CARD_SHADOW = "shadow-[var(--c3-style-shadow-default-2xl)]"

// ---------------------------------------------------------------------------
// AiChatStatusIcon — shared 16px status glyph used by the Step Container and the
// To-Do List item. Figma uses lucide `circle-check` (Complete), a spinning
// `loader-circle` (In Progress → the built <Spinner variant="circle">), and
// `circle` (Not Started). Complete + In Progress are fg-primary; Not Started is
// fg-secondary (#737373 — Figma plan set 52708-135947, Status=Not Started glyph).
// ---------------------------------------------------------------------------

type AiChatStatus = "not-started" | "in-progress" | "complete"

function AiChatStatusIcon({
  status,
  className,
}: {
  status: AiChatStatus
  className?: string
}) {
  const base = cn("size-4 shrink-0 text-[var(--c3-style-basic-fg-primary)]", className)
  if (status === "complete") return <CircleCheck className={base} strokeWidth={2} aria-hidden="true" />
  if (status === "in-progress")
    // The built Spinner (Figma Spinner/Icon `circle` variant): 16px fg-primary
    // lucide loader-circle, spin gated by prefers-reduced-motion.
    return <Spinner variant="circle" size="md" tone="fg-primary" className={cn("shrink-0", className)} aria-hidden="true" />
  return (
    <Circle
      className={cn("size-4 shrink-0 text-[var(--c3-style-basic-fg-secondary)]", className)}
      strokeWidth={2}
      aria-hidden="true"
    />
  )
}

export { GhostIconButton, STICKY_CARD_SHADOW, AiChatStatusIcon }
export type { AiChatStatus }
