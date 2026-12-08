/**
 * AI Chat questions — the objects an assistant uses to ask the USER something
 * mid-turn: a single- or multi-choice question, a free-text question, a
 * multi-question step-through, a plan to review, or a short form — and the
 * answered summary each one collapses into.
 *
 * Its own Ion component (registry `ai-chat-question`, doc ./ai-chat-question.md),
 * part of the AI Chat family. Import from "@/components/ui/ai-chat" (the family
 * barrel) or from this file directly.
 *
 * Contains: AiChatQuestion, AiChatQuestionOptions, AiChatQuestionOption,
 * AiChatQuestionOtherOption, AiChatQuestionSummary, AiChatQuestionAnswer,
 * AiChatPermissionRequest, AiChatPermissionAction ("User Permission" 53061:40727).
 * Figma: "User Questions" frame 52888-94777 (C3-Ion-Library---9.x; supersedes
 * 52744-68278) — a usage frame of examples, not a component set — and the
 * "User Question Card" component set 53015-112477 (the option card). Re-read
 * 2026-10-19 (the option cards were redesigned):
 *
 *   Every card        Container md, 1px border, r6 → Header with NO avatar
 *                     (avatar slot hidden in every example): title H6
 *                     fg-primary, subtitle P3 fg-secondary ("Question" on a
 *                     single question) → Content → footer Action Group
 *                     Scenario=Modal/Sticky (28px buttons).
 *                     Every Text Input is Size=sm (28px, py-4; main px-8) → Input
 *                     inside the card defaults to size="sm" (TextInputSizeProvider).
 *                     (The Free Text instance 52888:94882 overrides px to 12;
 *                     not reproduced — open design question, see the .md.)
 *   Option layouts    Container Full-width Content=Yes (45084-20384: header +
 *                     footer rows p16, body flush, gap 0) → the options list
 *                     px-8 gap-8 of User Question Cards (below).
 *   Single Question   53061:38306  "How Do You Want to Fix the Memory Error?" /
 *                                  "Question"; Skip + Submit
 *   Multi Select      52888:94977  Selection Type=Multi-Select cards
 *   Free Text         52888:94883  Container contained (p16 gap16) + one Text Input sm
 *   Multi Question    52888:94918  Header subtitle "2/3 questions" + ghost "Back"
 *
 *   User Question Card 53015-112477 — Selection Type (Single | Multi-Select) ×
 *   State (Idle | Selected): a Card / Card Base instance with its stroke
 *   removed (Idle: no fill; Selected: bg-primary + bg-selected), r6 → Card Slot
 *   p8 gap12 items-center → Content row gap8 items-center: Avatar Square
 *   Initials 28-sm (the option letter A, B, C…; Selected overrides fill +
 *   stroke to bg-selected and the letter to fg-accent) + Header sm (Card)
 *   (title L3 fg-primary, subtitle P3 fg-secondary, gap 2) or a Text Input sm
 *   placeholder "Other". Multi-Select adds Checkbox sm in a 16×28 frame.
 *   Answered          52888:94824 / 94837 / 94850 / 94935  Container p-0, no
 *                                  header / footer → List Item(s) p-16 + bottom
 *                                  Border, gap-0: label P3 fg-secondary (the
 *                                  question) over value P3 fg-primary (the answer)
 *   Generated Plan    52888:94997  title "Review Plan to …" + subtitle "5 steps" ·
 *                                  AI Chat / To-do List / List Item rows ·
 *                                  outline "Reject" + solid "Accept"
 *   Plan answered     52888:95033  AI Process Instance, "Plan Approved"
 *   Form              52888:95023  Input Frame (label L3) + Text Input sm ·
 *                                  Separator · Header md "Build Application Plan"
 *                                  + subtitle "5 steps" · to-do rows ·
 *                                  outline "Cancel" + solid "Create"
 *   Form result       52888:95032  the Application artifact card → AiChatArtifactCard
 *
 * Every visual part is a shipped component (Container, Header, Card /
 * SelectableCard / CheckboxCard, ListItem, Input, Checkbox, ActionGroup, Button),
 * configured as the node draws it. These components are presentational and
 * controlled: they own selection state (controlled or uncontrolled), never the
 * conversation. The chat engine decides where a question shows and what its
 * answer does.
 */
