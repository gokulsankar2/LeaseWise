/**
 * AiChatFileChanges — the change summary that closes an assistant response:
 * one accordion section per KIND of change ("Edited 2 files", "Ran 5 Sub
 * Agents"); expanding a section lists the individual changes inline.
 *
 * Its own Ion component (registry `ai-chat-file-changes`, doc
 * ./ai-chat-file-changes.md), part of the AI Chat family. Import from
 * "@/components/ui/ai-chat" (the family barrel) or from this file directly.
 *
 * Contains: AiChatFileChanges, AiChatFileChangesItem (generic section),
 *   AiChatFileChangesFiles + AiChatFileChange (the file preset + its rows),
 *   AiChatFileChangesSubAgents + AiChatFileChangesSubAgent (the sub agent
 *   preset + its rows), AiChatSubAgentsButton (the "Sub Agents" button in the
 *   AI Chat Base Input Sticky Section; shows the sub agent list above itself).
 * Figma (re-read 2026-10-20, second accordion pass):
 *   AI Chat / File Changes 52141-26795: `Type=Collapsed` 53061:88998 (326x72)
 *   and `Type=Expanded` 45389:5168 (326x320). The row → popover design is
 *   gone; the file popover 52844-52613 is no longer used by the card.
 *   Sub agent list 52844-52690 (restyled) is shown inline by the button.
 * Placed as the LAST child of the AI Response "AI Result Slot" — pass it to
 * `<AiChatResponse fileChanges={…}>`, which renders it there.
 *
 * Composition (every piece a shipped component, read from the nodes):
 *   Container 52842:55890 / 53061:88999  Size=xs, Full-width Content=Yes,
 *     Overflow=off, Show Background & Border=Yes, no header/footer; padding 0
 *                                  → <Container size="xs" fullWidthContent>
 *   Accordion Group 15217:41213 Variants=Default
 *   Accordion Items 324:856 Type=Default - Filled, Size=sm; Show Divider on
 *     every section but the last (full card width); pad closed 4/12/4/12,
 *     open 4/12/12/12 gap 4
 *                                  → <Accordion variant="filled" size="sm" type="multiple">
 *   _Accordion Header 45528:13237 Size=default, Chevron Location=Right: pad 0,
 *     gap 4; chevron-down 16px fg-neutral, rotated 180 when open
 *                                  → <AccordionTrigger> + p-0 / gap-4 override
 *     Header 44751:4645 Size=sm (Card), Alignment=Header: Left Icon Lucide
 *       diff / bot (16px, fg-primary), title L3, Right Actions = the files
 *       section's total diff stat "+78  -4"
 *                                  → <Header size="sm" leadingIcon title actions>
 *   AccordianContent → List Item Group Type=Compact
 *     List Item H Spacing=0, V Spacing=8, no border, Right Text; List Header
 *     Link=yes, Show Label=no, Value Emphasis=no; Link style=primary (fg-primary)
 *     sm Subtle + 12px Left icon: files rows Lucide `files` (Markdown.md) /
 *     `images` (Asset132.png); sub agent rows Lucide `bot` → row 28px (8 + 12 + 8)
 *     Sub agent Right Text: only on a failed sub agent, "Error" fg-danger;
 *       completed rows draw none. The sub agent list sits in a hugging,
 *       vertically-scrolling frame (no max height drawn) → nothing extra.
 *
 * Sub agent list 52844-52690 (AiChatSubAgentsButton), re-read 2026-10-20
 * (third pass — a Container with a header):
 *   Container Size=sm, Full-width Content=Yes, Overflow=off, Show Background
 *   & Border=Yes, footer hidden; bg-primary, 1px border-border, radius 6, no
 *   shadow. Header row 44px (pad 8/12): "Sub Agents" L3 + soft count Badge +
 *   ghost `x` close button. Content pad 0 → <Container size="sm" fullWidthContent>.
 *   List Item Group Type=Compact; List Item H=12 V=8, no Border, Left Icon
 *   16px: Lucide circle-check (fg-secondary #737373) = completed, circle-x
 *   (fg-danger) = failed, Spinner/Icon (loader, fg-primary) = running; List
 *   Header Label Emphasis=yes (L3 12/12 fg-primary), label only; actions,
 *   badges and Right Text hidden → row 32px (8 + 16 + 8). Hover rect present.
 *   Placement + width (design 2026-10-20): INLINE in the Input Sticky Section,
 *   directly above the button (the slot's itemSpacing, spacing/8), spanning
 *   the slot's full width (the drawn 300 is the component's own frame).
 */
