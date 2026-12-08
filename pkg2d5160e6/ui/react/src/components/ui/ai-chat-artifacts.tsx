/**
 * AI Chat artifacts — the rich objects an assistant response can hand back in
 * its result body: an artifact card (tool page shortcut or a built artifact), a
 * suggested agentic task, and inline secondary links.
 *
 * Its own Ion component (registry `ai-chat-artifacts`, doc ./ai-chat-artifacts.md),
 * part of the AI Chat family. Import from "@/components/ui/ai-chat" (the family
 * barrel) or from this file directly.
 *
 * Contains: AiChatArtifactCard, AiChatSuggestedTask, AiChatSecondaryLink.
 * Figma: "Artifact Examples" frame 52744-68558 (C3-Ion-Library---9.x) — a usage
 * frame of examples, not a component set. Read 2026-10-09:
 *
 *   Tool Page        52744:68639  Card / Card Example (Card Base Media=no, bg-primary)
 *                                 → List Item: Avatar Square Icon 36 (deco/slate/bg,
 *                                   Lucide app-window-mac) · List Header (Label
 *                                   Emphasis=yes, Value Emphasis=no) · Ghost Icon
 *                                   Button neutral sm (Lucide arrow-right)
 *   Suggested Tasks  52744:68650 / 52744:68661  Card / Card Example (bg-secondary)
 *                                 → List Item (items-start): AI Chat / Sparkle Idle
 *                                   16 (NOT built — approved deviation, user
 *                                   2026-10-09) · List Header · Action Group (Scenario=Header,
 *                                   Size=sm): Outline Button neutral sm "Start" +
 *                                   utility Ghost Icon Button neutral sm (Lucide x)
 *   Artifacts        52744:68670 (bot, deco/purple/bg) · 52744:68679 (database,
 *                                   deco/indigo/bg) · 52744:68688 (box, deco/slate/bg,
 *                                   + 148px "upper image" media) — Avatar Square Icon
 *                                   36-lg · List Header · Ghost Icon Button (ellipsis)
 *   Secondary Links  52744:68689…68700  Link style=primary size=md Underline=Persistant;
 *                                   Files/Folders no icon · Tool Pages left app-window ·
 *                                   Artifacts left box/bot/database · Documentation left
 *                                   circle-question-mark · External Links right
 *                                   external-link
 *
 * Every visual part is a shipped component (Card, ListItem, Avatar, Button,
 * ActionGroup, Link), configured as the node draws it. Place these in
 * the `AiChatResponse` result body (its `children`), never in `thinking`.
 */
import * as React from "react"
import {
  AppWindowMac,
  ArrowRight,
  Bot,
  Box,
  CircleQuestionMark,
  Database,
  Ellipsis,
  ExternalLink,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { ActionGroup } from "./action-group"
import { Avatar } from "./avatar"
import { Button } from "./button"
import { Card, CardMedia } from "./card"
import { Link, type LinkProps } from "./link"
import { ListItem } from "./list-item"

// Figma Card Base draws its 1px border as an INSIDE stroke (strokesIncludedInLayout
// = false): the Card Slot's 16px padding is measured from the OUTER edge, so the
// card is 68px tall (16 + 36 + 16). A CSS border adds 1px per side, so each padded
// edge is token − 1px (same correction as AiChatFileChanges / AiChatToDoList).
const SLOT_PADDING = "p-[calc(var(--c3-style-spacing-16)_-_1px)]"

// The List Item's own label/value are single-line in Figma (whitespace-nowrap).
// Truncate both instead of overflowing (AGENTS.md → "Text overflow"): let the
// ListHeader label wrapper shrink, and ellipsize the text inside it.
const TRUNCATE_ROW =
  "min-w-0 [&_[data-slot=list-header]]:min-w-0 [&_[data-slot=list-header-label]]:min-w-0 [&_[data-slot=list-header-label]]:shrink [&_[data-slot=list-header-label-text]]:min-w-0"

// ---------------------------------------------------------------------------
// AiChatArtifactCard — Tool Page (52744:68639) and Artifacts (52744:68670 /
// 52744:68679 / 52744:68688) examples.
// ---------------------------------------------------------------------------

/** Avatar fill per Figma example: Tool Page + Application = slate, Agent = purple, Data Model = indigo. */
type AiChatArtifactDecoration = "slate" | "purple" | "indigo"

// Avatar's SCSS owns its background (unlayered), so the per-example deco fill
// needs the important modifier to win over it.
const DECORATION_BG: Record<AiChatArtifactDecoration, string> = {
  slate: "bg-[var(--c3-style-deco-slate-bg)]!",
  purple: "bg-[var(--c3-style-deco-purple-bg)]!",
  indigo: "bg-[var(--c3-style-deco-indigo-bg)]!",
}

type AiChatArtifactCardProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Artifact / tool page name (Figma List Header label, L3 fg-primary). */
  title: React.ReactNode
  /** Secondary line (Figma value, P3 fg-secondary) — e.g. "Shortcut", "Last edited 1m ago". */
  description?: React.ReactNode
  /** Lucide glyph shown in the 36px square avatar (e.g. <AppWindowMac/>, <Bot/>, <Database/>, <Box/>). */
  icon: React.ReactNode
  /** Avatar fill. Default "slate". */
  decoration?: AiChatArtifactDecoration
  /** Optional preview image URL — renders the Figma "upper image" (148px, full bleed) above the row. */
  imageSrc?: string
  /** Alt text for `imageSrc`. Default "" (decorative). */
  imageAlt?: string
  /**
   * Trailing action (Figma `actions` slot). Pass a ghost neutral `icon-sm` Button —
   * `<AiChatArtifactCardAction kind="open" />` (arrow-right, Tool Page) or
   * `kind="more"` (ellipsis, Artifacts).
   */
  action?: React.ReactNode
}