import * as React from "react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { AI_CHAT_PERMISSION_DECISION_LABELS, type AiChatPermissionDecision } from "./ai-chat-utils"
import { ActionGroup } from "./action-group"
import { Avatar } from "./avatar"
import { Button } from "./button"
import { Card, CheckboxCard, SelectableCard } from "./card"
import { DropdownMenuItem } from "./dropdown-menu"
import { SplitButton } from "./split-button"
import { Checkbox } from "./checkbox"
import { Container } from "./container"
import { Header } from "./header"
import { TextInput, TextInputSizeProvider } from "./text-input"
import { ListItem } from "./list-item"
import { ListItemGroup } from "./list-item-group"

// User Question Card (53015-112477) → its Card / Card Base instance: strokes
// removed (no border in any state, so the Card Slot's 8px padding is the whole
// inset: 46px with a description, 44px label-only), Idle has NO fill, Selected
// paints bg-primary under bg-selected. Hover overlay, focus ring and radius 6
// stay Card's own (Card Base `Hover` property).
const OPTION_CARD_SURFACE = [
  "w-full border-0 bg-transparent",
  "data-[state=checked]:bg-[var(--c3-style-basic-bg-primary)]",
  "data-[state=checked]:bg-[image:linear-gradient(var(--c3-style-basic-bg-selected),var(--c3-style-basic-bg-selected))]",
].join(" ")

// Card Slot: p8, gap12, items-center (the Multi-Select checkbox frame centers
// on the row) — overrides the selectable body's p16 / items-start.
const OPTION_SLOT =
  "[&_[data-slot=card-selectable-content]]:items-center [&_[data-slot=card-selectable-content]]:p-[var(--c3-style-spacing-8)]"

// The Avatar instance in the Selected variants overrides fill + stroke to
// basic/bg-selected and the letter to basic/fg-accent (53015:112478,
// 53059:37689) — there's no Avatar State for it, so it's set here, keyed off
// the card's data-state. `!` beats avatar.scss (unlayered).
const OPTION_AVATAR_SELECTED = [
  "group-data-[state=checked]:bg-[var(--c3-style-basic-bg-selected)]!",
  "group-data-[state=checked]:border-[var(--c3-style-basic-bg-selected)]!",
  // String.raw: the class must be byte-identical to the source text Tailwind
  // scans; `\_` keeps BEM's `__` from becoming spaces in the arbitrary variant.
  String.raw`group-data-[state=checked]:[&_.avatar\_\_initials]:text-[var(--c3-style-basic-fg-accent)]!`,
].join(" ")

// Figma Header Size=sm (Card) (50529:99583 / 44751:4645) titles are C3 Regular/
// Label/L3 (12/12) and Subtitle=True puts 2px between title and subtitle. The
// shipped Header sm still renders P3 Bold 12/16 with a 0 gap (Header drift,
// flagged in the parity shard) — match the node here until Header is re-audited.
const OPTION_HEADER = String.raw`min-w-0 flex-1 [&_.header\_\_title]:text-c3-regular-label-l3 [&_.header\_\_main]:gap-[var(--c3-style-spacing-2)]!`

/** The option letter for position `index` (A, B, C… as every example draws). */
function optionLetter(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1)
}

// The option label is single-line in Figma (whitespace-nowrap) → truncate (AGENTS.md
// → "Text overflow").
const TRUNCATE_LABEL =
  "min-w-0 [&_[data-slot=list-header]]:min-w-0 [&_[data-slot=list-header-label]]:min-w-0 [&_[data-slot=list-header-label]]:shrink [&_[data-slot=list-header-label-text]]:min-w-0"