import * as React from "react"
import { Bot, CircleCheck, CircleX, Diff, Files, Images, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { useComboRowHover } from "@/lib/use-combo-row"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./accordion"
import { Badge } from "./badge"
import { Button } from "./button"
import { Container } from "./container"
import { Header } from "./header"
import { ListItem } from "./list-item"
import { ListItemGroup } from "./list-item-group"
import { Spinner } from "./spinner"

// ---------------------------------------------------------------------------
// AiChatFileChanges — Figma "AI Chat / File Changes" 52141-26795
// (Type=Collapsed 53061:88998 / Type=Expanded 45389:5168). The card: an xs
// Container holding an Accordion with one section per change kind.
// ---------------------------------------------------------------------------

type AiChatFileChangesProps = Omit<React.ComponentProps<"div">, "defaultValue"> & {
  /** The change-kind sections — `AiChatFileChangesFiles`, `AiChatFileChangesSubAgents`, or a generic `AiChatFileChangesItem`. */
  children?: React.ReactNode
  /** Controlled open sections (their `value`s; the presets use "files" / "sub-agents"). Pair with `onValueChange`. */
  value?: string[]
  /** Uncontrolled initially open sections. Default `[]` (Figma Type=Collapsed). */
  defaultValue?: string[]
  /** Called with the next open sections. */
  onValueChange?: (value: string[]) => void
}

function AiChatFileChanges({
  className,
  children,
  value: valueProp,
  defaultValue = [],
  onValueChange,
  ...props
}: AiChatFileChangesProps) {
  const [value, setValue] = useControllableState(valueProp, defaultValue, onValueChange)
  // A turn with no file edits and no sub agents has no summary (user rule
  // 2026-10-20): never paint an empty card, an "Edited 0 files" or a "Ran 0
  // Sub Agents" row. Empty presets render nothing (see `hasRows`).
  if (!React.Children.toArray(children).some(hasRows)) return null
  return (
    <Container
      data-slot="ai-chat-file-changes"
      // Figma Container 52842:55890: Size=xs, Full-width Content=Yes,
      // Overflow=off; padding 0 — the sections carry the 12px inset.
      size="xs"
      fullWidthContent
      className={cn("w-full", className)}
      {...props}
    >
      {/* Accordion Group 15217:41213; Items Type=Default - Filled, Size=sm.
          Both sections are drawn open at once (Type=Expanded) → type="multiple". */}
      <Accordion type="multiple" variant="filled" size="sm" value={value} onValueChange={setValue}>
        {children}
      </Accordion>
    </Container>
  )
}

// ---------------------------------------------------------------------------
// AiChatFileChangesItem — one section (Figma Accordion Items 324:856, Type=
// Default - Filled, Size=sm): a Header-style trigger (icon, label, right text)
// over an inline compact list. Generic: any icon, label and rows. Prefer the presets.
// ---------------------------------------------------------------------------

type AiChatFileChangesItemProps = Omit<React.ComponentProps<typeof AccordionItem>, "children" | "value"> & {
  /** Accordion item value (open state key). Default: a generated id. */
  value?: string
  /** Leading 16px lucide glyph (Figma Header Left Icon; e.g. `<Diff />`, `<Bot />`). */
  icon: React.ReactNode
  /** Section label (Figma Header title, L3 fg-primary, e.g. "Edited 2 files"). */
  label: React.ReactNode
  /** Figma Header Right Actions — trailing text before the chevron (the files section's total diff stat). */
  rightText?: React.ReactNode
  /** The section's rows (`AiChatFileChange`, `AiChatFileChangesSubAgent`, or your own `ListItem`s). */
  children?: React.ReactNode
}

function AiChatFileChangesItem({
  className,
  value,
  icon,
  label,
  rightText,
  children,
  ...props
}: AiChatFileChangesItemProps) {
  const id = React.useId()
  return (
    <AccordionItem
      data-slot="ai-chat-file-changes-item"
      value={value ?? id}
      // Figma Show Divider: on every section but the last (Show Divider=false
      // on the sub agents section). The divider is an absolute line spanning
      // the full card width that takes no layout, so a 36px section stays 36:
      // the SCSS border-bottom (unlayered → `!`) becomes an inset shadow.
      className={cn(
        "border-b-0! shadow-[inset_0_-1px_0_var(--c3-style-basic-border-border)] last:shadow-none",
        className,
      )}
      {...props}
    >
      {/* _Accordion Header 45528:13237 Size=default, Chevron Location=Right:
          padding 0, gap 4 between the Header and the 16px chevron (the code
          trigger's sm padding 6/0 and gap 12 don't apply; padding is SCSS → `!`). */}
      <AccordionTrigger
        iconPosition="end"
        className="gap-[var(--c3-style-spacing-4)] pt-[var(--c3-style-spacing-0)]! pb-[var(--c3-style-spacing-0)]!"
      >
        {/* Header 44751:4645 Size=sm (Card), Alignment=Header: Left Icon,
            title, Right Actions (the diff stat; files section only). The
            main component's title is C3 Regular/Label/L3 (12/12/500, re-read
            2026-10-20); code Header sm renders P3 Bold (12/16/600) — Header
            drift, flagged in the parity shard — so the title is pinned to L3. */}
        <Header
          size="sm"
          leadingIcon={icon}
          title={label}
          actions={rightText}
          className="[&_.header\_\_title]:text-c3-regular-label-l3"
        />
      </AccordionTrigger>
      <AccordionContent>
        {/* AccordianContent → List Item Group Type=Compact. */}
        <ListItemGroup type="compact">{children}</ListItemGroup>
      </AccordionContent>
    </AccordionItem>
  )
}

/** Sub agent rows render differently inside the AiChatSubAgentsButton list
 *  (52844-52690) than inside the card; the list also lets a row close it.
 *  Internal — not exported. */
const SubAgentListContext = React.createContext<{ close: () => void } | null>(null)

/** The sub agent list (Figma Container 52844-52690, re-read 2026-10-20, third
 *  pass): Container Size=sm (header slot 45449:5309, pad 8/12/8/12), Full-width
 *  Content=Yes, Overflow=off, Show Background & Border=Yes, footer hidden;
 *  Content slot at y=44, pad 0 → <Container size="sm" fullWidthContent> with
 *  the body's framed-sm 8/12 bottom padding zeroed.
 *  Header 53085:77309: title "Sub Agents" C3 Regular/Label/L3 12/12/500
 *  fg-primary (code Header sm is P3 Bold → pinned to L3, as on the File Changes
 *  card); Badges slot = Soft Badge (neutral, sm, square, 20x16) holding the
 *  count; right actions = Ghost Icon Button (neutral, 28px) Lucide `x`
 *  (fg-neutral #525252) that closes the list. Spans the full width of the
 *  Input Sticky Section slot (design 2026-10-20). */
function SubAgentsList({
  id,
  count,
  onClose,
  children,
}: {
  id: string
  count: number
  onClose: () => void
  children?: React.ReactNode
}) {
  return (
    <Container
      id={id}
      data-slot="ai-chat-sub-agents-list"
      role="group"
      aria-label="Sub agents"
      size="sm"
      fullWidthContent
      title="Sub Agents"
      badges={
        <Badge variant="soft" appearance="neutral" size="sm" shape="square">
          {count}
        </Badge>
      }
      actions={
        <Button variant="ghost" appearance="neutral" size="icon-sm" aria-label="Close sub agents" onClick={onClose}>
          <X />
        </Button>
      }
      className="w-full shrink-0 [&_.header\_\_title]:text-c3-regular-label-l3 [&>.c3-container\_\_body]:pb-[var(--c3-style-spacing-0)]!"
    >
      <ListItemGroup type="compact">{children}</ListItemGroup>
    </Container>
  )
}

/** Count the direct (fragment-flattened) children of a given component type. */
function countOf(children: React.ReactNode, type: React.ElementType): number {
  return React.Children.toArray(children).reduce<number>((n, c) => {
    if (!React.isValidElement(c)) return n
    if (c.type === React.Fragment)
      return n + countOf((c.props as { children?: React.ReactNode }).children, type)
    return c.type === type ? n + 1 : n
  }, 0)
}

/** Does this card child render a section? The Files / Sub Agents presets
 *  render nothing without rows; a generic item needs at least one child;
 *  anything else (a custom section) is assumed to render. */
function hasRows(child: React.ReactNode): boolean {
  if (!React.isValidElement(child)) return false
  const rows = (child.props as { children?: React.ReactNode }).children
  if (child.type === React.Fragment) return React.Children.toArray(rows).some(hasRows)
  if (child.type === AiChatFileChangesFiles) return countOf(rows, AiChatFileChange) > 0
  if (child.type === AiChatFileChangesSubAgents) return countOf(rows, AiChatFileChangesSubAgent) > 0
  if (child.type === AiChatFileChangesItem) return React.Children.toArray(rows).length > 0
  return true
}
// ---------------------------------------------------------------------------
// Diff stat — Figma Right Text "+31  -2" (re-read 2026-10-13, popover
// 52844:52613 + Main Menu 52842:65040): ONE P3 text run, segments "+N"
// (basic/fg/success) · TWO spaces (basic/fg/secondary) · "-N" (basic/fg/danger).
// whitespace-pre keeps both spaces (collapsed whitespace would render one).
// Internal — not exported.
// ---------------------------------------------------------------------------

function diffStat(additions: number | undefined, deletions: number | undefined, boxClassName: string) {
  const showAdd = additions != null && additions > 0
  const showDel = deletions != null && deletions > 0
  if (!showAdd && !showDel) return undefined
  return (
    <span data-slot="ai-chat-file-change-stat" className={cn("text-c3-regular-body-p3 flex items-center justify-end", boxClassName)}>
      <span className="whitespace-pre text-[var(--c3-style-basic-fg-secondary)]">
        {showAdd ? <span className="text-[var(--c3-style-basic-fg-success)]">+{additions}</span> : null}
        {showAdd && showDel ? "  " : null}
        {showDel ? <span className="text-[var(--c3-style-basic-fg-danger)]">-{deletions}</span> : null}
      </span>
    </span>
  )
}

/** Sum a numeric prop over the direct (fragment-flattened) children of a type. */
function sumOf(children: React.ReactNode, type: React.ElementType, key: "additions" | "deletions"): number {
  return React.Children.toArray(children).reduce<number>((n, c) => {
    if (!React.isValidElement(c)) return n
    const props = c.props as { children?: React.ReactNode; additions?: number; deletions?: number }
    if (c.type === React.Fragment) return n + sumOf(props.children, type, key)
    return c.type === type ? n + (props[key] ?? 0) : n
  }, 0)
}

// ---------------------------------------------------------------------------
// AiChatFileChange — one changed file in the files section (List Item
// I…53073:70714, re-read 2026-10-20): List Item H Spacing=0, V Spacing=8, no
// border; the file name as a PRIMARY sm Link (fg-primary, Subtle underline)
// with a 12px leading glyph — Lucide `files` on "Markdown.md", `images` on
// "Asset132.png" (default picked from the extension; `icon` overrides) — and the Right Text diff stat
// "+additions  -deletions". The 16px P3 stat sits in the row's 12px content
// box (Figma Right Text h=12, self-centered) → an h-3 box keeps the row 28px.
// ---------------------------------------------------------------------------

type AiChatFileChangeProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The file name (Figma Link label, e.g. "Markdown.md"). */
  name: React.ReactNode
  /** Where the file name links to (open the file / its diff). */
  href?: string
  /** 12px glyph before the name (Figma Link `Icon (Left)`). Default: Lucide `<Images />` when `name` is a string ending in an image extension (Figma: "Asset132.png"), else `<Files />` (Figma: "Markdown.md"). */
  icon?: React.ReactNode
  /** Lines added — rendered "+N" in fg-success. Omit or 0 to hide. */
  additions?: number
  /** Lines removed — rendered "-N" in fg-danger. Omit or 0 to hide. */
  deletions?: number
}

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico|tiff?)$/i

