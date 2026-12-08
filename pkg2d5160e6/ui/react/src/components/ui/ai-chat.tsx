import * as React from "react"
import { ArrowDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { mergeRefs } from "@/lib/use-keyboard-scrollable"
import { Breadcrumbs, type BreadcrumbItemData } from "./breadcrumbs"
import { AiChatEmptyState } from "./ai-chat-empty-state"
import { AiChatInput } from "./ai-chat-input"
import {
  findScrollParent,
  useAutoPinnedMessage,
  useEdgeFade,
  useStickToBottom,
} from "./ai-chat-scroll"

/**
 * Ion AI Chat — the C3 AI Assistant conversational surface (Figma set
 * "AI Chat / AI Chat Base" 46241-11011, sub-components 43812-4091).
 *
 * This file is the `AiChat` SHELL component (registry `ai-chat`, doc
 * ./ai-chat.md) AND the AI Chat family barrel: every AI Chat component lives in
 * its own file + registry entry + doc + Storybook page (sidebar folder "Components → AI"),
 * and is re-exported here so consumers keep ONE import path. The family:
 *
 *   <AiChat>                the assembled shell (Figma `Type` axis:
 *                           in-use | empty-state; `Context` axis:
 *                           side-panel | in-page)
 *   <AiChatUserMessage>     a right-aligned user bubble (Figma 45575-12897)
 *   <AiChatResponse>        an assistant response block (Figma 45601-11449)
 *   <AiChatInput>           the composer / prompt bar (Figma 45582-13413)
 *   <AiChatFilePill>        one file attachment pill (Figma 45573-12657)
 *   <AiChatEmptyState>      the "What can I help you with today?" prompt
 *                           (Figma 46241-11004, sizes sm | lg)
 *   <AiChatFeedbackBar>     timestamp + feedback/token metadata (Figma 45575-12850)
 *   <AiChatStatusFooter>    the working sparkle status line + elapsed duration
 *                           (Figma 45582-13722)
 *   <AiChatScrollToBottom>  the floating "scroll to latest" button (Figma 45781-12918)
 *
 * AI-process parts (rendered inside an <AiChatResponse thinking={…}> region):
 *
 *   <AiChatThinkingBlock>       one timeline node in the reasoning trace
 *                               (Figma 45467-7812)
 *   <AiChatStepContainer>       a collapsible in-progress/complete step
 *                               (Figma 45599-25798)
 *   <AiChatProcesses>           the "AI Processes" column wrapper
 *                               (Figma 45599-28000)
 *   <AiChatProcessInstance>     one collapsible "Used N tools" process
 *                               (Figma 45599-26222)
 *   <AiChatThinkingProcess>     the ONE parent process per thinking block
 *                               (AI Process Instance in 45601:11449) — its
 *                               content is the AiChatProcessInstance rows
 *                               directly (no AiChatProcesses); live
 *                               label while running, summary when done
 *   <AiChatToDoList>            the collapsible plan card (circular
 *                               progress + to-do rows) — Figma 52708-135947
 *   <AiChatToDoItem>            one to-do row (Figma 45389-4304, status:
 *                               not-started | in-progress | complete)
 *   <AiChatFileChanges>         the change-summary card (an accordion, one section per change
 *                               kind), the LAST item of a response's result
 *                               (AiChatResponse `fileChanges`, Figma 52141-26795)
 *   <AiChatFileChangesFiles>    "Edited N files" section → inline <AiChatFileChange> rows
 *   <AiChatFileChange>          one changed file (file-icon name link + "+N -N" stat)
 *   <AiChatFileChangesSubAgents> "Ran N Sub Agents" section → inline <AiChatFileChangesSubAgent> rows
 *   <AiChatFileChangesItem>     generic section (any icon/label) → inline rows
 *   <AiChatSubAgentsButton>      "Sub Agents [N]" button (Input Sticky Section
 *                               45816:7790) → the sub agent list, inline above it
 *   <AiChatAssistantSuggestion> a sparkle suggestion pill (Figma 44644-1913)
 *
 * Response artifacts (rendered in an <AiChatResponse> result body — its children;
 * Figma "Artifact Examples" 52744-68558):
 *
 *   <AiChatArtifactCard>        a tool page shortcut or a built artifact card
 *   <AiChatArtifactCardAction>  its trailing open (→) / more (⋯) icon button
 *   <AiChatSuggestedTask>       a suggested agentic task (sparkle, Start, dismiss)
 *   <AiChatSecondaryLink>       an inline link to a file, folder, tool page,
 *                               artifact, doc, or external site
 *
 * Common usage: dropped into the global side-panel slot as the C3 AI Assistant,
 * triggered by the sparkle icon in the top nav bar (side-panel → `AiChat`
 * type="empty-state" until a conversation starts, then type="in-use"). As a
 * whole page (FullPageAiChat), pass context="in-page".
 *
 * Styling: pure Tailwind + text-c3-* utilities; role-layer --c3-style-* tokens
 * only. Composes existing Ion primitives (Button, ListItem, SparkleAiIcon)
 * wherever the Figma node is an instance of one.
 *
 * Figma → code name map:
 *   User Message `Queued`      → `queued`
 *   User Message `Quote Bar`   → `quote`
 *   User Message `File List`   → `files`
 *   User Message hover footer  → `footer` (an <AiChatFeedbackBar orientation="right">)
 *   Input `Conversation Bar`   → `showConversationBar`
 *   Input `File Pills`         → `files` (rendered inside the input box)
 *   Input `Quote Bar`          → `quote`
 *   Input `154 tokens…` text   → `tokenUsage`
 *   Feedback `Orientation`     → `orientation` (Left→"left", Right→"right")
 *   Status Footer `Working`    → `working`
 *   Base `Type`                → `type` (In-Use→"in-use", Empty State→
 *                                "empty-state")
 *   Base `Context`             → `context` (Side Panel→"side-panel",
 *                                In-Page→"in-page")
 *   Base `Show Breadcrumbs`    → `breadcrumbs` (items present = shown)
 *   Base `Message Input`       → `input` (`false` = off — the read-only
 *                                subagent view)
 *   `Sub Agent` (52723:27310)  → <AiChatSubAgent> (ai-chat-processes.tsx)
 */

/*
 * FILE MAP — one file per AI Chat component (each is its own registry entry,
 * .md, and Storybook page under the "Components → AI" sidebar folder). Always import from
 * "@/components/ui/ai-chat" (this barrel) unless you need a single file.
 *
 *   ai-chat.tsx                       <AiChat> shell + <AiChatScrollToBottom>
 *                                     (this file) + the family barrel
 *     ai-chat-scroll.ts               scroll hooks (part; internal)
 *     ai-chat-shared.tsx              GhostIconButton (public as
 *                                     AiChatGhostIconButton), STICKY_CARD_SHADOW,
 *                                     AiChatStatusIcon (part; internal)
 *     ai-chat-utils.ts                formatAiChatFileSize / TokenCount / ProcessSummary (part)
 *   ai-chat-input.tsx                 <AiChatInput> composer
 *     ai-chat-file-pill.tsx           <AiChatFilePill> (part — Figma child set)
 *     ai-chat-input-controls.tsx      <AiChatContextGauge> + pickers (part)
 *     ai-chat-input-editor.ts         inline-badge editor hook (part; internal)
 *     ai-chat-input-data.ts           composer types + default catalogs (part)
 *   ai-chat-user-message.tsx          <AiChatUserMessage>, <AiChatPinnedMessage>
 *   ai-chat-response.tsx              <AiChatResponse>, <AiChatThinkingBlock>,
 *                                     <AiChatStepContainer>
 *   ai-chat-processes.tsx             <AiChatProcesses>, <AiChatProcessInstance>, <AiChatThinkingProcess>
 *   ai-chat-to-do-list.tsx            <AiChatToDoList>, <AiChatToDoItem>
 *   ai-chat-file-changes.tsx          <AiChatFileChanges>, <AiChatFileChangesItem>, <AiChatFileChangesFiles>,
 *                                     <AiChatFileChange>, <AiChatFileChangesSubAgents>, <AiChatFileChangesSubAgent>,
 *                                     <AiChatSubAgentsButton>
 *   ai-chat-feedback-bar.tsx          <AiChatFeedbackBar>
 *   ai-chat-status-footer.tsx         <AiChatStatusFooter>
 *   ai-chat-empty-state.tsx           <AiChatEmptyState>
 *   ai-chat-assistant-suggestion.tsx  <AiChatAssistantSuggestion>
 *
 * Dependency direction (acyclic): shared → feedback-bar → user-message /
 * response; shared → to-do-list / file-pill; file-pill → input → ai-chat.
 * Behavior is locked by src/components/Storybook/AiChat.behavior.stories.tsx.
 */

export { GhostIconButton as AiChatGhostIconButton } from "./ai-chat-shared"
export type { AiChatStatus } from "./ai-chat-shared"
export { AiChatStatusFooter } from "./ai-chat-status-footer"
export type { AiChatStatusFooterProps, AiChatStatusFooterState } from "./ai-chat-status-footer"
export { AiChatFeedbackBar } from "./ai-chat-feedback-bar"
export type { AiChatFeedbackBarProps, AiChatFeedbackOrientation } from "./ai-chat-feedback-bar"
export { AiChatFilePill } from "./ai-chat-file-pill"
export type { AiChatFilePillProps } from "./ai-chat-file-pill"
export { AiChatEmptyState } from "./ai-chat-empty-state"
export type { AiChatEmptyStateProps, AiChatEmptyStateSize } from "./ai-chat-empty-state"
export { AiChatUserMessage, AiChatPinnedMessage } from "./ai-chat-user-message"
export type {
  AiChatUserMessageProps,
  AiChatUserMessageScreenSize,
  AiChatPinnedMessageProps,
} from "./ai-chat-user-message"
export { AiChatResponse, AiChatThinkingBlock, AiChatStepContainer } from "./ai-chat-response"
export type {
  AiChatResponseProps,
  AiChatThinkingBlockProps,
  AiChatThinkingSequence,
  AiChatStepContainerProps,
  AiChatStepStatus,
} from "./ai-chat-response"
export {
  AiChatProcesses,
  AiChatProcessInstance,
  AiChatThinkingProcess,
  AiChatSubAgent,
} from "./ai-chat-processes"
export type {
  AiChatProcessInstanceProps,
  AiChatThinkingProcessProps,
  AiChatThinkingProcessStatus,
  AiChatSubAgentProps,
} from "./ai-chat-processes"
export type { AiChatProcessKind, AiChatPermissionDecision } from "./ai-chat-utils"
export { AiChatToDoList, AiChatToDoItem } from "./ai-chat-to-do-list"
export type { AiChatToDoListProps, AiChatToDoItemProps } from "./ai-chat-to-do-list"
export {
  AiChatFileChanges,
  AiChatFileChangesItem,
  AiChatFileChangesFiles,
  AiChatFileChange,
  AiChatFileChangesSubAgents,
  AiChatFileChangesSubAgent,
  AiChatSubAgentsButton,
} from "./ai-chat-file-changes"
export type {
  AiChatFileChangesProps,
  AiChatFileChangesItemProps,
  AiChatFileChangesFilesProps,
  AiChatFileChangeProps,
  AiChatFileChangesSubAgentsProps,
  AiChatFileChangesSubAgentProps,
  AiChatSubAgentsButtonProps,
} from "./ai-chat-file-changes"
export {
  AiChatArtifactCard,
  AiChatArtifactCardAction,
  AiChatSuggestedTask,
  AiChatSecondaryLink,
} from "./ai-chat-artifacts"
export type {
  AiChatArtifactCardProps,
  AiChatArtifactCardActionProps,
  AiChatArtifactDecoration,
  AiChatSuggestedTaskProps,
  AiChatSecondaryLinkProps,
  AiChatSecondaryLinkKind,
} from "./ai-chat-artifacts"
export { AiChatAssistantSuggestion } from "./ai-chat-assistant-suggestion"
export {
  AiChatQuestion,
  AiChatQuestionOptions,
  AiChatQuestionOption,
  AiChatQuestionOtherOption,
  AiChatQuestionSummary,
  AiChatQuestionAnswer,
  AiChatPermissionRequest,
  AiChatPermissionAction,
} from "./ai-chat-question"
export type {
  AiChatPermissionRequestProps,
  AiChatPermissionActionProps,
  AiChatQuestionProps,
  AiChatQuestionSelection,
  AiChatQuestionOptionsProps,
  AiChatQuestionOptionProps,
  AiChatQuestionOtherOptionProps,
  AiChatQuestionSummaryProps,
  AiChatQuestionAnswerProps,
} from "./ai-chat-question"
export type { AiChatAssistantSuggestionProps } from "./ai-chat-assistant-suggestion"
export { AiChatInput } from "./ai-chat-input"
export { AiChatContextGauge } from "./ai-chat-input-controls"
export {
  AI_CHAT_DEFAULT_MODELS,
  AI_CHAT_DEFAULT_EFFORTS,
  AI_CHAT_DEFAULT_APPS,
  AI_CHAT_DEFAULT_TOOLS,
} from "./ai-chat-input-data"
// formatAiChatFileSize lives in ./ai-chat-utils — import it from there directly
// (re-exporting a function here breaks react-refresh/only-export-components).
export type { AiChatInputProps } from "./ai-chat-input"
export type {
  AiChatMode,
  AiChatModelGroup,
  AiChatEffortLevel,
  AiChatApp,
  AiChatToolItem,
  AiChatToolGroup,
  AiChatInputPart,
  AiChatSendContext,
} from "./ai-chat-input-data"


// ---------------------------------------------------------------------------
// AiChat — the assembled shell (Figma "AI Chat / AI Chat Base" 46241-11011).
// Two axes, all four combinations exist:
//   Type    — "in-use" | "empty-state"
//   Context — "side-panel" (default) | "in-page"
//
//   in-use × side-panel     (45781-29547) — active session: an optional sticky
//                 section (to-do list / pinned message), a scrollable body of
//                 messages (children), and the composer pinned at the bottom.
//                 Root padding 0.
//   in-use × in-page        (52434:76538) — identical to the side-panel in-use
//                 EXCEPT the root carries pb-16 (spacing-16), so the composer
//                 clears the page bottom. (Diffed node-by-node: paddingBottom
//                 0 → 16 is the only layout difference.) User-directed rule
//                 (not drawn — Figma's Show Conversation Bar is off in every
//                 variant): when the composer's conversation bar is shown, it
//                 occupies that bottom space, so pb drops to 0.
//   empty-state × side-panel (46241-11012) — a centered EmptyState (sm) fills
//                 the body, composer at the bottom (conversation bar / file
//                 pills / quote hidden). Container justify-end.
//   empty-state × in-page   (46241-11417) — a centered EmptyState (lg) +
//                 composer, both centered (gap-64), justify-center. Root
//                 padding 0.
//
// The empty variants render their own EmptyState + a trimmed AiChatInput; the
// in-use variant renders `sticky`, `children` (the message thread), and `input`.
// Consumers own the message thread (compose AiChatUserMessage / AiChatResponse).
//
// Width: the shell ROOT is fluid and fills its container/panel (w-full, no cap);
// the 800px reading column is applied to the INNER content wrappers (the message
// thread, the sticky region, the composer, and the empty-state body), centered
// via their parents' items-center. AiChat owns NO scroll container: the host it
// sits in (page wrapper / SidePanel body) scrolls, so the scrollbar is the
// host's, at the panel/page edge. The composer and the sticky section are
// position:sticky against that host. Override the column width via
// `contentClassName` at the call site.
// ---------------------------------------------------------------------------

type AiChatType = "in-use" | "empty-state"
type AiChatContext = "side-panel" | "in-page"

// The centered reading-column width (Figma: ~800px content inside a wider page/
// panel). Applied to the inner content wrappers — NOT the scroll container — so
// the scrollbar renders at the full-width panel/page edge. Overridable via the
// `contentClassName` prop (e.g. a different max-w-*).
const AI_CHAT_CONTENT_MAX_W = "max-w-[800px]"

// The host's surface colour (`--ai-chat-surface`, read by useEdgeFade from the
// first opaque ancestor background; falls back to basic-bg-primary). Fills the
// sticky header/footer so the thread doesn't show through them, and tints the
// edge fades.
const AI_CHAT_SURFACE_BG = "bg-[var(--ai-chat-surface,var(--c3-style-basic-bg-primary))]"

// ---------------------------------------------------------------------------
// AiChatEdgeFade — Figma Cover 45781:28875 → "Top Cover" 45781:28876 / 28878:
// a 24px gradient fill, surface 100% → 5%, laid over the thread where it meets
// the sticky header (top) or footer (bottom). Hangs off that sticky region, so
// it never moves or repaints while the thread scrolls (see useEdgeFade for why
// this is NOT a mask). Hidden until useEdgeFade sees content past that edge.
// ---------------------------------------------------------------------------

function AiChatEdgeFade({ edge }: { edge: "top" | "bottom" }) {
  return (
    <div
      data-slot="ai-chat-fade"
      data-edge={edge}
      aria-hidden
      hidden
      className={cn(
        // z-[-1]: under the region's own content (the sticky card's drop
        // shadow spills over the fade), above its surface fill + the thread.
        "pointer-events-none absolute inset-x-0 z-[-1] h-[var(--c3-style-spacing-24)] from-[var(--ai-chat-surface,var(--c3-style-basic-bg-primary))] to-[color-mix(in_srgb,var(--ai-chat-surface,var(--c3-style-basic-bg-primary))_5%,transparent)]",
        edge === "top" ? "top-full bg-linear-to-b" : "bottom-full bg-linear-to-t",
      )}
    />
  )
}

// ---------------------------------------------------------------------------
// Turn grouping for the Cursor-style NATIVE-sticky auto-pin (autoPinnedMessage).
// The thread arrives as a FLAT list of children; some user messages are tagged
// `data-sticky-origin` by the caller. We group each origin + the responses that
// follow it (up to the next origin) into a `[data-sticky-turn]` wrapper, and
// mark that origin's message `[data-sticky-pin]` with CSS `position: sticky;
// top: 0`. Because each sticky header's containing block is its own turn
// wrapper, the header pins to the top ONLY while its turn is on screen, then
// releases the moment the turn scrolls past — and consecutive sticky headers
// hand off natively (the next turn's header pushes the previous up and out),
// exactly like Cursor and with NO content jump (the browser does it, no JS
// scroll math). A zero-height `[data-sticky-sentinel]` directly above each
// header lets useAutoPinnedMessage flip `data-stuck` on the header while it's
// pinned, so it can restyle (shadow/elevation) without any layout change.
//
// Children before the first origin (e.g. a leading status footer — there is
// none in practice) pass through untouched.
//
// `applySticky` gates ONLY the CSS `position: sticky` on each header (and the
// stuck observer's effect). The turn WRAPPERS are rendered either way whenever
// origins exist, so the thread's DOM structure stays STABLE when auto-pin
// toggles on/off (e.g. a plan starts/finishes and flips `autoPinnedMessage`) —
// otherwise switching between flat and wrapped children would remount every
// message subtree, replaying streaming/thinking animations.
function groupStickyTurns(
  children: React.ReactNode,
  applySticky: boolean,
): React.ReactNode {
  // Flatten top-level fragments so the real thread items (origins + responses),
  // which callers commonly wrap in a single <>…</> fragment, are visible to the
  // grouping — React.Children.toArray does NOT hoist a fragment's own children.
  const flatten = (nodes: React.ReactNode): React.ReactNode[] => {
    const out: React.ReactNode[] = []
    for (const c of React.Children.toArray(nodes)) {
      if (React.isValidElement(c) && c.type === React.Fragment) {
        out.push(...flatten((c.props as { children?: React.ReactNode }).children))
      } else {
        out.push(c)
      }
    }
    return out
  }
  const items = flatten(children)
  const isOrigin = (c: React.ReactNode) =>
    React.isValidElement(c) &&
    (c.props as Record<string, unknown>)["data-sticky-origin"] !== undefined

  const out: React.ReactNode[] = []
  let turn: React.ReactElement[] | null = null

  const flushTurn = () => {
    if (!turn) return
    const [origin, ...rest] = turn
    // Stable key derived from the origin's own key (React.Children.toArray gives
    // every element a key) so the wrapper reconciles across re-renders instead
    // of remounting (which would replay the response's streaming animation).
    const key = `turn-${origin.key ?? "x"}`
    out.push(
      <div key={key} data-sticky-turn="" className="flex w-full flex-col">
        {/* Top sentinel: zero-height marker directly above the sticky header.
            When it scrolls out the top of the viewport, the header is pinned. */}
        <div data-sticky-sentinel="top" aria-hidden className="h-0 w-full" />
        {/* The prompt header: native CSS sticky (only while applySticky). z-10 so
            it sits above the turn's own response content as it scrolls under. */}
        {React.cloneElement(origin, {
          "data-sticky-pin": applySticky ? "" : undefined,
          className: cn(
            applySticky &&
              "group/pin sticky top-[var(--c3-style-spacing-16)] z-10 w-full",
            (origin.props as { className?: string }).className,
          ),
        } as React.Attributes & { className?: string })}
        {rest}
        {/* Bottom sentinel: when it reaches the top, the turn has fully scrolled
            off and the header has released — the observer clears data-stuck. */}
        <div data-sticky-sentinel="bottom" aria-hidden className="h-0 w-full" />
      </div>,
    )
    turn = null
  }

  for (const child of items) {
    if (isOrigin(child) && React.isValidElement(child)) {
      flushTurn()
      turn = [child as React.ReactElement]
    } else if (turn) {
      turn.push(child as React.ReactElement)
    } else {
      out.push(child)
    }
  }
  flushTurn()
  return out
}

// ---------------------------------------------------------------------------
// AiChatScrollToBottom — Figma "AI Chat / Scroll to Bottom" 45781-12918.
// A floating outline icon button (bg-primary, border-input, radius-4, drop
// shadow) with a down-arrow, centered near the bottom of the chat body.
// ---------------------------------------------------------------------------

function AiChatScrollToBottom({
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="ai-chat-scroll-to-bottom"
      aria-label="Scroll to latest"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--c3-style-border-radius-4)] border border-[var(--c3-style-basic-border-input)] bg-[var(--c3-style-basic-bg-primary)] text-[var(--c3-style-basic-fg-neutral)] shadow-[var(--c3-style-shadow-default-lg)]",
        className,
      )}
      {...props}
    >
      <ArrowDown className="size-4" />
    </button>
  )
}