// ---------------------------------------------------------------------------
// AiChatQuestion — the question card shell (every drawn example).
// ---------------------------------------------------------------------------

type AiChatQuestionProps = Omit<React.ComponentProps<"div">, "title" | "children"> & {
  /** The question / card title (Figma Header title, H6 fg-primary). Title Case. */
  title: React.ReactNode
  /**
   * Line under the title (Figma Header Subtitle=True, P3 fg-secondary): "Question"
   * on a single question (53061:38306 / 52888:94977 / 52888:94883), the
   * multi-question progress, e.g. "2/3 questions" (52888:94918), or a plan's
   * step count, "5 steps" (52888:94997).
   */
  subtitle?: React.ReactNode
  /**
   * The card's actions (Figma footer). Pass an `<ActionGroup scenario="modal-sticky"
   * size="sm">`: secondary = outline "Skip" / "Reject" / "Cancel", primary = solid
   * "Submit" / "Accept" / "Create", tertiary = ghost "Back" (multi-question only).
   */
  footer?: React.ReactNode
  /**
   * The answer area (Figma Content): an `<AiChatQuestionOptions>`, a `<TextInput>`,
   * to-do rows for a plan, or form fields. Every `<TextInput>` inside defaults to
   * `size="sm"` (Figma Text Input Size=sm, 28px, in every example). A direct
   * `<AiChatQuestionOptions>` child switches the card to the Container
   * Full-width Content layout the option examples draw (header / footer rows
   * p16, body flush; the options list insets itself 8px).
   */
  children?: React.ReactNode
}

function AiChatQuestion({
  className,
  title,
  subtitle,
  footer,
  children,
  ...props
}: AiChatQuestionProps) {
  // Figma: option examples (53061:38306 / 52888:94977 / 52888:94918) use
  // Container Full-width Content=Yes; Free Text / Plan / Form stay contained.
  const hasOptions = React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === AiChatQuestionOptions,
  )
  return (
    <Container
      data-slot="ai-chat-question"
      size="md"
      fullWidthContent={hasOptions}
      // Figma: every card WITH a subtitle draws its Header's Title frame at
      // 20px (Headers 36 = 20 + 16; 53061:38306 / 52888:94883 / 52888:94918 /
      // 52888:94977 / 52888:94997 / 53061:40727) → Header alignment "top" (no
      // 28px action-row min-height). The subtitle-less Form (52888:95023)
      // draws a 28px Title frame → "header".
      headerAlignment={subtitle != null ? "top" : "header"}
      className={cn("w-full", className)}
      title={title}
      subtitle={subtitle}
      footer={footer}
      {...props}
    >
      <TextInputSizeProvider size="sm">
        <div
          data-slot="ai-chat-question-content"
          className="flex w-full flex-col gap-[var(--c3-style-spacing-16)]"
        >
          {children}
        </div>
      </TextInputSizeProvider>
    </Container>
  )
}

// ---------------------------------------------------------------------------
// AiChatQuestionOptions / AiChatQuestionOption / AiChatQuestionOtherOption —
// the option cards: Figma "User Question Card" 53015-112477 (Selection Type ×
// State), listed in the option examples' Content frame (px-8, gap-8).
// ---------------------------------------------------------------------------

type AiChatQuestionSelection = "single" | "multiple"

type OptionsContextValue = {
  selection: AiChatQuestionSelection
  value: string[]
  toggle: (value: string) => void
  select: (value: string) => void
}

const OptionsContext = React.createContext<OptionsContextValue | null>(null)
// Each option's position in the list → its default letter (A, B, C…).
const OptionIndexContext = React.createContext(0)

function useOptionsContext(part: string): OptionsContextValue {
  const ctx = React.useContext(OptionsContext)
  if (!ctx) throw new Error(`<${part}> must be rendered inside <AiChatQuestionOptions>.`)
  return ctx
}