/** Figma 45389:5168: `images` on "Asset132.png", `files` on "Markdown.md". */
function defaultFileIcon(name: React.ReactNode) {
  return typeof name === "string" && IMAGE_FILE.test(name) ? (
    <Images aria-hidden="true" />
  ) : (
    <Files aria-hidden="true" />
  )
}

function AiChatFileChange({ className, name, href, icon, additions, deletions, ...props }: AiChatFileChangeProps) {
  return (
    <ListItem
      data-slot="ai-chat-file-change"
      className={className}
      label={null}
      value={name}
      // List Header Link=yes, Show Label=no, Value Emphasis=no; Link style=primary.
      link
      linkVariant="primary"
      href={href}
      linkLeadingIcon={icon ?? defaultFileIcon(name)}
      orientation="stacked"
      valueEmphasis={false}
      vSpacing={8}
      hSpacing={0}
      hasBorder={false}
      rightText={diffStat(additions, deletions, "h-3")}
      {...props}
    />
  )
}

// ---------------------------------------------------------------------------
// AiChatFileChangesFiles — the "Edited N files" preset (Lucide diff; Header
// Right Actions = the total diff stat, 45528:13239 → 53061:92616 "+78  -4").
// ---------------------------------------------------------------------------

type AiChatFileChangesFilesProps = Omit<AiChatFileChangesItemProps, "icon" | "label"> & {
  /** Section label. Default "Edited {n} file(s)", counted from the AiChatFileChange children. */
  label?: React.ReactNode
  /** Total lines added on the header ("+N", fg-success). Default: the sum of the children's `additions`. */
  additions?: number
  /** Total lines removed on the header ("-N", fg-danger). Default: the sum of the children's `deletions`. */
  deletions?: number
}