type AiChatProps = Omit<React.ComponentProps<"div">, "children" | "title"> & {
  /** Figma `Type`. Default "in-use". */
  type?: AiChatType
  /** Figma `Context`. Default "side-panel" (Figma default). "in-page" = the chat
   *  is the page content (FullPageAiChat): empty-state uses the lg centered
   *  prompt; in-use adds 16px bottom padding (dropped while the composer shows
   *  its conversation bar). */
  context?: AiChatContext
  /** In-use: the scrollable message thread (AiChatUserMessage / AiChatResponse …). */
  children?: React.ReactNode
  /** In-use: pinned top section (Figma `Sticky Section` — e.g. a to-do list).
   *  ALWAYS takes precedence over `autoPinnedMessage` (a running plan supersedes
   *  the pinned user message). */
  sticky?: React.ReactNode
  /** In-use: Figma `Show Breadcrumbs` (default off). The agent trail in its
   *  own Breadcrumb Section (52767:76051) pinned ABOVE the Sticky Section —
   *  used when the chat shows a SUBAGENT's log: `[{ label: "Main Agent",
   *  onClick: back }, { label: "<subagent name>" }]`. Rendered as
   *  `<Breadcrumbs size="md">` in a py-8 row. Pair it with
   *  `input={false}` — a subagent's log is read-only (Figma Message Input off).
   *  Fewer than 2 items renders nothing. */
  breadcrumbs?: BreadcrumbItemData[]
  /** In-use: Cursor-style auto-pinned user prompt via NATIVE CSS sticky.
   *
   *  ⚠️ UNFINISHED / EXPERIMENTAL (2026-10-07) — disabled at the app call sites
   *  (`AiChatConversation`) for now; the pinned-message morph + fully jump-free
   *  pin/unpin needs more work before it's turned back on. The capability below
   *  is intact and still covered by `AiChat.behavior.stories.tsx` — don't rely
   *  on it in shipped screens until it's finished.
   *
   *  When true, AiChat groups each turn (a `data-sticky-origin` message + the
   *  responses after it) and makes that prompt `position: sticky` (resting 16px
   *  below the top), so it stays glued near the top of the thread while you read
   *  its answer, then the NEXT turn's prompt pushes it off as that turn scrolls
   *  up. While pinned it gets `data-stuck` and morphs into the Figma pinned form
   *  (full width, single line, no footer) over an opaque `bg-page` backdrop. The
   *  caller tags each user message with `data-sticky-origin` and an optional
   *  `data-sticky-label="…"`. An explicit `sticky` prop overrides this. Default false. */
  autoPinnedMessage?: boolean
  /** In-use: Figma `Input Sticky Section` (45816:7790) — everything docked in
   *  the sticky footer directly ABOVE the composer, flush with it (same width,
   *  no px-8 gutter; pb-8 to the composer): an object WAITING on the user (a
   *  pending `AiChatQuestion`), queued `AiChatUserMessage`s, and the
   *  `AiChatSubAgentsButton` while sub agents run. The thread's visible window
   *  shrinks to make room, so the newest content scrolls up above it instead of
   *  being covered; on mount the host jumps to the bottom. Capped at 60% of the
   *  host viewport (scrolls inside beyond that). */
  inputSticky?: React.ReactNode
  /** The composer. Defaults to a trimmed <AiChatInput> in the empty variants and
   *  a full <AiChatInput> in-use. Pass `false` to omit, or a node to override. */
  input?: React.ReactNode | boolean
  /** Empty variants: override the EmptyState title. */
  emptyTitle?: React.ReactNode
  /** In-use: render a floating scroll-to-bottom button over the body. */
  showScrollToBottom?: boolean
  /** In-use: click handler for the scroll-to-bottom button. */
  onScrollToBottom?: () => void
  /** In-use: when true, the body AUTO-STICKS to the bottom — as content grows
   *  (e.g. streaming), it stays pinned to the newest message IF the user is
   *  already at the bottom. If the user scrolls up, auto-stick disengages and
   *  the scroll-to-bottom button appears automatically; clicking it (or the
   *  provided one) returns to the bottom and re-engages the stick. This is the
   *  standard chat-scroll behavior; prefer it over driving `scrollIntoView` from
   *  the caller. When set, button visibility is managed internally (the manual
   *  `showScrollToBottom` flag is ignored). */
  stickToBottom?: boolean
  /** Overrides the centered content-column width (default max-w-[800px]). Applied
   *  to the inner content wrappers (thread / sticky / composer / empty body), NOT
   *  the scroll container — so the scrollbar stays at the panel/page edge. */
  contentClassName?: string
}