type AiChatQuestionOptionsProps = Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange"
> & {
  /**
   * "single" (default) — pick one; cards draw no glyph (Figma User Question Card
   * Selection Type=Single). "multiple" — pick any; each card carries a checkbox
   * (Selection Type=Multi-Select).
   */
  selection?: AiChatQuestionSelection
  /** Controlled selected option values (single → at most one). Pair with `onValueChange`. */
  value?: string[]
  /** Uncontrolled initial selection. Default []. */
  defaultValue?: string[]
  /** Fires with the next selection whenever an option is (de)selected. */
  onValueChange?: (value: string[]) => void
  /** Options in display order; each one's letter (A, B, C…) comes from its position. */
  children?: React.ReactNode
}

function AiChatQuestionOptions({
  className,
  selection = "single",
  value: valueProp,
  defaultValue = [],
  onValueChange,
  children,
  ...props
}: AiChatQuestionOptionsProps) {
  const [value, setValue] = useControllableState(valueProp, defaultValue, onValueChange)
  const toggle = (v: string) => {
    if (selection === "single") setValue(value.includes(v) ? [] : [v])
    else setValue(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  }
  // Select without toggling off (typing into "Other" keeps it chosen).
  const select = (v: string) => {
    if (value.includes(v)) return
    setValue(selection === "single" ? [v] : [...value, v])
  }
  return (
    <OptionsContext.Provider value={{ selection, value, toggle, select }}>
      <div
        data-slot="ai-chat-question-options"
        data-selection={selection}
        role={selection === "single" ? "radiogroup" : "group"}
        // Figma option frame (53061:38290 / 53061:40028): vertical, gap 8, px 8.
        className={cn(
          "flex w-full flex-col gap-[var(--c3-style-spacing-8)] px-[var(--c3-style-spacing-8)]",
          className,
        )}
        {...props}
      >
        {React.Children.toArray(children).map((child, index) => (
          <OptionIndexContext.Provider
            key={React.isValidElement(child) && child.key != null ? child.key : index}
            value={index}
          >
            {child}
          </OptionIndexContext.Provider>
        ))}
      </div>
    </OptionsContext.Provider>
  )
}

/** Figma Avatar Shape=Square, Type=Initials, Size=28 - sm — the option letter. Decorative. */
function OptionAvatar({ marker }: { marker?: React.ReactNode }) {
  const index = React.useContext(OptionIndexContext)
  const initials = marker ?? optionLetter(index)
  return (
    <Avatar
      aria-hidden
      type="initials"
      shape="rounded"
      size="sm"
      initials={typeof initials === "string" ? initials : undefined}
      className={OPTION_AVATAR_SELECTED}
    />
  )
}

/**
 * The option's Content row (Figma `Content`, gap 8, items-center): the letter
 * avatar + Header sm (Card) — title L3 fg-primary, optional subtitle P3
 * fg-secondary (Subtitle=True, Alignment=Top; label-only → Subtitle=False,
 * Alignment=Header).
 */
function OptionContent({
  marker,
  label,
  description,
}: {
  marker?: React.ReactNode
  label: React.ReactNode
  description?: React.ReactNode
}) {
  return (
    <div className="flex w-full min-w-0 items-center gap-[var(--c3-style-spacing-8)]">
      <OptionAvatar marker={marker} />
      <Header
        size="sm"
        alignment={description ? "top" : "header"}
        className={OPTION_HEADER}
        title={label}
        subtitle={description}
      />
    </div>
  )
}

type AiChatQuestionOptionProps = Omit<
  React.ComponentProps<"button">,
  "type" | "value" | "children"
> & {
  /** Stable value reported by `AiChatQuestionOptions onValueChange`. */
  value: string
  /** The choice (Figma Header title, L3 fg-primary). Title Case. Truncates. */
  label: React.ReactNode
  /** Optional line under it (Figma Header subtitle, P3 fg-secondary), e.g. "Recommended". */
  description?: React.ReactNode
  /**
   * The avatar letter (Figma Avatar initials). Default: the option's position
   * in `AiChatQuestionOptions` — A, B, C… Decorative (hidden from assistive tech).
   */
  marker?: string
}

function AiChatQuestionOption({
  className,
  value,
  label,
  description,
  marker,
  ...props
}: AiChatQuestionOptionProps) {
  const ctx = useOptionsContext("AiChatQuestionOption")
  const checked = ctx.value.includes(value)
  if (ctx.selection === "multiple") {
    const { onClick, disabled, ...rest } = props
    return (
      <CheckboxCard
        data-slot="ai-chat-question-option"
        className={cn(OPTION_CARD_SURFACE, OPTION_SLOT, className)}
        checked={checked}
        onCheckedChange={() => ctx.toggle(value)}
        onClick={onClick}
        disabled={disabled}
        {...(rest as Omit<typeof rest, "onChange">)}
      >
        <OptionContent marker={marker} label={label} description={description} />
      </CheckboxCard>
    )
  }
  return (
    <SelectableCard
      data-slot="ai-chat-question-option"
      className={cn(OPTION_CARD_SURFACE, OPTION_SLOT, className)}
      selected={checked}
      onSelectedChange={() => ctx.toggle(value)}
      role="radio"
      aria-checked={checked}
      aria-pressed={undefined}
      {...props}
    >
      <OptionContent marker={marker} label={label} description={description} />
    </SelectableCard>
  )
}

type AiChatQuestionOtherOptionProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Value reported when "Other" is chosen. Default "other". */
  value?: string
  /** The input's accessible name. Default "Other". */
  label?: string
  /** Controlled free-text answer. Pair with `onTextChange`. */
  text?: string
  /** Uncontrolled initial text. Default "". */
  defaultText?: string
  /** Fires on every keystroke in the "Other" input. */
  onTextChange?: (text: string) => void
  /** Input placeholder. Default: `label` ("Other", Figma 53061:38304). */
  placeholder?: string
  /** The avatar letter. Default: the card's position (A, B, C…). */
  marker?: string
}