function AiChatFileChangesFiles({
  label,
  value = "files",
  additions,
  deletions,
  children,
  ...props
}: AiChatFileChangesFilesProps) {
  const n = countOf(children, AiChatFileChange)
  // No edited files → no section (never "Edited 0 files").
  if (n === 0) return null
  const totalAdd = additions ?? sumOf(children, AiChatFileChange, "additions")
  const totalDel = deletions ?? sumOf(children, AiChatFileChange, "deletions")
  return (
    <AiChatFileChangesItem
      value={value}
      icon={<Diff aria-hidden="true" />}
      label={label ?? `Edited ${n} ${n === 1 ? "file" : "files"}`}
      rightText={diffStat(totalAdd, totalDel, "")}
      {...props}
    >
      {children}
    </AiChatFileChangesItem>
  )
}

// ---------------------------------------------------------------------------
// AiChatFileChangesSubAgent — one sub agent. Two drawn renderings:
//   In the card (List Item I…53073:70734 / I…53073:70739): like a file row —
//     the name as a PRIMARY sm Link with a 12px `bot` glyph; Right Text "Error"
//     (P3 fg-danger) on a failed sub agent only.
//   In the AiChatSubAgentsButton list (52844-52690 List Item, re-read
//     2026-10-20, third pass): H=12 V=8, no border; Left Icon 16px circle-check
//     (fg-secondary) / circle-x (fg-danger) / Spinner/Icon loader (running);
//     L3 fg-primary name; no actions (the arrow is gone) — the whole row is the
//     target that opens the log (List Item Hover rect on hover / focus).
// ---------------------------------------------------------------------------

type AiChatFileChangesSubAgentProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The sub agent's name (Figma "Sub Agent Name"). */
  name: React.ReactNode
  /** The sub agent failed: the card shows "Error" (fg-danger) as Right Text; the button's list shows circle-x instead of circle-check. */
  failed?: boolean
  /** The sub agent is still working: the button's list shows the 16px loader Spinner (Figma Spinner/Icon, 52844-52690 row 3). No effect in the card (not drawn). `failed` wins when both are set. */
  running?: boolean
  /** Open the sub agent's log (the name link in the card, the whole row in the button's list). */
  onOpen?: () => void
  /** Or link to the log's URL. */
  href?: string
}

function AiChatFileChangesSubAgent({ running, ...props }: AiChatFileChangesSubAgentProps) {
  const list = React.useContext(SubAgentListContext)
  // `running` is drawn only in the button's list (52844-52690 row 3).
  return list ? <SubAgentListRow {...props} running={running} close={list.close} /> : <SubAgentCardRow {...props} />
}

function SubAgentCardRow({
  className,
  name,
  failed,
  onOpen,
  href,
  onClick,
  ...props
}: Omit<AiChatFileChangesSubAgentProps, "running">) {
  return (
    <ListItem
      data-slot="ai-chat-file-changes-sub-agent"
      className={className}
      label={null}
      value={name}
      // List Header Link=yes, Show Label=no, Value Emphasis=no; Link style=primary, Left icon bot.
      link
      linkVariant="primary"
      // A link needs an href to be focusable; with only `onOpen`, the click is
      // intercepted below (the log is an in-app view).
      href={href ?? "#"}
      linkLeadingIcon={<Bot aria-hidden="true" />}
      orientation="stacked"
      valueEmphasis={false}
      vSpacing={8}
      hSpacing={0}
      hasBorder={false}
      rightText={
        failed ? (
          <span className="flex h-3 items-center text-[var(--c3-style-basic-fg-danger)]">Error</span>
        ) : undefined
      }
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        if (!(e.target as HTMLElement).closest("a")) return
        if (href == null) e.preventDefault()
        onOpen?.()
      }}
      {...props}
    />
  )
}

