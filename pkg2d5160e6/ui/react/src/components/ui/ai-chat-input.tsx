/**
 * AiChatInput — the AI Chat composer.
 *
 * Its own Ion component (registry `ai-chat-input`, doc ./ai-chat-input.md),
 * part of the AI Chat family. Import from "@/components/ui/ai-chat" (the family
 * barrel) or from this file directly.
 *
 * Contains: AiChatInput (the composer box: quote bar, file pills, connected
 * apps, editor field, action bar, conversation bar). Split across sibling
 * part files (registry `ai-chat-input` → code.parts):
 *   ai-chat-file-pill.tsx       AiChatFilePill (Figma child set Input / File Pill)
 *   ai-chat-input-data.ts       public types + default model/effort/app/tool catalogs
 *   ai-chat-input-editor.ts     useAiChatInputEditor — inline-badge editor + "/" menu state
 *   ai-chat-input-controls.tsx  + menu, mode menu, model/effort controls, context gauge
 * Figma: input 45582-13413 · context gauge 52381-85396 · mode / model / effort
 * interactions 52416-67158 · file pill 45573-12657.
 */
import * as React from "react"
import { createPortal } from "react-dom"
import { ArrowUp, Box, ListFilter, Square, TextQuote, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { GhostIconButton } from "./ai-chat-shared"
import { AiChatFilePill } from "./ai-chat-file-pill"
import { formatAiChatFileSize } from "./ai-chat-utils"
import {
  AI_CHAT_DEFAULT_APPS,
  AI_CHAT_DEFAULT_EFFORTS,
  AI_CHAT_DEFAULT_MODELS,
  AI_CHAT_DEFAULT_TOOLS,
} from "./ai-chat-input-data"
import type {
  AiChatApp,
  AiChatEffortLevel,
  AiChatMode,
  AiChatModelGroup,
  AiChatSendContext,
  AiChatToolGroup,
} from "./ai-chat-input-data"
import { serializeEditor, useAiChatInputEditor } from "./ai-chat-input-editor"
import {
  AiChatAddMenu,
  AiChatContextButton,
  AiChatModeMenu,
  AiChatModelControls,
} from "./ai-chat-input-controls"

// ---------------------------------------------------------------------------
// AiChatInput — Figma "AI Chat /  Input" 45582-13413.
// The composer. An input box (bg-primary, border-input, radius-6) containing:
//   - optional Quote Bar (top strip, bg-secondary, border-input)
//   - optional File Pills row (overflow-x scroll, gap-8, pt/px-12)
//   - a text area (placeholder "Ask C3 AI Assistant...", P2, p-12)
//   - an action bar (p-12, gap-8):
//       • Left actions (gap-4): ghost icon "+" (Lucide plus, 44627:14593) + the
//         MODE SELECTOR — Ghost Button sm (52411:65235: p-8, gap-4, min-w-56,
//         max-h-28, L3 Bold fg-neutral, 16px left icon, no right icon).
//       • Right Actions (gap-4, 52411:64557): CONTEXT GAUGE ghost icon button
//         (52411:64119 → Context Gauge 52381:85396) + MODEL/EFFORT Ghost Button
//         sm, label only (52411:64120, "Claude Opus 5.5 · Max").
//       • Responsive: the model/effort label truncates FIRST (user rule,
//         2026-10-02) — left actions never shrink below content; the right
//         group and model button are the only shrinkable items.
//     plus a send control that swaps on the Figma `Status` axis (set 45582-13413):
//       • Default / Filled (44629-14886 / 45582-13414) → a SOLID accent send
//         button (Figma "Solid Icon Button" 44627-14610, bg-accent-inverse,
//         p-6=spacing-15, radius-4, 16px ArrowUp glyph).
//       • Sent / generating (45582-13488) → a SOLID NEUTRAL STOP button (Figma
//         "Solid Icon Button" 45582-13508, style=neutral: bg-neutral-inverse
//         #525252, fg-inverse #fafafa glyph, p-6, radius-4, 16px rounded-square
//         stop glyph → lucide `Square`). Fired via `onStop`. Toggled by
//         `generating` (default false).
// Below the box, an optional Conversation Bar (min-h-32, py-2): a bottom-left
// ghost text button, a centered "N tokens used in conversation" (L4 fg-secondary),
// and a bottom-right ghost icon. HIDDEN by default (Figma `Show Conversation Bar`
// default = false on set 45582-13413).
//
// The empty-state base variants hide the conversation bar, file pills, and quote
// bar (showConversationBar/showFilePills/showQuoteBar = false).
// ---------------------------------------------------------------------------

type AiChatInputProps = Omit<React.ComponentProps<"div">, "onChange" | "onSubmit"> & {
  /** Placeholder for the text field. Default "Ask C3 AI Assistant...". */
  placeholder?: string
  /** Controlled value. When omitted the field is uncontrolled. */
  value?: string
  /** Initial text when uncontrolled. Default `""`. */
  defaultValue?: string
  /** Change handler for the text field. */
  onValueChange?: (value: string) => void
  /** Submit handler (send button / Enter). Receives the current text + the connected apps, the selected tools/skills (cleared right after), and `parts` — the message in order with each tool/skill badge at the position it was inserted. `value` is the text only (badges contribute nothing). */
  onSend?: (value: string, context: AiChatSendContext) => void
  /** Figma `Quote Bar` — a quoted-text strip pinned to the top of the box. */
  quote?: React.ReactNode
  /** Called when the quote bar's remove (X) is pressed. */
  onClearQuote?: () => void
  /** Figma `File Pills` — attachment pills inside the box. CONTROLLED when passed (pass <AiChatFilePill>s; `null` = no pills). When OMITTED the composer manages attachments itself: files picked via "Add Files or Photos" render as Style=Input pills (name + size, remove X), are passed to `onSend` as `context.files`, and clear after each send. */
  files?: React.ReactNode
  /** Fired by the + menu's "Add Files or Photos" item (Figma 52420:71962), right before the native file picker opens. */
  onAddFiles?: () => void
  /** Fired with the files the user picked in the native file picker opened by "Add Files or Photos". Not fired on cancel. Fires in both modes; with controlled `files`, render them yourself (<AiChatFilePill>). */
  onFilesSelected?: (files: File[]) => void
  /** `accept` for the native file picker (e.g. "image/*,.pdf"). Default: any file. */
  fileAccept?: string
  /** Connectable apps for + → Connect an App (Figma 52421:72271). Default AI_CHAT_DEFAULT_APPS (c3.ai application list). */
  apps?: AiChatApp[]
  /** Controlled connected app values. Connected apps apply to ONE message — CLEARED after each send (like tools/skills). */
  connectedApps?: string[]
  /** Uncontrolled initial connected apps. Default []. */
  defaultConnectedApps?: string[]
  /** Fired when an app is connected (menu check) or removed (badge X / menu uncheck / the post-send clear). */
  onConnectedAppsChange?: (values: string[]) => void
  /** Tools & Skills sections (Figma 52421:73273). Default AI_CHAT_DEFAULT_TOOLS. */
  tools?: AiChatToolGroup[]
  /** Controlled selected tool/skill values. Multiple allowed; CLEARED after each send. */
  selectedTools?: string[]
  /** Uncontrolled initial tools/skills. Default []. */
  defaultSelectedTools?: string[]
  /** Fired when a tool/skill is added or removed (incl. the post-send clear). */
  onSelectedToolsChange?: (values: string[]) => void
  // NO leftActions / rightActions overrides: the action bar is FIXED to the
  // Figma composer (+ · mode selector | context gauge · model/effort · send).
  // There are no custom composers (user rule, 2026-10-02).
  /** Show the agent controls: the mode selector, the context gauge and the
   *  model/effort button. Default `true` (Figma AI Chat / Input 45582-13413
   *  draws them). Pass `false` for the **C3 AI Assistant** (side panel and
   *  full page; user rule 2026-10-19), which shows only + and send/stop.
   *  C3 Code keeps them. When `false`, the mode / context / model props do nothing. */
  agentControls?: boolean
  /** Controlled composer mode ("agent" | "plan"). */
  mode?: AiChatMode
  /** Uncontrolled initial mode. Default "agent". */
  defaultMode?: AiChatMode
  /** Fired when the user picks a mode from the mode selector menu. */
  onModeChange?: (mode: AiChatMode) => void
  /** Context-window usage, 0–1. Drives the Context Gauge arc. Default 0.
   *  Ignored when `contextTokens` is set (the fraction is derived from it). */
  contextUsage?: number
  /** Context-window token counts — the PREFERRED source. Drives the gauge arc
   *  (used / limit), the tooltip title ("60% Context Used"), and the tooltip
   *  subtitle ("600K / 1000K used", Figma 52434:81110) from one place. Omitted →
   *  gauge + title from `contextUsage`, no subtitle. */
  contextTokens?: { used: number; limit: number }
  /** Context gauge tooltip TITLE override (Figma 52434:81110, L2). Default "{n}% Context Used". */
  contextLabel?: React.ReactNode
  /** Fired when the context gauge button is pressed. */
  onContextClick?: () => void
  /** Model/effort button label override (Figma 52411:64120). Default = "<model label> · <effort label>" from `models`/`efforts`, falling back to "Opus 5.5 · Max". Truncates first when space is tight. */
  modelLabel?: React.ReactNode
  /** Fired when the model/effort button is pressed (in addition to opening the popover, if any). */
  onModelClick?: () => void
  /** Models for the picker (Figma 52416:67061), grouped by provider. Default AI_CHAT_DEFAULT_MODELS (Claude + OpenAI). */
  models?: AiChatModelGroup[]
  /** Controlled selected model `value`. */
  model?: string
  /** Uncontrolled initial model `value`. Default "claude-opus-5.5". */
  defaultModel?: string
  /** Fired when a model is chosen in the picker. */
  onModelChange?: (value: string) => void
  /** Effort levels, lowest → highest — one slider stop each (Figma Input/Slider 52411:66429). Default AI_CHAT_DEFAULT_EFFORTS (Low · Medium · High · Extra High · Max). */
  efforts?: AiChatEffortLevel[]
  /** Controlled selected effort `value`. */
  effort?: string
  /** Uncontrolled initial effort `value`. Default "max". */
  defaultEffort?: string
  /** Fired when the effort slider moves to a new level. */
  onEffortChange?: (value: string) => void
  /** Figma `Conversation Bar` visibility. Default FALSE (Figma `Show Conversation Bar` default). */
  showConversationBar?: boolean
  /** Bottom-left conversation-bar slot — defaults to a ghost text button. */
  conversationBarStart?: React.ReactNode
  /** Bottom-right conversation-bar slot — defaults to a ghost icon button. */
  conversationBarEnd?: React.ReactNode
  /** Figma "154 tokens used in conversation" (L4 fg-secondary, centered). */
  tokenUsage?: React.ReactNode
  /** Disable the send button. */
  sendDisabled?: boolean
  /** Figma `Status=Sent` — the response is generating. true → the send button
   *  becomes a soft-neutral STOP button (fires `onStop`); false → the solid
   *  accent ArrowUp send button. Default false. */
  generating?: boolean
  /** Called when the stop button is pressed (generating state only). */
  onStop?: () => void
  /** Called when the user submits (Enter / implicit send) WHILE a response is
   *  generating — i.e. a QUEUED message. Receives the current value. Figma's
   *  `Status=Sent` composer stays editable (placeholder still shown, node
   *  45582:13488); submitting while generating enqueues the message rather than
   *  starting a turn. When omitted, submitting while generating is a no-op (the
   *  send control is the Stop button, so there is no click path — only Enter). */
  onQueue?: (value: string) => void
}

/**
 * Horizontally scrolling composer row (File Pills 44629:14804 / Connected Apps
 * 52425:73455): gap-8, pt/px spacing/12, clipped. Both edges carry a 12px
 * "scroll gradation" (44629:14837/14838, 52425:73460/73461) pinned to the edge,
 * stretched to row height: basic/bg/primary at the edge → opacity/primary-inverse/05
 * inward. The fades cover exactly the 12px side padding, so content scrolls under them.
 */
function ScrollFadeRow({ slot, children }: { slot: string; children: React.ReactNode }) {
  const fade =
    "pointer-events-none absolute inset-y-0 z-10 w-[var(--c3-style-spacing-12)] from-[var(--c3-style-basic-bg-primary)] to-[var(--c3-style-opacity-primary-inverse-05)]"
  return (
    <div data-slot={slot} className="relative w-full">
      <div className="flex w-full items-center gap-[var(--c3-style-spacing-8)] overflow-x-auto px-[var(--c3-style-spacing-12)] pt-[var(--c3-style-spacing-12)]">
        {children}
      </div>
      <div aria-hidden data-slot={`${slot}-fade-left`} className={cn(fade, "left-0 bg-gradient-to-r")} />
      <div aria-hidden data-slot={`${slot}-fade-right`} className={cn(fade, "right-0 bg-gradient-to-l")} />
    </div>
  )
}

function AiChatInput({
  className,
  placeholder = "Ask C3 AI Assistant...",
  value,
  defaultValue = "",
  onValueChange,
  onSend,
  quote,
  onClearQuote,
  files,
  onAddFiles,
  onFilesSelected,
  fileAccept,
  apps = AI_CHAT_DEFAULT_APPS,
  connectedApps: connectedAppsProp,
  defaultConnectedApps = [],
  onConnectedAppsChange,
  tools = AI_CHAT_DEFAULT_TOOLS,
  selectedTools: selectedToolsProp,
  defaultSelectedTools = [],
  onSelectedToolsChange,
  agentControls = true,
  mode: modeProp,
  defaultMode = "agent",
  onModeChange,
  contextUsage = 0,
  contextLabel,
  contextTokens,
  onContextClick,
  modelLabel,
  onModelClick,
  models = AI_CHAT_DEFAULT_MODELS,
  model: modelProp,
  defaultModel = "claude-opus-5.5",
  onModelChange,
  efforts = AI_CHAT_DEFAULT_EFFORTS,
  effort: effortProp,
  defaultEffort = "max",
  onEffortChange,
  showConversationBar = false,
  conversationBarStart,
  conversationBarEnd,
  tokenUsage,
  sendDisabled = false,
  generating = false,
  onStop,
  onQueue,
  ...props
}: AiChatInputProps) {
  const [internal, setInternal] = React.useState(defaultValue)
  // `!= null` (not `!== undefined`): a `value={null}` from loose callers stays
  // uncontrolled, as it always has.
  const isControlled = value != null
  const current = isControlled ? value : internal

  const setValue = (next: string) => {
    if (!isControlled) setInternal(next)
    onValueChange?.(next)
  }

  // Built-in attachments — used only when `files` is omitted (uncontrolled).
  // Nothing is uploaded: the pills read each File's name + size locally.
  const filesControlled = files !== undefined
  const [internalFiles, setInternalFiles] = React.useState<{ id: string; file: File }[]>([])
  const addPickedFiles = (picked: File[]) => {
    if (!filesControlled) {
      setInternalFiles((prev) => [
        ...prev,
        ...picked.map((file) => ({ id: crypto.randomUUID(), file })),
      ])
    }
    onFilesSelected?.(picked)
  }
  const filesNode = filesControlled
    ? files
    : internalFiles.length > 0
      ? internalFiles.map(({ id, file }) => (
          <AiChatFilePill
            key={id}
            label={file.name}
            value={formatAiChatFileSize(file.size)}
            onRemove={() => setInternalFiles((prev) => prev.filter((f) => f.id !== id))}
          />
        ))
      : null

  const handleSend = () => {
    if (sendDisabled) return
    const parts = editorRef.current ? serializeEditor(editorRef.current).parts : [{ type: "text" as const, text: current }]
    onSend?.(current, {
      apps: appValues,
      tools: toolValues,
      parts,
      files: internalFiles.map((f) => f.file),
    })
    // Tools/skills AND connected apps apply to ONE message (user rules
    // 2026-10-02): both clear on send.
    if (toolValues.length > 0) setTools([])
    if (appValues.length > 0) setApps([])
    // Built-in attachments also apply to one message.
    if (internalFiles.length > 0) setInternalFiles([])
  }

  // Submit a QUEUED message (Enter while generating). The composer stays
  // editable in the Sent state; this enqueues instead of starting a turn.
  const handleQueue = () => {
    if (!current.trim()) return
    onQueue?.(current)
  }

  const [internalMode, setInternalMode] = React.useState<AiChatMode>(defaultMode)
  const mode = modeProp ?? internalMode
  const selectMode = (next: AiChatMode) => {
    if (modeProp == null) setInternalMode(next)
    onModeChange?.(next)
  }

  // --- Connected apps (cleared after each send) -------------------------------
  const [internalApps, setInternalApps] = React.useState<string[]>(defaultConnectedApps)
  const appValues = connectedAppsProp ?? internalApps
  const setApps = (next: string[]) => {
    if (connectedAppsProp == null) setInternalApps(next)
    onConnectedAppsChange?.(next)
  }
  const toggleApp = (v: string) =>
    setApps(appValues.includes(v) ? appValues.filter((a) => a !== v) : [...appValues, v])

  // --- Tools & skills (multiple; cleared after each send) --------------------
  const [internalTools, setInternalTools] = React.useState<string[]>(defaultSelectedTools)
  const toolValues = selectedToolsProp ?? internalTools
  const setTools = (next: string[]) => {
    if (selectedToolsProp == null) setInternalTools(next)
    onSelectedToolsChange?.(next)
  }
  const allTools = tools.flatMap((g) => g.items)
  const toolLabel = (v: string) => allTools.find((t) => t.value === v)?.label ?? v
  const appLabel = (v: string) => apps.find((a) => a.value === v)?.label ?? v

  // --- Editor: contentEditable text with INLINE tool/skill badges -------------
  // State, effects and key handling live in ./ai-chat-input-editor.ts. Enter
  // (no Shift, slash menu closed) QUEUES while generating (Figma Sent composer
  // stays editable); otherwise it sends.
  const {
    editorRef,
    fieldRef,
    hosts,
    slashHintAt,
    slashGroups,
    slashOpen,
    activeSlash,
    setSlashActive,
    setSlashDismissed,
    addTool,
    seedSlash,
    editorHandlers,
  } = useAiChatInputEditor({
    tools,
    current,
    setValue,
    toolValues,
    setTools,
    onEnter: () => (generating ? handleQueue() : handleSend()),
  })

  return (
    <div
      data-slot="ai-chat-input"
      className={cn("flex w-full flex-col items-start justify-center overflow-hidden", className)}
      {...props}
    >
      <div
        data-slot="ai-chat-input-box"
        className="flex w-full flex-col items-start overflow-hidden rounded-[var(--c3-style-border-radius-6)] border border-[var(--c3-style-basic-border-input)] bg-[var(--c3-style-basic-bg-primary)]"
      >
        {quote != null ? (
          <div
            data-slot="ai-chat-input-quote"
            className="flex w-full items-center gap-[var(--c3-style-spacing-8)] overflow-hidden border-b border-[var(--c3-style-basic-border-input)] bg-[var(--c3-style-basic-bg-secondary)] px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-4)]"
          >
            <TextQuote className="size-3 shrink-0 text-[var(--c3-style-basic-fg-secondary)]" />
            <span className="min-w-px flex-1 truncate text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]">
              {quote}
            </span>
            <GhostIconButton aria-label="Remove quote" onClick={onClearQuote}>
              <X className="size-4" />
            </GhostIconButton>
          </div>
        ) : null}

        {filesNode != null ? (
          <ScrollFadeRow slot="ai-chat-input-files">{filesNode}</ScrollFadeRow>
        ) : null}

        {appValues.length > 0 ? (
          // Figma `Connected Apps` 52425:73455 (component prop Show Connected
          // Apps, default false → shown only while ≥1 app is connected): a row
          // between File Pills and the input, horizontal, gap-8, pt/px
          // spacing/12, pb-0, clipped + scrolls horizontally (same frame spec
          // as File Pills 44629:14804). Badges = Soft Badge Secondary · md ·
          // Square, Left Icon (Lucide box) + Closable (52425:73457). Apps
          // apply to ONE message: cleared on send (or removed via X / the menu).
          <ScrollFadeRow slot="ai-chat-input-connected-apps">
            {appValues.map((v) => (
              <Badge
                key={v}
                variant="soft"
                appearance="neutral"
                size="md"
                shape="square"
                data-slot="ai-chat-input-app-badge"
                leadingIcon={<Box className="size-3" />}
                onDelete={() => setApps(appValues.filter((a) => a !== v))}
              >
                {appLabel(v)}
              </Badge>
            ))}
          </ScrollFadeRow>
        ) : null}

        <div ref={fieldRef} data-slot="ai-chat-input-field" className="relative flex w-full flex-col items-start p-[var(--c3-style-spacing-12)]">
          {/* Plain-text editor with inline tool/skill badges (see editor logic
              in ./ai-chat-input-editor.ts). Figma 52421:73261 (tool badge) draws no placeholder, so it
              shows only while there's no text AND no badge. */}
          {current === "" && hosts.length === 0 ? (
            <span
              aria-hidden="true"
              data-slot="ai-chat-input-placeholder"
              className="pointer-events-none absolute inset-x-[var(--c3-style-spacing-12)] top-[var(--c3-style-spacing-12)] truncate text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]"
            >
              {placeholder}
            </span>
          ) : null}
          <div
            ref={editorRef}
            role="textbox"
            aria-multiline="true"
            aria-label={placeholder}
            aria-placeholder={placeholder}
            data-slot="ai-chat-input-editor"
            // `true` (not "plaintext-only") so assistive tech + testing-library
            // treat it as a textbox; plain text is enforced by onPaste/onDrop +
            // blocking the rich-format shortcuts below.
            contentEditable
            suppressContentEditableWarning
            {...editorHandlers}
            className={cn(
              // engineering-ignore E3 -- Figma AI Chat / Input (45582-13413) has no focused state (Default/Filled/Sent only); the caret marks focus
              "min-h-5 w-full whitespace-pre-wrap break-words bg-transparent text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-primary)] outline-none",
              // Figma 52421:73254: the typed "/query" token is fg-accent.
              "[&::highlight(ai-chat-slash)]:text-[var(--c3-style-basic-fg-accent)]",
            )}
          />
          {/* Tool/skill = Soft Badge Accent sm square, no icon, not closable
              (52421:73257), portalled into its inline host. Removed with
              Backspace/Delete beside it; cleared after send. */}
          {hosts.map((h) =>
            createPortal(
              <Badge variant="soft" appearance="accent" size="sm" shape="square" data-slot="ai-chat-input-tool-badge">
                {toolLabel(h.value)}
              </Badge>,
              h.el,
              h.id,
            ),
          )}
          {slashHintAt ? (
            // Figma 52421:73254: after "/", the hint "type to search..." at 50%
            // fg-accent, placed right after the "/" wherever it sits.
            <span
              aria-hidden="true"
              data-slot="ai-chat-input-slash-hint"
              style={{ left: slashHintAt.left, top: slashHintAt.top, height: slashHintAt.height }}
              className="pointer-events-none absolute flex items-center whitespace-nowrap text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-accent)] opacity-50"
            >
              type to search...
            </span>
          ) : null}
          {/* Tools & Skills menu (Figma 52421:73273): opens ABOVE the composer
              box, start-aligned, while the caret is in a "/query" token. Focus stays in
              the editor; ArrowUp/Down move, Enter/click adds a badge. Each
              section = Menu Section Title "<label> (<live count>)" + items, divided
              by a Separator. */}
          <DropdownMenu
            side="top"
            align="start"
            className="w-[200px]"
            anchorRef={editorRef}
            // Anchored to the editor (no trigger): name the slash menu itself.
            aria-label="Slash commands"
            sideOffset={1}
            open={slashOpen}
            onOpenChange={(o) => {
              if (!o) setSlashDismissed(true)
            }}
            autoFocus={false}
            activeValue={activeSlash}
            onActiveValueChange={setSlashActive}
            ignoreOutside={(t) => editorRef.current?.contains(t as Node) ?? false}
          >
            {slashGroups.flatMap((g, gi) => [
              gi > 0 ? <DropdownMenuSeparator key={`sep-${g.label}`} /> : null,
              <DropdownMenuLabel key={`label-${g.label}`}>{`${g.label} (${g.items.length})`}</DropdownMenuLabel>,
              ...g.items.map((t) => (
                <DropdownMenuItem key={t.value} value={t.value} label={t.label} onSelect={() => addTool(t.value)} />
              )),
            ])}
          </DropdownMenu>
        </div>

        <div data-slot="ai-chat-input-actions" className="flex w-full items-center gap-[var(--c3-style-spacing-8)] p-[var(--c3-style-spacing-12)]">
          {/* Left actions (44627:14560): fills the row (flex-1) but never shrinks
              below its content (min-w-max) — so the right group truncates first. */}
          <div className="flex min-w-max flex-1 items-center gap-[var(--c3-style-spacing-4)]">
            <AiChatAddMenu
              fileAccept={fileAccept}
              onAddFiles={onAddFiles}
              addPickedFiles={addPickedFiles}
              apps={apps}
              appValues={appValues}
              toggleApp={toggleApp}
              seedSlash={seedSlash}
            />
            {agentControls ? <AiChatModeMenu mode={mode} selectMode={selectMode} /> : null}
          </div>
          {/* Right Actions (52411:64557, gap-4): shrinkable (min-w-0) so the
              model/effort label truncates before anything else. Omitted
              entirely without agent controls (C3 AI Assistant). */}
          {agentControls ? (
            <div data-slot="ai-chat-input-right-actions" className="flex min-w-0 items-center gap-[var(--c3-style-spacing-4)]">
              <AiChatContextButton
                contextUsage={contextUsage}
                contextTokens={contextTokens}
                contextLabel={contextLabel}
                onContextClick={onContextClick}
              />
              <AiChatModelControls
                modelLabel={modelLabel}
                onModelClick={onModelClick}
                models={models}
                model={modelProp}
                defaultModel={defaultModel}
                onModelChange={onModelChange}
                efforts={efforts}
                effort={effortProp}
                defaultEffort={defaultEffort}
                onEffortChange={onEffortChange}
              />
            </div>
          ) : null}
          {generating ? (
            // Figma `Status=Sent` 45582-13488 → "Solid Icon Button" 45582-13508
            // (style=neutral, size=sm): bg-neutral-inverse (#525252) solid button,
            // p-6 (spacing-15), radius-4, 16px rounded-square stop glyph
            // (Lucide square). The solid-neutral variant already colors the glyph
            // fg-inverse (#fafafa) to match, so no glyph color override.
            // Usage audit: Figma draws Send/Stop as solid icon-only buttons
            // (45582-13508), an approved exception to button.md "Usage — icons"
            // (button-icon-only-primary) and, for Stop, button-pairs.
            <Button
              type="button"
              variant="solid"
              appearance="neutral"
              size="icon-md"
              onClick={onStop}
              aria-label="Stop generating"
              data-usage-audit="off"
              className="size-7 rounded-[var(--c3-style-border-radius-4)]"
            >
              <Square className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="solid"
              appearance="accent"
              size="icon-md"
              disabled={sendDisabled}
              onClick={handleSend}
              aria-label="Send message"
              data-usage-audit="off"
              className="size-7 rounded-[var(--c3-style-border-radius-4)]"
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
      </div>

      {showConversationBar ? (
        <div
          data-slot="ai-chat-input-conversation-bar"
          className="relative flex min-h-8 w-full items-center gap-[var(--c3-style-spacing-8)] overflow-hidden py-[var(--c3-style-spacing-2)]"
        >
          <div className="flex min-w-px flex-1 items-center">
            {conversationBarStart ?? (
              <Button
                type="button"
                variant="ghost"
                appearance="neutral"
                size="sm"
                className="min-w-[56px] text-c3-bold-label-l3"
              >
                Button
              </Button>
            )}
          </div>
          {tokenUsage != null ? (
            <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 truncate text-center text-c3-regular-label-l4 text-[var(--c3-style-basic-fg-secondary)]">
              {tokenUsage}
            </span>
          ) : null}
          <div className="flex min-w-px flex-1 items-center justify-end">
            {conversationBarEnd ?? (
              <GhostIconButton aria-label="Conversation options">
                <ListFilter className="size-4" />
              </GhostIconButton>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export { AiChatInput }
export type { AiChatInputProps }