/**
 * The "Other" choice — a User Question Card whose Content holds the letter
 * avatar + a Text Input sm, placeholder "Other" (Figma 53061:38305 single,
 * 53061:40031 multi). It can't be a `<button>` (it holds an input), so it is a
 * plain interactive `Card`: clicking the card or typing in the input chooses it.
 */
function AiChatQuestionOtherOption({
  className,
  value = "other",
  label = "Other",
  text: textProp,
  defaultText = "",
  onTextChange,
  placeholder,
  marker,
  onClick,
  ...props
}: AiChatQuestionOtherOptionProps) {
  const ctx = useOptionsContext("AiChatQuestionOtherOption")
  const [text, setText] = useControllableState(textProp, defaultText, onTextChange)
  const checked = ctx.value.includes(value)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const multiple = ctx.selection === "multiple"
  return (
    <Card
      data-slot="ai-chat-question-other-option"
      interactive
      selected={checked}
      // Same Card Slot as the button options: p8, gap12, items-center.
      className={cn(
        OPTION_CARD_SURFACE,
        "flex-row items-center gap-[var(--c3-style-spacing-12)] p-[var(--c3-style-spacing-8)]",
        className,
      )}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        ctx.select(value)
        inputRef.current?.focus()
      }}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-8)]">
        <OptionAvatar marker={marker} />
        {/* Figma Text Input Size=sm (43439:7657), placeholder "Other": 28px,
            px-8 py-4 — inherited from AiChatQuestion's TextInputSizeProvider. */}
        <TextInput
          ref={inputRef}
          className="min-w-0 flex-1"
          aria-label={label}
          placeholder={placeholder ?? label}
          value={text}
          onFocus={() => ctx.select(value)}
          onChange={(event) => {
            setText(event.target.value)
            ctx.select(value)
          }}
        />
      </div>
      {multiple ? (
        // Figma: Checkbox sm in a 16×28 centered frame (53061:40031).
        <span className="flex min-h-7 w-4 shrink-0 items-center justify-center">
          <Checkbox
            size="sm"
            checked={checked}
            aria-label={label}
            onClick={(event) => event.stopPropagation()}
            onCheckedChange={() => ctx.toggle(value)}
          />
        </span>
      ) : null}
    </Card>
  )
}