function SubAgentListRow({
  className,
  name,
  failed,
  running,
  onOpen,
  href,
  onClick,
  onKeyDown,
  close,
  ...props
}: AiChatFileChangesSubAgentProps & { close: () => void }) {
  const status = failed ? "Failed" : running ? "Running" : "Completed"
  const { hover, handlers } = useComboRowHover(props)
  const isLink = href != null
  // Opening the log navigates away — close the list with it.
  const activate = () => {
    close()
    onOpen?.()
    if (isLink) window.location.assign(href)
  }
  return (
    <ListItem
      data-slot="ai-chat-file-changes-sub-agent"
      data-status={status.toLowerCase()}
      // The row is the only target (Figma: actions hidden) → an APG button
      // (or link with `href`) on the row itself.
      role={isLink ? "link" : "button"}
      tabIndex={0}
      aria-label={typeof name === "string" ? `${name}, ${status}` : undefined}
      className={cn(
        "cursor-pointer outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
        className,
      )}
      hover={hover}
      leftIcon={
        failed ? (
          <CircleX aria-hidden="true" className="text-[var(--c3-style-basic-fg-danger)]" />
        ) : running ? (
          <Spinner variant="loader" size="md" aria-hidden="true" />
        ) : (
          // fg-secondary = the ListItem left-icon default (Figma fill #737373).
          <CircleCheck aria-hidden="true" />
        )
      }
      label={name}
      labelEmphasis
      vSpacing={8}
      hSpacing={12}
      // Figma 52844-52690 third pass: the row Border is hidden.
      hasBorder={false}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) activate()
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.defaultPrevented) return
        if (e.key === "Enter" || (!isLink && e.key === " ")) {
          e.preventDefault()
          activate()
        }
      }}
      {...props}
      {...handlers}
    />
  )
}

// ---------------------------------------------------------------------------
// AiChatFileChangesSubAgents — the "Ran N Sub Agents" preset (Lucide bot; no
// Right Actions, 53061:76963). Children are AiChatFileChangesSubAgent rows.
// ---------------------------------------------------------------------------

type AiChatFileChangesSubAgentsProps = Omit<AiChatFileChangesItemProps, "icon" | "label"> & {
  /** Section label. Default "Ran {n} Sub Agent(s)", counted from the AiChatFileChangesSubAgent children. */
  label?: React.ReactNode
}

function AiChatFileChangesSubAgents({ label, value = "sub-agents", children, ...props }: AiChatFileChangesSubAgentsProps) {
  const n = countOf(children, AiChatFileChangesSubAgent)
  // No sub agents ran → no section (never "Ran 0 Sub Agents").
  if (n === 0) return null
  return (
    <AiChatFileChangesItem
      value={value}
      icon={<Bot aria-hidden="true" />}
      label={label ?? `Ran ${n} Sub ${n === 1 ? "Agent" : "Agents"}`}
      {...props}
    >
      {children}
    </AiChatFileChangesItem>
  )
}

