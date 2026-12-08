/**
 * AiChatUserMessage — the user's thread bubble (+ the pinned top-of-chat prompt).
 *
 * Its own Ion component (registry `ai-chat-user-message`, doc ./ai-chat-user-message.md), part of the AI
 * Chat family. Import from "@/components/ui/ai-chat" (the family barrel — every
 * AI Chat component is re-exported there) or from this file directly.
 *
 * Contains: AiChatUserMessage, AiChatPinnedMessage.
 * Figma: user message 45575-12897 · pinned message (Sticky Section → Message)
 *   52153-24487.
 */
import * as React from "react"
import { BotMessageSquare, Copy, TextQuote, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { GhostIconButton, STICKY_CARD_SHADOW } from "./ai-chat-shared"
import { AiChatFeedbackBar } from "./ai-chat-feedback-bar"

// ---------------------------------------------------------------------------
// AiChatUserMessage — Figma "AI Chat / User Message" 45575-12897.
// A right-aligned bubble. Container: items-end; by default pl-40 (spacing-10) so
// the bubble never spans the full width. Message bubble: bg-basic-bg-accent
// (#eff6ff), 1px opacity-accent-10 (Figma opacity-accent-lighter #2563eb1a) border, p-4, radius 8/8/8/2 (br is
// xs=2px); body text P2 fg-primary, inner padding px-12 py-8.
//
// Figma `Screen Size` axis — in Figma the ONLY thing it changes is the bubble's
// max-width (sm 45575:12817/12780 → 320px; md 45575:12903/12906 → 752px).
// APPROVED DEVIATION (designer request): both sizes now cap the bubble at 80% of
// the chat content column instead; `screenSize` is kept for API compatibility.
//
// Figma `Short Text?` axis (node 45575-12897) — controls the left inset + width:
//   Yes (default, root 45575:12827) → bubble sized to content, right-aligned,
//     max-w-[80%] (deviation: replaces Figma's root pl-10 / 40px inset).
//   No  (root 45895:27995)          → root px-0, bubble + message row w-full
//     (full-width prompt filling the column). This is also the form the auto-
//     pinned (sticky) prompt morphs into (see the root className note below).
//
// Slots (Figma non-variant props):
//   files   — Figma `File List` — attachment pills above the bubble (sent style).
//   quote   — Figma `Quote Bar` — a quoted-text strip inside the bubble.
//   sentByAgent — Figma `Type=Sent by Agent` (52878:93955 / 93967 / 93979 /
//             93991): a prompt the MAIN agent sent to a subagent. Swaps the
//             Quote Bar for a "Sent by Parent Bar" (52878:93960) — same chrome as
//             the quote bar, Lucide bot-message-square 12px + P3 fg-secondary
//             label. No quote, no queue chip; the footer is unchanged.
//   queued  — Figma `Queued` (node 45816:7531) — stacks an "In Queue" chip ON
//             TOP of the message text inside the bubble (both shown; the chip's
//             X fires onDequeue). Queued messages have NO footer.
//   footer  — Figma hover footer. On every NON-queued message the footer slot
//             ALWAYS renders and reserves its height (min-h-24); the bar is
//             hidden on idle and revealed on message hover / focus-within (Figma
//             node 45601:15695 keeps a fixed 24px Footer frame with the
//             FeedbackMetadataBar hidden="true" by default). Default content is a
//             right <AiChatFeedbackBar> (timestamp + Copy action). `footer={false}`
//             omits it; a string overrides the timestamp; a node replaces the bar.
//             Queued messages never show a footer (Figma Queued=Yes has none).
// ---------------------------------------------------------------------------

const USER_BUBBLE_RADIUS =
  "rounded-tl-[var(--c3-style-border-radius-8)] rounded-tr-[var(--c3-style-border-radius-8)] rounded-bl-[var(--c3-style-border-radius-8)] rounded-br-[var(--c3-style-border-radius-2)]"


// Bubble max-width — APPROVED DEVIATION (designer request): the short-text
// bubble may span up to 80% of the chat content column, replacing Figma's fixed
// `Screen Size` caps (sm 320px / md 752px) and the 40px left inset. Applied to
// the bubble; the quote bar + message row fill up to the bubble (max-w-full).
const USER_BUBBLE_MAX_WIDTH = "max-w-[80%]"

type AiChatUserMessageScreenSize = "sm" | "md"

type AiChatUserMessageProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The message body (Figma "Message"). */
  children?: React.ReactNode
  /** Figma `Screen Size`. Kept for API compatibility and exposed as `data-screen-size`; it no
   *  longer changes the width — the bubble is capped at 80% of the chat content column in
   *  both sizes (approved deviation from Figma's 320px / 752px caps). Default "sm". */
  screenSize?: AiChatUserMessageScreenSize
  /** Figma `Short Text?` (node 45575-12897). `true` (default) → the compact
   *  right-aligned bubble inset 40px from the left (`pl-10`), sized to its
   *  content. `false` → the bubble drops the inset (`px-0`) and the bubble +
   *  message row span the **full width** (a long prompt that fills the column).
   *  This is also the form the auto-pinned (sticky) prompt morphs into. */
  shortText?: boolean
  /** Figma `Quote Bar` — quoted text shown inside the bubble, above the message. */
  quote?: React.ReactNode
  /** Figma `Type=Sent by Agent` (52878:93955) — the message is a prompt the main agent sent to
   *  a subagent (the first message of a subagent's log). Shows the "Sent by Parent" bar inside
   *  the bubble above the text, in place of the Quote Bar (`quote` is ignored). Default false. */
  sentByAgent?: boolean
  /** Label of the sent-by bar. Default "Sent by Parent" (Figma 52878:93962). */
  sentByLabel?: React.ReactNode
  /** Figma `Queued` (node 45816:7531) — stack the "In Queue" chip above the
   *  message text. Both the chip and `children` (the text) render. Default false. */
  queued?: boolean
  /** Label for the queue chip. Default "In Queue". */
  queueLabel?: React.ReactNode
  /** Called when the queue chip's remove (X) is pressed. */
  onDequeue?: () => void
  /** Figma `File List` — attachment pills above the bubble. Pass <AiChatFilePill variant="sent">. */
  files?: React.ReactNode
  /** Timestamp shown in the default footer feedback bar (Figma "10:32am"). Default "10:32am". */
  timestamp?: React.ReactNode
  /** Figma hover footer (node 45601:15695). On a non-queued message the footer slot ALWAYS
   *  renders and reserves its height (min-h-24) so the message never shifts; the bar is hidden
   *  on idle and revealed on hover / focus-within. By default it is a right-oriented
   *  <AiChatFeedbackBar> with `timestamp`. Pass a string/number to override just the timestamp,
   *  a node to replace the whole bar, or `false` to omit the footer entirely. Queued messages
   *  never show a footer (Figma Queued=Yes has no Footer frame). */
  footer?: React.ReactNode | boolean
}