// ---------------------------------------------------------------------------
// AiChatQuestionSummary / AiChatQuestionAnswer — the answered state
// (52744:68329 / 52872:92498 / 52872:92563 single answers, 52744:68458
// multi-question). Re-read 2026-10-13: the Container is p-0 + clip content;
// each answer is a List Item p-16 with its bottom Border on, stacked gap-0
// (multi: a List Item Group) → rows split by 1px dividers; the last row's rule
// sits 1px below the card and is clipped.
// ---------------------------------------------------------------------------

type AiChatQuestionSummaryProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** One `<AiChatQuestionAnswer>` per answered question. */
  children?: React.ReactNode
}

function AiChatQuestionSummary({ className, children, ...props }: AiChatQuestionSummaryProps) {
  return (
    <Container
      data-slot="ai-chat-question-summary"
      size="md"
      // Figma Container p-0 (no header/footer) → the framed, edge-to-edge body.
      fullWidthContent
      className={cn("w-full", className)}
      {...props}
    >
      {/* Figma List Item Group (52744:68457): vertical, gap 0, clip content. */}
      <ListItemGroup type="normal" className="w-full">
        {children}
      </ListItemGroup>
    </Container>
  )
}

type AiChatQuestionAnswerProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The question that was asked (Figma label, P3 fg-secondary). Truncates. */
  question: React.ReactNode
  /** The user's answer (Figma value, P3 fg-primary). Wraps. Join multiple picks with ", ". */
  answer: React.ReactNode
}

function AiChatQuestionAnswer({ className, question, answer, ...props }: AiChatQuestionAnswerProps) {
  return (
    <ListItem
      data-slot="ai-chat-question-answer"
      className={cn(TRUNCATE_LABEL, className)}
      topAlign
      // Figma List Item 52744:68328 / 52872:93466: p-16 all sides, Border on.
      vSpacing={16}
      hSpacing={16}
      hasBorder
      labelEmphasis={false}
      valueEmphasis
      label={<span className="truncate">{question}</span>}
      value={answer}
      {...props}
    />
  )
}

// ---------------------------------------------------------------------------
// AiChatPermissionRequest / AiChatPermissionAction — the agent asks to use a
// tool (Figma "User Permission" column of the User Questions frame,
// 53061:40727; re-read 2026-10-20):
//
//   Container md (p16 gap16, 1px border, r6) → Header: title H6 fg-primary
//   ("Allow Agent to Use WebFetch?"), subtitle P3 fg-secondary ("Permission
//   Request"), no avatar → Content (gap 8): Typography/Body Font P3
//   fg-secondary ("The agent wants to perform these actions:") over a
//   Container Full-width Content (p0, framed) holding a List Item Group of
//   List Items p8, Label Emphasis on (L3 fg-primary "WebFetch"), value P3
//   fg-secondary ("https://google.com"), bottom Border on (clipped) → footer
//   Action Group Modal/Sticky sm: outline neutral "Deny" + Solid Split Button
//   accent sm "Allow Once".
//
// Answered (53061:42215 / 53073:73611 / 53073:73647): an AiChatQuestionSummary
// whose one answer is the title over "Allow Once" | "Allow Within Session" |
// "Deny". The split button's menu isn't drawn; its one item takes the session
// answer's copy, "Allow Within Session" (user-specified behavior, 2026-10-20).
// ---------------------------------------------------------------------------