// ---------------------------------------------------------------------------
// AiChatSubAgentsButton — the "N Sub Agents Running" button, the LAST item of
// the AI Chat Base `Input Sticky Section` (45816:7790; Outline Button
// 52929:65465 at x=0 — left-aligned, below any queued messages). Shown while
// sub agents run. Clicking it toggles the sub agent list (52844:52690,
// Size=md) above it; its rows are AiChatFileChangesSubAgent (list rendering).
//   Outline Button, neutral, sm (52929:65465, re-read 2026-10-14 after the
//     restyle): 126x28, p-8, gap 4, radius 4, border basic/border/input
//     #d4d4d4 (code neutral outline = border-action, same #d4d4d4), label
//     "Sub Agents" C3 Bold L3 12/12 basic/fg/neutral
//     → <Button variant="outline" appearance="neutral" size="sm">
//   Left icon (I52929:65465;14619:485439) 16px Lucide loader, fg-primary
//     (#0a0a0a) → leadingIcon={<Spinner variant="loader" size="md" />} (Button
//     sm's own icon slot is 12px; the node draws 16)
//   Badge slot (I52929:65465;3750:55297) swapped to an Outline Badge
//     Style=Neutral, sm, Square (18x16, px-6 py-2, radius 4, fill
//     opacity/secondary/10, border basic/border/border, C3 Regular L3 12/12
//     fg-primary) holding the running count
//     → badge={n} (soft by default). FLAGGED: Figma draws an Outline Badge
//     here, but the Button badge is soft on every style (design, 2026-10-14);
//     the node needs updating to a Soft Badge. See ai-chat-file-changes.json.
// The list (52844:52690) is NOT a floating popover (user directive
// 2026-10-20): toggling the button shows it INLINE, in the same Input Sticky
// Section slot, directly ABOVE the button — 8px apart (the slot's itemSpacing,
// spacing/8, 45816:7790), spanning the slot's full width. The slot grows to fit, so the
// thread's visible window shrinks instead of the list covering it. Escape (or
// opening a row) closes it and returns focus to the button.
// ---------------------------------------------------------------------------

type AiChatSubAgentsButtonProps = Omit<React.ComponentProps<"button">, "children"> & {
  /** Button label. Default "Sub Agents" (Figma 52929:65465); the count shows in the trailing badge. */
  label?: React.ReactNode
  /** Controlled open state of the sub agent list above the button (pair with `onOpenChange`). */
  open?: boolean
  /** Uncontrolled initial list state. Default false. */
  defaultOpen?: boolean
  /** Called with the next list open state. */
  onOpenChange?: (open: boolean) => void
  /** The list's rows — AiChatFileChangesSubAgent, one per running sub agent. */
  children?: React.ReactNode
}

function AiChatSubAgentsButton({
  className,
  label,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onClick,
  children,
  ...props
}: AiChatSubAgentsButtonProps) {
  const [open, setOpen] = useControllableState(openProp, defaultOpen, onOpenChange)
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const listId = React.useId()
  const n = countOf(children, AiChatFileChangesSubAgent)
  const close = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }
  return (
    <SubAgentListContext.Provider value={{ close }}>
      {/* Two stacked items of the Input Sticky Section: the list, then the
          button (gap = the section's itemSpacing, spacing/8). */}
      <div
        data-slot="ai-chat-sub-agents"
        data-state={open ? "open" : "closed"}
        className="flex w-full flex-col items-start gap-[var(--c3-style-spacing-8)]"
        onKeyDown={(e) => {
          if (open && e.key === "Escape") {
            e.stopPropagation()
            close()
          }
        }}
      >
        {open ? (
          <SubAgentsList id={listId} count={n} onClose={close}>
            {children}
          </SubAgentsList>
        ) : null}
        <Button
          ref={buttonRef}
          data-slot="ai-chat-sub-agents-button"
          variant="outline"
          appearance="neutral"
          size="sm"
          leadingIcon={<Spinner variant="loader" size="md" aria-hidden="true" />}
          badge={n}
          aria-label={`${n} Sub ${n === 1 ? "Agent" : "Agents"} Running`}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          className={className}
          onClick={(e) => {
            onClick?.(e)
            if (!e.defaultPrevented) setOpen(!open)
          }}
          {...props}
        >
          {label ?? "Sub Agents"}
        </Button>
      </div>
    </SubAgentListContext.Provider>
  )
}

export {
  AiChatFileChanges,
  AiChatFileChangesItem,
  AiChatFileChangesFiles,
  AiChatFileChange,
  AiChatFileChangesSubAgents,
  AiChatFileChangesSubAgent,
  AiChatSubAgentsButton,
}
export type {
  AiChatFileChangesProps,
  AiChatFileChangesItemProps,
  AiChatFileChangesFilesProps,
  AiChatFileChangeProps,
  AiChatFileChangesSubAgentsProps,
  AiChatFileChangesSubAgentProps,
  AiChatSubAgentsButtonProps,
}
