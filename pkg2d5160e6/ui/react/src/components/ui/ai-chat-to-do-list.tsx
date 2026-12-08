/**
 * AiChatToDoList — the agent's plan (pinned in the AiChat sticky slot while it runs).
 *
 * Its own Ion component (registry `ai-chat-to-do-list`, doc ./ai-chat-to-do-list.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatToDoList, AiChatToDoItem.
 * Figma: AI Chat plan set 52708-135947 (State Collapsed 45389-4305 / Expanded 52762-60111) ·
 * List Item 45389-4304 (AiChatToDoItem — now a data row, see below).
 */
import * as React from "react"
import { ChevronDown, ChevronUp } from "lucide-react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { Button } from "./button"
import { Card } from "./card"
import { CircularProgressIndicator } from "./circular-progress-indicator"
import { ListItem } from "./list-item"
import { ListItemGroup } from "./list-item-group"
import { AiChatStatusIcon, STICKY_CARD_SHADOW } from "./ai-chat-shared"
import type { AiChatStatus } from "./ai-chat-shared"

// ---------------------------------------------------------------------------
// AiChatToDoItem — Figma "AI Chat / To-Do List / List Item" 45389-4304.
// One task row: a 16px status glyph + a label. py-4, gap-8.
//   not-started → circle,       label P3 fg-secondary
//   complete    → circle-check, label P3 fg-secondary
//   in-progress → spinner,      label L3 (medium) fg-primary
// Listed inside AiChatToDoList when Expanded (and counted for its progress).
// ---------------------------------------------------------------------------

type AiChatToDoItemProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Figma `Status`. Default "not-started". */
  status?: AiChatStatus
  /** The task label. */
  children?: React.ReactNode
}

function AiChatToDoItem({
  className,
  status = "not-started",
  children,
  ...props
}: AiChatToDoItemProps) {
  const isActive = status === "in-progress"
  return (
    <div
      data-slot="ai-chat-todo-item"
      data-status={status}
      className={cn(
        "flex items-center gap-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-4)]",
        className,
      )}
      {...props}
    >
      <AiChatStatusIcon status={status} />
      <span
        className={cn(
          "min-w-px flex-1",
          isActive
            ? "text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-primary)]"
            : "text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]",
        )}
      >
        {children}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// AiChatToDoList — Figma "AI Chat" plan set 52708-135947, axis State
// {Collapsed 45389:4305 (368×68, default), Expanded 52762:60111 (368×148)}
// (re-read 2026-10-10 10:01).
// Card / Card Base (44805:6441; Media=no, Selected=No) → <Card size="md">: Card Slot
//   p-16 gap-12; Card Content flex-col gap-8.
//   header — List Item (48914:90005; Top Align=on, H/V Spacing=0, Left Icon=on,
//     Actions=on, Bottom Border=off) → <ListItem topAlign vSpacing={0} hSpacing={0}>:
//       leftIcon  Circular Progress Indicator (52762:57982) — value = complete/total
//       label "Plan: Plan Name"      L3 fg-primary   (labelEmphasis)
//       value "1/3 steps completed"  P3 fg-secondary (valueEmphasis={false}), stacked
//       actions Ghost Icon Button neutral sm (28px) — chevron-down (Collapsed) /
//         chevron-up (Expanded); toggles the state.
//   Expanded only — List Item Group (Type=Compact, Vertical) of
//     AiChatToDoItem rows (45389:4304), 24px each, gap-0.
// Carries its OWN elevation (STICKY_CARD_SHADOW = Shadow/default/2xl) — the Figma
// Sticky Section's drop-shadow follows the card's rounded outline, so the shadow
// lives on this card, NOT on the generic sticky wrapper.
// ---------------------------------------------------------------------------

type AiChatToDoListProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** The plan's name. Rendered as "Plan: {title}" (Figma label "Plan: Plan Name", L3). Required. */
  title: React.ReactNode
  /**
   * The line under the title (Figma value "1/3 steps completed", P3 fg-secondary).
   * Defaults to "{complete}/{total} steps completed" counted from the
   * AiChatToDoItem children. Pass a node to override, or `false` to hide.
   */
  subtitle?: React.ReactNode | false
  /** Figma `State` — true = Expanded, false = Collapsed. Controlled when set (pair with `onOpenChange`). */
  open?: boolean
  /** Uncontrolled initial state (ignored when `open` is set). Default false (Collapsed, the Figma default). */
  defaultOpen?: boolean
  /** Called with the next open state when the chevron is toggled (both modes). */
  onOpenChange?: (open: boolean) => void
  /** The task rows (AiChatToDoItem) — listed when Expanded; also counted for the progress. */
  children?: React.ReactNode
}

function planSummary(children: React.ReactNode) {
  const items = React.Children.toArray(children).filter(
    (c): c is React.ReactElement<AiChatToDoItemProps> =>
      React.isValidElement(c) && c.type === AiChatToDoItem,
  )
  const total = items.length
  const done = items.filter((c) => c.props.status === "complete").length
  return { total, done }
}

function AiChatToDoList({
  className,
  title,
  subtitle,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
  ...props
}: AiChatToDoListProps) {
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  const { total, done } = planSummary(children)
  const line =
    subtitle === undefined ? (total > 0 ? `${done}/${total} steps completed` : null) : subtitle || null
  const pct = total > 0 ? (done / total) * 100 : 0
  return (
    <Card
      size="md"
      data-slot="ai-chat-todo-list"
      data-open={open ? "" : undefined}
      className={cn(
        // Figma draws the card border as an INSIDE stroke overlapping Card Slot's
        // p-16 (content at x=16/y=16 from the OUTER edge; 68 / 148px tall). A CSS
        // border adds to the box, so the padding is spacing-16 − 1px.
        "p-[calc(var(--c3-style-spacing-16)_-_1px)]",
        STICKY_CARD_SHADOW,
        className,
      )}
      {...props}
    >
      <div className="flex w-full flex-col gap-[var(--c3-style-spacing-8)]">
        <ListItem
          data-slot="ai-chat-todo-header"
          topAlign
          vSpacing={0}
          hSpacing={0}
          leftIcon={<CircularProgressIndicator value={pct} aria-label="Plan progress" />}
          label={<>Plan: {title}</>}
          value={line ?? undefined}
          labelEmphasis
          valueEmphasis={false}
          actions={
            <Button
              variant="ghost"
              appearance="neutral"
              size="icon-sm"
              aria-label={open ? "Collapse plan" : "Expand plan"}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <ChevronUp /> : <ChevronDown />}
            </Button>
          }
        />
        {open ? (
          <ListItemGroup data-slot="ai-chat-todo-items" type="compact">
            {children}
          </ListItemGroup>
        ) : null}
      </div>
    </Card>
  )
}

export { AiChatToDoList, AiChatToDoItem }
export type { AiChatToDoListProps, AiChatToDoItemProps }