type AiChatPermissionRequestProps = Omit<AiChatQuestionProps, "footer" | "subtitle"> & {
  /** Header subtitle (P3 fg-secondary). Default "Permission Request" (53061:40727). */
  subtitle?: React.ReactNode
  /**
   * The line above the action list (P3 fg-secondary, wraps). Default
   * "The agent wants to perform these actions:" (53061:40727).
   */
  description?: React.ReactNode
  /**
   * Fires with the user's decision: "once" (the Allow Once main button),
   * "session" (the split button's Allow Within Session item: don't ask again
   * for this tool this session) or "deny" (the Deny button). The host decides
   * what each one does.
   */
  onDecision?: (decision: AiChatPermissionDecision) => void
  /** One `<AiChatPermissionAction>` per action the agent wants to perform. */
  children?: React.ReactNode
}

/**
 * A permission request: the agent wants to use a tool and the user must
 * allow it once, allow it for the rest of the session, or deny it. Dock it
 * where pending questions go (`AiChat` `inputSticky`); once decided, replace
 * it with an `AiChatQuestionSummary` + `AiChatQuestionAnswer` (title →
 * `AI_CHAT_PERMISSION_DECISION_LABELS[decision]`).
 */
function AiChatPermissionRequest({
  title,
  subtitle = "Permission Request",
  description = "The agent wants to perform these actions:",
  onDecision,
  children,
  ...props
}: AiChatPermissionRequestProps) {
  return (
    <AiChatQuestion
      data-slot="ai-chat-permission-request"
      title={title}
      subtitle={subtitle}
      footer={
        <ActionGroup
          scenario="modal-sticky"
          size="sm"
          secondary={
            <Button variant="outline" appearance="neutral" onClick={() => onDecision?.("deny")}>
              {AI_CHAT_PERMISSION_DECISION_LABELS.deny}
            </Button>
          }
          primary={
            <SplitButton
              variant="solid"
              appearance="accent"
              size="sm"
              triggerAriaLabel="More allow options"
              onClick={() => onDecision?.("once")}
              menu={
                <DropdownMenuItem
                  label={AI_CHAT_PERMISSION_DECISION_LABELS.session}
                  onSelect={() => onDecision?.("session")}
                />
              }
            >
              {AI_CHAT_PERMISSION_DECISION_LABELS.once}
            </SplitButton>
          }
        />
      }
      {...props}
    >
      {/* Figma Content: vertical, gap 8. */}
      <div
        data-slot="ai-chat-permission-request-body"
        className="flex w-full min-w-0 flex-col gap-[var(--c3-style-spacing-8)]"
      >
        <p className="text-c3-regular-body-p3 text-pretty text-[var(--c3-style-basic-fg-secondary)]">
          {description}
        </p>
        {/* Figma Container Full-width Content (53061:41261): p0, framed, clip. */}
        <Container
          data-slot="ai-chat-permission-request-actions"
          size="md"
          fullWidthContent
          className="w-full"
        >
          <ListItemGroup type="normal" className="w-full">
            {children}
          </ListItemGroup>
        </Container>
      </div>
    </AiChatQuestion>
  )
}

type AiChatPermissionActionProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The tool / action name (Figma label, L3 fg-primary), e.g. "WebFetch". Truncates. */
  label: React.ReactNode
  /** What it acts on (Figma value, P3 fg-secondary), e.g. "https://google.com". Wraps. */
  detail?: React.ReactNode
}

/** One action in a permission request (Figma List Item 53061:41255: p8, Label Emphasis on, Border on). */
function AiChatPermissionAction({ className, label, detail, ...props }: AiChatPermissionActionProps) {
  return (
    <ListItem
      data-slot="ai-chat-permission-action"
      className={cn(TRUNCATE_LABEL, className)}
      vSpacing={8}
      hSpacing={8}
      hasBorder
      labelEmphasis
      valueEmphasis={false}
      label={<span className="truncate">{label}</span>}
      value={detail}
      {...props}
    />
  )
}

export {
  AiChatQuestion,
  AiChatQuestionOptions,
  AiChatQuestionOption,
  AiChatQuestionOtherOption,
  AiChatQuestionSummary,
  AiChatQuestionAnswer,
  AiChatPermissionRequest,
  AiChatPermissionAction,
}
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
}