function AiChatUserMessage({
  className,
  children,
  screenSize = "sm",
  shortText = true,
  quote,
  sentByAgent = false,
  sentByLabel = "Sent by Parent",
  queued = false,
  queueLabel = "In Queue",
  onDequeue,
  files,
  timestamp = "10:32am",
  footer,
  ...props
}: AiChatUserMessageProps) {
  const maxWidth = "max-w-full"
  const quoteBar =
    quote != null ? (
      <div
        data-slot="ai-chat-user-message-quote"
        className={cn(
          "flex w-full min-w-[112px] items-center gap-[var(--c3-style-spacing-8)] overflow-hidden rounded-[var(--c3-style-border-radius-6)] border border-[var(--c3-style-basic-border-input)] bg-[var(--c3-style-basic-bg-secondary)] px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-4)]",
          maxWidth,
        )}
      >
        <TextQuote className="size-3 shrink-0 text-[var(--c3-style-basic-fg-secondary)]" />
        <span className="min-w-px flex-1 truncate text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]">
          {quote}
        </span>
      </div>
    ) : null

  // Figma "Sent by Parent Bar" (52878:93960): the Quote Bar's chrome with a
  // bot-message-square glyph (main component Lucide Icons/bot-message-square).
  const sentByBar = sentByAgent ? (
    <div
      data-slot="ai-chat-user-message-sent-by"
      className={cn(
        "flex w-full min-w-[112px] items-center gap-[var(--c3-style-spacing-8)] overflow-hidden rounded-[var(--c3-style-border-radius-6)] border border-[var(--c3-style-basic-border-input)] bg-[var(--c3-style-basic-bg-secondary)] px-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-4)]",
        maxWidth,
      )}
    >
      <BotMessageSquare className="size-3 shrink-0 text-[var(--c3-style-basic-fg-secondary)]" />
      <span className="min-w-px flex-1 truncate text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]">
        {sentByLabel}
      </span>
    </div>
  ) : null

  // Footer (Figma node 45601:15695): present on every NON-queued user message
  // (Queued=Yes symbols have no Footer frame). `footer === false` opts out;
  // a string/number overrides just the timestamp; any other node replaces the
  // whole bar; undefined/true → the default right FeedbackMetadataBar with
  // `timestamp`.
  const footerNode =
    queued || footer === false
      ? null
      : typeof footer === "string" || typeof footer === "number" ? (
          <AiChatFeedbackBar orientation="right" timestamp={footer} />
        ) : footer != null && footer !== true ? (
          footer
        ) : (
          <AiChatFeedbackBar
            orientation="right"
            timestamp={timestamp}
            rightActions={
              <GhostIconButton size="icon-sm" className="size-3" aria-label="Copy message">
                <Copy className="size-3" />
              </GhostIconButton>
            }
          />
        )

  return (
    <div
      data-slot="ai-chat-user-message"
      data-queued={queued ? "" : undefined}
      data-sent-by-agent={sentByAgent && !queued ? "" : undefined}
      data-screen-size={screenSize}
      className={cn(
        "group/message flex flex-col items-end gap-[var(--c3-style-spacing-4)] pb-[var(--c3-style-spacing-8)]",
        // Figma `Short Text?` (node 45575-12897) — width:
        //   Yes (default): right-aligned compact bubble, sized to content and
        //     capped at 80% of the content column (approved deviation — replaces
        //     Figma's 40px left inset + fixed 320/752px caps).
        //   No: px-0, bubble + message row w-full (full-width prompt).
        // The No form is ALSO what the auto-pinned (sticky) prompt morphs into,
        // so the full-width classes below are shared by `!shortText` and the
        // stuck state.
        shortText
          ? null
          : "items-stretch [&_[data-slot=ai-chat-user-message-bubble]]:w-full [&_[data-slot=ai-chat-user-message-bubble]]:max-w-none [&_[data-slot=ai-chat-user-message-bubble]]:items-stretch [&_[data-slot=ai-chat-user-message-text]]:w-full",
        // Native-sticky auto-pin (AiChat autoPinnedMessage): the message root is
        // marked `position: sticky` by AiChat (resting 16px below the viewport
        // top) and gets `data-stuck` while pinned. While stuck it MORPHS into the
        // Figma pinned form (node 52153-24487): the FULL-WIDTH short-text layout
        // (above) PLUS a single truncated line and NO footer. The morph is
        // ANIMATED (width via the layout change, footer collapse) so the pin
        // reads as a deliberate transition, not a snap.
        //
        // While stuck it also needs an OPAQUE backdrop so the thread scrolls
        // cleanly UNDER it — but it must match the SURFACE the chat sits on, else
        // it reads as a box. The chat thread sits on the page surface (`bg-page`,
        // #fafafa), NOT `bg-primary` (#fff): using bg-primary painted a bright
        // white rectangle on the grey page (the "weird fill" bug). bg-page blends
        // on a full page and is within 2% on a white side-panel. We also extend
        // that same fill 16px UPWARD via a solid-color box-shadow
        // (`shadow-[0_-16px_...]`) to cover the 16px gap above the pinned bubble —
        // a shadow doesn't affect layout, so content hidden there doesn't peek
        // through.
        "transition-[background-color] duration-200 ease-out motion-reduce:transition-none",
        // Stuck → the full-width layout (same utilities as `!shortText`, in case
        // a short-text message is pinned) + the pinned-only treatment. Driven
        // from the root with the proven `data-[stuck]:` variant (the
        // `group-data-*` / `[[data-stuck]_&]` forms did NOT emit a correct
        // conditional rule for a bare-key data attribute in this project's
        // Tailwind — they collapsed to an unconditional rule). Each class targets
        // this message's OWN descendant via `[&_[data-slot=…]]`.
        "data-[stuck]:items-stretch",
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-bubble]]:w-full",
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-bubble]]:max-w-none",
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-bubble]]:items-stretch",
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-text]]:w-full",
        // Pinned-only: release the max-w cap + clamp the prompt to one line.
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-text]]:max-w-none",
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-text-content]]:truncate",
        // Footer collapses to zero height (grid-rows 24px→0px; explicit tracks
        // animate cleanly and symmetrically — `1fr` collapses to 0 in this
        // auto-height flex context, and a max-height revert doesn't restore).
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-footer]]:grid-rows-[0px]",
        "data-[stuck]:[&_[data-slot=ai-chat-user-message-footer]]:opacity-0",
        // Backdrop + 16px top-cap matching the page surface (see note above).
        "data-[stuck]:bg-[var(--c3-style-basic-bg-page)]",
        "data-[stuck]:shadow-[0_-16px_0_0_var(--c3-style-basic-bg-page)]",
        // Keep overflow visible so the stuck shadow isn't clipped; the inner
        // bubble/footer already clip their own content.
        "data-[stuck]:overflow-visible overflow-hidden",
        className,
      )}
      {...props}
    >
      {files != null ? (
        <div
          data-slot="ai-chat-user-message-files"
          className="flex w-full flex-col items-end justify-end gap-[var(--c3-style-spacing-4)] overflow-x-auto"
        >
          {files}
        </div>
      ) : null}

      <div
        data-slot="ai-chat-user-message-bubble"
        className={cn(
          "flex flex-col items-end justify-center gap-[var(--c3-style-spacing-4)] overflow-hidden p-[var(--c3-style-spacing-4)]",
          // Border: Figma `opacity-accent-lighter` (#2563eb1a, 10%) on set 45575-12897.
          "border border-[var(--c3-style-opacity-accent-10)] bg-[var(--c3-style-basic-bg-accent)]",
          USER_BUBBLE_MAX_WIDTH,
          USER_BUBBLE_RADIUS,
        )}
      >
        {queued ? (
          // Figma Queued=Yes bubble (node 45816:7531) stacks the "In Queue"
          // chip ON TOP of the message text — both are shown, not either/or.
          <>
            <div
              data-slot="ai-chat-user-message-queue"
              className="flex w-full items-center justify-between gap-[var(--c3-style-spacing-8)] p-[var(--c3-style-spacing-4)]"
            >
              <span className="truncate text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-secondary)]">
                {queueLabel}
              </span>
              <button
                type="button"
                aria-label="Remove from queue"
                onClick={onDequeue}
                className="inline-flex size-4 shrink-0 items-center justify-center text-[var(--c3-style-basic-fg-secondary)]"
              >
                <X className="size-4" />
              </button>
            </div>
            <div
              data-slot="ai-chat-user-message-text"
              className={cn(
                "flex items-center gap-[var(--c3-style-spacing-12)] overflow-hidden px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)]",
                maxWidth,
                USER_BUBBLE_RADIUS,
              )}
            >
              <span className="min-w-px flex-1 text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-primary)]">
                {children}
              </span>
            </div>
          </>
        ) : (
          <>
            {sentByBar ?? quoteBar}
            <div
              data-slot="ai-chat-user-message-text"
              className={cn(
                "flex items-center gap-[var(--c3-style-spacing-12)] overflow-hidden px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)]",
                maxWidth,
                USER_BUBBLE_RADIUS,
              )}
            >
              <span
                data-slot="ai-chat-user-message-text-content"
                className="min-w-px flex-1 text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-primary)]"
              >
                {children}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Footer (Figma node 45601:15695): a fixed-height slot (min-h-24 = the
          FeedbackMetadataBar's own min-height) that reserves its space so the
          message doesn't shift height. Per Figma the bar is hidden="true" on
          idle and revealed on hover; we gate visibility (not display) so the slot
          keeps occupying the 24px. Also reveal on focus-within for keyboard users.
          Only rendered when a footer is supplied.

          While STUCK the message morphs into the Figma pinned form (52153-24487),
          which has NO footer: we collapse this slot to zero height. The footer's
          reserved height is a known fixed 24px, so we animate `max-height`
          24px→0 (interpolatable, and unlike the grid-rows 1fr idiom it has no
          indefinite-height pitfall), paired with `overflow-hidden`, so the footer
          slides shut over 200ms rather than snapping — the morph reads as
          deliberate. */}
      {footerNode != null ? (
        <div
          data-slot="ai-chat-user-message-footer"
          className={cn(
            // Collapsible via grid-template-rows: open `24px` (the footer bar's
            // reserved height), stuck `0px` (root toggles it) — explicit pixel
            // tracks interpolate cleanly and symmetrically. The inner wrapper is
            // overflow-hidden min-h-0 so the 0px row clips cleanly.
            "grid grid-rows-[24px] transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
            "opacity-0",
            "group-hover/message:opacity-100 group-focus-within/message:opacity-100",
          )}
        >
          <div className="flex min-h-0 flex-col items-start overflow-hidden">
            <div className="min-h-[24px]">{footerNode}</div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// AiChatPinnedMessage — Figma "Sticky Section → Message" 52153-24487.
// The compact user message that STICKS to the top of the chat (Cursor-style):
// when the user scrolls, the latest (or focused) turn's prompt pins to the top
// so the question stays in view. It goes in <AiChat sticky={…}> — the SAME slot
// the plan To-Do List uses, so only ONE thing is sticky at a time (a running
// plan supersedes the pinned message; the caller swaps the slot content).
//
// This is NOT AiChatUserMessage: that is the right-aligned, width-capped
// in-thread bubble (with its hover footer). The pinned message reuses the SAME
// bubble chrome — bg-accent (basic-bg-accent #eff6ff), a 20%-opacity accent
// border (opacity-accent-20 = Figma opacity-accent-light on 52153-24487; the
// user message moved to the lighter 10% border), p-4, radius 8/8/8/2 —
// but is FULL-WIDTH and a SINGLE truncated line (overflow-clip): inner row
// px-12 py-8 gap-12, text P2 (14/20/400) fg-primary. Carries the SAME sticky
// elevation as AiChatToDoList (STICKY_CARD_SHADOW — Figma Sticky Section
// 52153-24468 drop shadow, on the card so it hugs the rounded outline). The
// 16px top inset is owned by the AiChat sticky slot wrapper, not here.
// ---------------------------------------------------------------------------

type AiChatPinnedMessageProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The pinned prompt text (Figma "Last Message"). Truncates to one line. */
  children?: React.ReactNode
}

function AiChatPinnedMessage({
  className,
  children,
  ...props
}: AiChatPinnedMessageProps) {
  return (
    <div
      data-slot="ai-chat-pinned-message"
      className={cn(
        "flex w-full flex-col items-end justify-center gap-[var(--c3-style-spacing-4)] overflow-clip p-[var(--c3-style-spacing-4)]",
        "border border-[var(--c3-style-opacity-accent-20)] bg-[var(--c3-style-basic-bg-accent)]",
        USER_BUBBLE_RADIUS,
        STICKY_CARD_SHADOW,
        className,
      )}
      {...props}
    >
      <div
        data-slot="ai-chat-pinned-message-text"
        className={cn(
          "flex w-full items-center gap-[var(--c3-style-spacing-12)] overflow-clip px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)]",
          USER_BUBBLE_RADIUS,
        )}
      >
        <span className="min-w-px flex-1 truncate text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-primary)]">
          {children}
        </span>
      </div>
    </div>
  )
}

export { AiChatUserMessage, AiChatPinnedMessage }
export type {
  AiChatUserMessageProps,
  AiChatUserMessageScreenSize,
  AiChatPinnedMessageProps,
}