function AiChatArtifactCard({
  className,
  title,
  description,
  icon,
  decoration = "slate",
  imageSrc,
  imageAlt = "",
  action,
  ...props
}: AiChatArtifactCardProps) {
  return (
    <Card
      data-slot="ai-chat-artifact-card"
      data-decoration={decoration}
      className={cn("gap-0 p-0", className)}
      {...props}
    >
      {imageSrc ? (
        // Figma "upper image" slot: 148px tall from the card's outer top edge
        // (the inside-stroke border overlaps it), so 148 − 1px inside the CSS border.
        <CardMedia
          data-slot="ai-chat-artifact-card-media"
          src={imageSrc}
          alt={imageAlt}
          className="m-0 h-[calc(148px_-_1px)] shrink-0"
        />
      ) : null}
      <div
        data-slot="ai-chat-artifact-card-body"
        className={cn(
          SLOT_PADDING,
          // Below the image the slot's top edge is the image, not the border.
          imageSrc && "pt-[var(--c3-style-spacing-16)]",
        )}
      >
        <ListItem
          className={TRUNCATE_ROW}
          vSpacing={0}
          hSpacing={0}
          labelEmphasis
          valueEmphasis={false}
          label={<span className="truncate">{title}</span>}
          value={description}
          valueClassName="truncate"
          avatar={
            <Avatar
              shape="rounded"
              size="lg"
              type="icon"
              className={DECORATION_BG[decoration]}
              // Figma paints the avatar glyph basic/fg/primary.
              icon={<span className="inline-flex text-[var(--c3-style-basic-fg-primary)]">{icon}</span>}
            />
          }
          actions={action}
        />
      </div>
    </Card>
  )
}

type AiChatArtifactCardActionProps = Omit<
  React.ComponentProps<typeof Button>,
  "children" | "asChild"
> & {
  /** "open" = arrow-right (Tool Page 52744:68639); "more" = ellipsis (Artifacts 52744:68670). */
  kind: "open" | "more"
  /** Render the action as a link to this URL (an `<a>` styled as the same icon button). */
  href?: string
}

/** The card's trailing ghost neutral 28px icon button (Figma Ghost Icon Button style=neutral size=sm). */
function AiChatArtifactCardAction({ kind, href, ...props }: AiChatArtifactCardActionProps) {
  const glyph = kind === "open" ? <ArrowRight /> : <Ellipsis />
  return (
    <Button
      variant="ghost"
      appearance="neutral"
      size="icon-sm"
      aria-label={kind === "open" ? "Open" : "More actions"}
      asChild={href != null}
      {...props}
    >
      {href != null ? <a href={href}>{glyph}</a> : glyph}
    </Button>
  )
}

// ---------------------------------------------------------------------------
// AiChatSuggestedTask — Suggested Tasks (52744:68650 / 52744:68661).
// ---------------------------------------------------------------------------

type AiChatSuggestedTaskProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** The task (Figma label, e.g. "Retry 5 Failed Jobs"). */
  title: React.ReactNode
  /** Secondary line. Default "Suggested Agentic Task" (Figma value text). */
  description?: React.ReactNode
  /** Start button label. Default "Start". */
  startLabel?: React.ReactNode
  /** Called when the user starts the task. */
  onStart?: () => void
  /** Called when the user dismisses the suggestion (the X). Omit to hide the dismiss button. */
  onDismiss?: () => void
}

function AiChatSuggestedTask({
  className,
  title,
  description = "Suggested Agentic Task",
  startLabel = "Start",
  onStart,
  onDismiss,
  ...props
}: AiChatSuggestedTaskProps) {
  return (
    <Card
      data-slot="ai-chat-suggested-task"
      // Figma Card Base fill override: basic/bg/secondary.
      className={cn("gap-0 bg-[var(--c3-style-basic-bg-secondary)]", SLOT_PADDING, className)}
      {...props}
    >
      <ListItem
        className={TRUNCATE_ROW}
        // Figma List Item is items-start (actions pinned to the top).
        topAlign
        vSpacing={0}
        hSpacing={0}
        labelEmphasis
        valueEmphasis={false}
        label={<span className="truncate">{title}</span>}
        value={description}
        valueClassName="truncate"
        // APPROVED DEVIATION (user 2026-10-09): no leading sparkle. Figma
        // 52744:68650 / 68661 draws an AI Chat / Sparkle Idle 16 here.
        actions={
          <ActionGroup
            scenario="header"
            size="sm"
            secondary={<Button variant="outline" appearance="neutral" onClick={onStart}>{startLabel}</Button>}
            iconActions={
              onDismiss ? (
                <Button
                  variant="ghost"
                  appearance="neutral"
                  size="icon-sm"
                  aria-label="Dismiss"
                  onClick={onDismiss}
                >
                  <X />
                </Button>
              ) : undefined
            }
          />
        }
      />
    </Card>
  )
}

// ---------------------------------------------------------------------------
// AiChatSecondaryLink — Secondary Links (52744:68689…68700).
// ---------------------------------------------------------------------------

/**
 * What the link points at — picks the icon the Figma examples draw:
 *   file / folder   → no icon (52744:68689 "asset/filename.png", 52744:68693 "Folder/")
 *   tool-page       → leading app-window-mac (52744:68699)
 *   application     → leading box (52744:68694)
 *   agent           → leading bot (52744:68697)
 *   data-model      → leading database (52744:68698)
 *   documentation   → leading circle-question-mark (52744:68696)
 *   external        → trailing external-link (52744:68690), opens in a new tab
 */
type AiChatSecondaryLinkKind =
  | "file"
  | "folder"
  | "tool-page"
  | "application"
  | "agent"
  | "data-model"
  | "documentation"
  | "external"

const LEADING_ICON: Partial<Record<AiChatSecondaryLinkKind, React.ReactNode>> = {
  "tool-page": <AppWindowMac />,
  application: <Box />,
  agent: <Bot />,
  "data-model": <Database />,
  documentation: <CircleQuestionMark />,
}

type AiChatSecondaryLinkProps = Omit<
  LinkProps,
  "variant" | "size" | "underline" | "leadingIcon" | "trailingIcon" | "asChild"
> & {
  kind: AiChatSecondaryLinkKind
}

function AiChatSecondaryLink({ kind, target, rel, ...props }: AiChatSecondaryLinkProps) {
  const external = kind === "external"
  return (
    <Link
      data-slot="ai-chat-secondary-link"
      data-kind={kind}
      // Figma Link style=primary size=md Underline=Persistant (re-read 2026-10-12; L2 14/16, fg-primary, 16px glyphs).
      variant="primary"
      size="md"
      underline="persistant"
      leadingIcon={LEADING_ICON[kind]}
      trailingIcon={external ? <ExternalLink /> : undefined}
      target={target ?? (external ? "_blank" : undefined)}
      rel={rel ?? (external ? "noopener noreferrer" : undefined)}
      {...props}
    />
  )
}

export { AiChatArtifactCard, AiChatArtifactCardAction, AiChatSuggestedTask, AiChatSecondaryLink }
export type {
  AiChatArtifactCardProps,
  AiChatArtifactCardActionProps,
  AiChatArtifactDecoration,
  AiChatSuggestedTaskProps,
  AiChatSecondaryLinkProps,
  AiChatSecondaryLinkKind,
}