function AiChat({
  ref,
  className,
  type = "in-use",
  context = "side-panel",
  children,
  sticky,
  breadcrumbs,
  autoPinnedMessage = false,
  input,
  inputSticky,
  emptyTitle,
  showScrollToBottom = false,
  onScrollToBottom,
  stickToBottom = false,
  contentClassName,
  ...props
}: AiChatProps) {
  const isEmpty = type === "empty-state"
  const isPage = context === "in-page"
  const contentWidth = cn(AI_CHAT_CONTENT_MAX_W, contentClassName)

  // Native-sticky auto-pin is active only when requested AND no explicit `sticky`
  // (a running plan's To-Do List) is taking the top slot — a plan supersedes the
  // pinned prompt (Figma: the Sticky Section holds exactly one thing).
  const autoPinActive = autoPinnedMessage && sticky == null

  // ── Scroll behaviors (./ai-chat-scroll.ts) ──────────────────────────────
  // AiChat owns NO scroll container (user directive 2026-10-10): the HOST it
  // sits in scrolls — the page, or the SidePanel body — so the scrollbar is the
  // host's. `scrollRef` is resolved to the nearest scrolling ancestor before the
  // hooks' effects run. Call order is significant (effect order) — keep it:
  // auto pinned message → edge fade → stick-to-bottom.
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const scrollRef = React.useRef<HTMLElement | null>(null)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const headerRef = React.useRef<HTMLDivElement | null>(null)
  const footerRef = React.useRef<HTMLDivElement | null>(null)
  // Layout effects run before every passive effect, so the hooks below see the
  // resolved host. Re-resolved when the thread mounts (empty → in-use).
  React.useLayoutEffect(() => {
    scrollRef.current = findScrollParent(rootRef.current)
  }, [isEmpty])
  useAutoPinnedMessage({
    scrollRef,
    contentRef,
    autoPinnedMessage,
    isEmpty,
    children,
  })
  useEdgeFade({
    scrollRef,
    rootRef,
    contentRef,
    headerRef,
    footerRef,
    isEmpty,
    children,
  })
  const { atBottom, setAtBottom, scrollToBottom } = useStickToBottom({
    scrollRef,
    contentRef,
    stickToBottom,
    isEmpty,
  })

  // When auto-stick is on, button visibility is derived (show when scrolled up);
  // otherwise honor the manual flag.
  const showButton = stickToBottom ? !atBottom : showScrollToBottom
  const handleButtonClick = () => {
    scrollToBottom("smooth")
    setAtBottom(true)
    onScrollToBottom?.()
  }
  // ─────────────────────────────────────────────────────────────────────────

  // Default composer. The conversation bar is hidden by default (AiChatInput
  // `showConversationBar` defaults false, Figma default) in every variant. The
  // centered 800px
  // cap is applied by the `composerSlot` wrapper below (so a CUSTOM `input` node
  // is capped too, without each call site repeating max-w), not here.
  const composer =
    input === false ? null : input === true || input == null ? (
      <AiChatInput className="z-[1] w-full shrink-0" />
    ) : (
      input
    )

  // Composer slot: full-width row (so it never constrains the shell) with the
  // composer centered and capped to the content column. Any `input` (default or
  // custom node) lands here, so the column cap is owned in ONE place and a
  // custom composer aligns without repeating max-w. The composer spans the FULL
  // content column — NO px-8 gutter: Figma AI Chat Base (node 46241:11012)
  // places the Input `w-full` inside a `p-0` Base, flush to the slot edges. The
  // message thread and empty-state regions ARE inset px-8 (Figma Chat
  // Content slot 45781-28879), so the composer is intentionally 8px wider than
  // the thread. The sticky plan is NOT inset — it matches the composer width.
  const composerSlot =
    composer == null ? null : (
      <div
        data-slot="ai-chat-composer"
        className="flex w-full shrink-0 justify-center"
      >
        <div className={cn("flex w-full flex-col", contentWidth)}>{composer}</div>
      </div>
    )

  // Figma `Input Sticky Section` (45816:7790): the pending question, queued
  // messages and the sub agents button, docked above the composer inside the
  // sticky footer — NOT an overlay — so the thread's visible window shrinks
  // and nothing in the thread is hidden behind it. Same column as the
  // composer (x=0, w=378 = the Input's box — no px-8 gutter); pb-8 = the
  // section's bottom padding above the composer (spacing/8), gap-8 = its
  // itemSpacing between stacked items (spacing/8; node 45816:7790 re-read
  // 2026-10-14: queued messages at y 0 / 88, Sub Agents button at y 176).
  // Capped at 60% of the HOST viewport (`--ai-chat-viewport-h`, set by useEdgeFade).
  const hasInputSticky = !isEmpty && inputSticky != null && inputSticky !== false
  const inputStickySlot = hasInputSticky ? (
    <div
      data-slot="ai-chat-input-sticky"
      className="flex max-h-[calc(var(--ai-chat-viewport-h,100dvh)*0.6)] min-h-0 w-full shrink-0 justify-center overflow-y-auto pb-[var(--c3-style-spacing-8)]"
    >
      <div className={cn("flex w-full flex-col gap-[var(--c3-style-spacing-8)]", contentWidth)}>{inputSticky}</div>
    </div>
  ) : null

  // When the section appears, bring the newest content into view above
  // it (the viewport just shrank). Leaving is handled by the stick-to-bottom
  // ResizeObserver as the viewport grows back.
  const revealAboveInputSticky = React.useEffectEvent(() => {
    scrollToBottom("auto")
    setAtBottom(true)
  })
  React.useEffect(() => {
    if (hasInputSticky) revealAboveInputSticky()
  }, [hasInputSticky])

  // Explicit sticky top section (e.g. a running plan's To-Do List). This is the
  // ONLY thing rendered in the floating sticky slot now — the Cursor-style
  // auto-pinned prompt uses native CSS `position: sticky` inside the thread
  // (groupStickyTurns), not this slot, so it never pops or jumps.
  const stickyContent = sticky ?? null

  // Figma `Show Breadcrumbs`: its OWN section — the Breadcrumb Section
  // (52767:76051 side panel / 52434:76539 in-page) — the first child of AI
  // Chat Base, ABOVE the Sticky Section (not inside it). 40px tall, py-8 (the
  // 24px Breadcrumbs sit at y=8 → 8 top / 8 bottom), pl/pr 0: drawn at x=0,
  // flush with the composer, i.e. 8px LEFT of the thread's px-8 gutter, and
  // capped to the content column like the composer slot.
  const showBreadcrumbs = (breadcrumbs?.length ?? 0) >= 2
  const breadcrumbRow = showBreadcrumbs ? (
    <div
      data-slot="ai-chat-breadcrumbs"
      className="flex w-full shrink-0 justify-center py-[var(--c3-style-spacing-8)]"
    >
      <div className={cn("flex w-full min-w-0", contentWidth)}>
        {/* Breadcrumbs 52767:76055: Size=md — label P3 12/16, 24px crumb. */}
        <Breadcrumbs size="md" items={breadcrumbs ?? []} />
      </div>
    </div>
  ) : null

  // Content region ABOVE the composer — the empty-state prompt (empty variants)
  // or the sticky section + scrollable thread body (in-use). This swaps on the
  // empty→in-use transition, but the outer wrapper and the trailing {composer}
  // stay in the SAME position, so React keeps the SAME composer editor node
  // across the transition (focus/caret survive — a user can keep typing after
  // the first message instead of having to re-click the field).
  const content = isEmpty ? (
    <div
      className={cn(
        "z-[2] flex w-full justify-center px-[var(--c3-style-spacing-8)]",
        isPage ? "" : "min-h-px flex-1",
      )}
    >
      <AiChatEmptyState
        size={isPage ? "lg" : "sm"}
        title={emptyTitle}
        className={cn(contentWidth, isPage ? "w-full" : "min-h-px flex-1 w-full")}
      />
    </div>
  ) : (
    <>
      {/* Sticky header (in-use): breadcrumbs + the Sticky Section. `position:
          sticky` against the HOST scroller, so it stays at the top of the
          page / panel viewport while the thread scrolls beneath it. Filled
          with the host surface so the thread doesn't show through it. ALWAYS
          rendered (0px tall when empty) — it carries the top edge fade. */}
      <div
        ref={headerRef}
        data-slot="ai-chat-header"
        className={cn("sticky top-0 z-[4] flex w-full shrink-0 flex-col items-center", AI_CHAT_SURFACE_BG)}
      >
        <AiChatEdgeFade edge="top" />
        {breadcrumbRow}
        {stickyContent != null ? (
          <div
            data-slot="ai-chat-sticky"
            // NO px-8 gutter: the sticky plan spans the full content column,
            // flush with the composer (x=0) — it is NOT inset like the thread.
            // Sticky Section 52153:24468: pt-16 whether or not the Breadcrumb
            // Section sits above it (a separate sibling section, y=40).
            className="flex w-full shrink-0 justify-center pt-[var(--c3-style-spacing-16)]"
          >
            <div
              className={cn(
                "flex w-full flex-col gap-[var(--c3-style-spacing-8)]",
                contentWidth,
              )}
            >
              {stickyContent}
            </div>
          </div>
        ) : null}
      </div>

      {/*
        The thread body. NOT a scroll container — the host (page / side panel)
        scrolls. It fills the space between header and footer (flex-1 inside the
        min-h-full root); the thread pins to its bottom with mt-auto while short,
        and the page grows once it's taller than the host viewport.
      */}
      <div data-slot="ai-chat-body" className="relative z-[3] flex w-full flex-1 flex-col items-center">
        {/* The content COLUMN carries Figma's Chat Content slot padding
            (45781-28879): pt-16 (spacing-4) + px-8 (spacing-2), pb-0 — the 362px
            content sits inside the 378px slot → 8px each side, with a 16px gap
            above the first message. It lives on the capped/centered column so
            the 8px gutter holds at the 800px cap on a wide page AND when the
            panel is narrow. */}
        <div
          ref={contentRef}
          data-slot="ai-chat-thread"
          className={cn(
            "mt-auto flex w-full shrink-0 flex-col items-center px-[var(--c3-style-spacing-8)] pt-[var(--c3-style-spacing-16)]",
            contentWidth,
          )}
        >
          {autoPinnedMessage
            ? groupStickyTurns(children, autoPinActive)
            : children}
        </div>
      </div>
    </>
  )

  // Sticky footer: the pending object + the composer, `position: sticky` at the
  // bottom of the HOST viewport. Rendered in EVERY state at the same position
  // (root child #2) so React keeps the SAME composer node across the
  // empty→in-use transition. The scroll-to-bottom button floats 24px above it.
  const footer = (
    <div
      ref={footerRef}
      data-slot="ai-chat-footer"
      className={cn(
        "relative flex w-full shrink-0 flex-col items-center",
        !isEmpty && cn("sticky bottom-0 z-[5]", AI_CHAT_SURFACE_BG),
        // In-Use × In-Page (52434:76538): pb-16 below the composer. Dropped to 0
        // when the composer renders its conversation bar (user-directed rule).
        // On the sticky footer (not the root) so the gap holds while scrolled.
        !isEmpty &&
          isPage &&
          "pb-[var(--c3-style-spacing-16)] has-[[data-slot=ai-chat-input-conversation-bar]]:pb-0",
      )}
    >
      {!isEmpty ? <AiChatEdgeFade edge="bottom" /> : null}
      {!isEmpty && showButton ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-full flex justify-center pb-[var(--c3-style-spacing-24)]">
          <AiChatScrollToBottom className="pointer-events-auto" onClick={handleButtonClick} />
        </div>
      ) : null}
      {inputStickySlot}
      {composerSlot}
    </div>
  )

  // ONE wrapper for all states. Only the layout classes and the `content`
  // region above the footer differ between empty and in-use; the outer node
  // and the trailing footer keep their identity so the composer is NOT
  // remounted on the empty→in-use transition. The root is at least as tall as
  // the host viewport (min-h-full) and grows with the thread — it never clips
  // or scrolls itself.
  return (
    <div
      ref={mergeRefs(rootRef, ref)}
      data-slot="ai-chat"
      data-type={type}
      data-context={context}
      className={cn(
        "isolate flex min-h-full w-full shrink-0 flex-col items-center",
        isEmpty && (isPage ? "justify-center gap-16" : "justify-end"),
        className,
      )}
      {...props}
    >
      {content}
      {footer}
    </div>
  )
}

export { AiChat, AiChatScrollToBottom }
export type { AiChatProps, AiChatType, AiChatContext }
