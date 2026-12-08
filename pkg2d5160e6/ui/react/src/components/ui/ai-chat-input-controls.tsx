/**
 * AiChat — composer action-bar controls.
 *
 * Part of AiChatInput (registry `ai-chat-input` → code.parts; doc
 * ./ai-chat-input.md) — an implementation split, not a component of its own.
 * Import from "@/components/ui/ai-chat".
 *
 * Contains: AiChatContextGauge (public) + the composer's internal pickers —
 * AiChatAddMenu (+ menu, file picker, Connect an App submenu), AiChatModeMenu,
 * AiChatModelControls (model/effort popover + model picker), AiChatContextButton.
 * Each owns only its own transient UI state (open / search query); AiChatInput
 * keeps the values it also reads at send time (mode, apps, tools).
 * Figma: context gauge 52381-85396 · + menu 52420:72002 · apps 52421:72271 ·
 * mode 52411:65930 · model/effort 52411:65977 / 52416:67061 · gauge tooltip
 * 52434:81110.
 */
import * as React from "react"
import {
  Box,
  ChevronRight,
  Infinity as InfinityIcon,
  ListChecks,
  Paperclip,
  Plus,
  Toolbox,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { COMBO_ROW_CLASS, useComboRowHover } from "@/lib/use-combo-row"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuHeader,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ListItem } from "@/components/ui/list-item"
import { Popover, PopoverAnchor, PopoverContent, PopoverSurface, PopoverSurfaceBody } from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import {
  Tooltip,
  TooltipContent,
  TooltipSubtitle,
  TooltipText,
  TooltipTitle,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { GhostIconButton } from "./ai-chat-shared"
import { formatAiChatTokenCount } from "./ai-chat-utils"
import type { AiChatApp, AiChatEffortLevel, AiChatMode, AiChatModelGroup } from "./ai-chat-input-data"

// ---------------------------------------------------------------------------
// AiChatContextGauge — Figma "Context Gauge" 52381:85396 (page AI Patterns).
// A 16px box holding two 12px ellipses at (2,2), stroke 1.5 INSIDE, butt caps:
//   • track — full circle, stroke basic/border/border  (--c3-style-basic-border-border)
//   • value — arc starting at 12 o'clock (Figma startingAngle 3π/2), sweeping
//     clockwise, stroke basic/border/neutral (--c3-style-basic-border-neutral).
// Inside stroke on a 12px ellipse → stroke centerline radius 6 − 0.75 = 5.25.
// The Figma symbol is drawn at ~65% (endingAngle 8.796 rad); here the sweep is
// driven by `value` (0–1).
// ---------------------------------------------------------------------------

const GAUGE_R = 5.25
const GAUGE_C = 2 * Math.PI * GAUGE_R

function AiChatContextGauge({
  value,
  className,
  ...props
}: Omit<React.ComponentProps<"svg">, "values"> & { value: number }) {
  const v = Math.min(1, Math.max(0, value))
  return (
    <svg
      data-slot="ai-chat-context-gauge"
      viewBox="0 0 16 16"
      width={16}
      height={16}
      fill="none"
      aria-hidden="true"
      className={cn("size-4 shrink-0", className)}
      {...props}
    >
      <circle cx={8} cy={8} r={GAUGE_R} strokeWidth={1.5} className="stroke-[var(--c3-style-basic-border-border)]" />
      {v > 0 ? (
        <circle
          cx={8}
          cy={8}
          r={GAUGE_R}
          strokeWidth={1.5}
          strokeLinecap="butt"
          strokeDasharray={`${v * GAUGE_C} ${GAUGE_C}`}
          transform="rotate(-90 8 8)"
          className="stroke-[var(--c3-style-basic-border-neutral)]"
        />
      ) : null}
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Composer modes. Agent = Lucide infinity, Plan = Lucide list-checks — both
// drawn in the mode menu interaction (Figma 52411:65936, items 52411:65934 /
// 52411:65935).
// ---------------------------------------------------------------------------

const AI_CHAT_MODES: Record<AiChatMode, { label: string; icon: React.ReactNode }> = {
  agent: { label: "Agent", icon: <InfinityIcon className="size-4" /> },
  plan: { label: "Plan", icon: <ListChecks className="size-4" /> },
}

// ---------------------------------------------------------------------------
// AiChatAddMenu — the + button and its menu (Figma 52420:72002) + the hidden
// native file input behind "Add Files or Photos".
// ---------------------------------------------------------------------------

type AiChatAddMenuProps = {
  fileAccept?: string
  /** Fired by "Add Files or Photos" right before the native picker opens. */
  onAddFiles?: () => void
  /** Files the user picked (not fired on cancel). */
  addPickedFiles: (picked: File[]) => void
  apps: AiChatApp[]
  /** Connected app values (checked rows in the Applications submenu). */
  appValues: string[]
  toggleApp: (value: string) => void
  /** "Add Tools & Skills": seed "/" in the editor (runs after the menu closes). */
  seedSlash: () => void
}

function AiChatAddMenu({
  fileAccept,
  onAddFiles,
  addPickedFiles,
  apps,
  appValues,
  toggleApp,
  seedSlash,
}: AiChatAddMenuProps) {
  // --- + menu → Connect an App submenu ----------------------------------------
  const [addOpen, setAddOpen] = React.useState(false)
  const [appsOpen, setAppsOpen] = React.useState(false)
  const [appQuery, setAppQuery] = React.useState("")
  const addMenuRef = React.useRef<HTMLDivElement>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const aq = appQuery.trim().toLowerCase()
  const filteredApps = aq ? apps.filter((a) => a.label.toLowerCase().includes(aq)) : apps
  // "Add Tools & Skills" hands focus to the editor; suppress the menu's
  // focus-return to the + button so it doesn't steal it back, then seed "/".
  const focusInputOnCloseRef = React.useRef(false)

  return (
    <>
    {/* Native file picker behind "Add Files or Photos" (no Figma visual —
        the OS dialog is the UI). Reset after each pick so re-choosing the
        same file still fires change. */}
    <input
      ref={fileInputRef}
      type="file"
      multiple
      accept={fileAccept}
      hidden
      tabIndex={-1}
      aria-hidden
      data-slot="ai-chat-input-file-input"
      onChange={(e) => {
        const picked = Array.from(e.target.files ?? [])
        e.target.value = ""
        if (picked.length > 0) addPickedFiles(picked)
      }}
    />
    {/* Figma 52420:72002 — + Ghost Icon Button sm (Lucide plus; state=active
        while open) opening a Dropdown Menu (52420:71963: 200px, no header/
        footer) ABOVE it, start-aligned, 4px gap. Items read verbatim:
        toolbox "Add Tools & Skills" + shortcut "/" · paperclip "Add Files or
        Photos" · box "Connect an App" + chevron-right → Applications submenu. */}
    <DropdownMenu
      side="top"
      align="start"
      className="w-[200px]"
      open={addOpen}
      onOpenChange={(o) => {
        setAddOpen(o)
        if (!o) {
          setAppsOpen(false)
          setAppQuery("")
        }
      }}
      contentRef={addMenuRef}
      onCloseAutoFocus={(e) => {
        if (focusInputOnCloseRef.current) {
          e.preventDefault()
          focusInputOnCloseRef.current = false
          seedSlash()
        }
      }}
    >
      <DropdownMenuTrigger>
        <GhostIconButton
          aria-label="Add"
          data-slot="ai-chat-input-add"
          className="data-[state=open]:after:bg-[var(--c3-style-basic-bg-pressed)]"
        >
          <Plus className="size-4" />
        </GhostIconButton>
      </DropdownMenuTrigger>
      <DropdownMenuItem
        value="tools"
        label="Add Tools & Skills"
        leftIcon={<Toolbox />}
        shortcut="/"
        onSelect={() => {
          // Same flow as typing "/": on close, "/" is seeded at the caret
          // (onCloseAutoFocus → seedSlash) → Tools & Skills menu.
          focusInputOnCloseRef.current = true
        }}
      />
      <DropdownMenuItem
        value="files"
        label="Add Files or Photos"
        leftIcon={<Paperclip />}
        onSelect={() => {
          onAddFiles?.()
          // Open the OS file picker. Must run synchronously inside the
          // click/Enter that selected the item (user-activation rule).
          fileInputRef.current?.click()
        }}
      />
      <DropdownMenuItem
        value="apps"
        label="Connect an App"
        leftIcon={<Box />}
        trailingIcon={<ChevronRight />}
        closeOnSelect={false}
        onSelect={() => setAppsOpen((o) => !o)}
        submenuOpen={appsOpen}
        onSubmenuOpenChange={(o) => {
          setAppsOpen(o)
          if (!o) setAppQuery("")
        }}
      />
      {/* Applications submenu (Figma 52421:72271): Menu Header Style=Search
          (Separator on) · section "Applications" · Checkbox=yes rows
          (selected = bg-selected + checked). Opens to the RIGHT of the +
          menu, bottom-aligned, 4px gap (52421:72156 → 52421:72271). Rendered
          inside the + menu's React tree so presses in it don't dismiss the
          parent; the hidden <li> stops its key events reaching the parent list. */}
      <li role="none" className="hidden" onKeyDown={(e) => e.stopPropagation()}>
        <DropdownMenu
          side="right"
          align="end"
          // Figma 52421:72271 is 261px (search + separator + title + 6 rows).
          // The real app list is longer, so cap at the drawn height and scroll.
          className="max-h-[261px] w-[200px]"
          multiple
          anchorRef={addMenuRef}
          // Named by its drawn section title "Applications" (52421:72271).
          aria-label="Applications"
          open={addOpen && appsOpen}
          onOpenChange={(o) => {
            setAppsOpen(o)
            if (!o) setAppQuery("")
          }}
        >
          <DropdownMenuHeader
            search
            searchValue={appQuery}
            onSearchChange={setAppQuery}
          />
          <DropdownMenuLabel>Applications</DropdownMenuLabel>
          {filteredApps.map((a) => (
            <DropdownMenuItem
              key={a.value}
              value={a.value}
              label={a.label}
              selected={appValues.includes(a.value)}
              closeOnSelect={false}
              onSelect={() => toggleApp(a.value)}
            />
          ))}
        </DropdownMenu>
      </li>
    </DropdownMenu>
    </>
  )
}

// ---------------------------------------------------------------------------
// AiChatModeMenu — mode selector (Figma 52411:65235 / menu 52411:65930).
// ---------------------------------------------------------------------------

function AiChatModeMenu({ mode, selectMode }: { mode: AiChatMode; selectMode: (next: AiChatMode) => void }) {
  const activeMode = AI_CHAT_MODES[mode]
  // Figma 52411:65235 — mode selector: Ghost Button sm, left icon + label.
  // Menu = Figma interaction 52411:65930: Dropdown Menu (52411:65936, 200px,
  // header/footer off) opening ABOVE the trigger, start-aligned, 4px gap;
  // section title "Mode" + Menu Items (left icon, selected = check).
  return (
    <DropdownMenu side="top" align="start" className="w-[200px]">
      <DropdownMenuTrigger>
        <Button
          type="button"
          variant="ghost"
          appearance="neutral"
          size="sm"
          data-slot="ai-chat-input-mode"
          data-mode={mode}
          leadingIcon={activeMode.icon}
          aria-label={`Mode: ${activeMode.label}`}
          className="data-[state=open]:after:bg-[var(--c3-style-basic-bg-pressed)]"
        >
          {activeMode.label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuLabel>Mode</DropdownMenuLabel>
      {(Object.keys(AI_CHAT_MODES) as AiChatMode[]).map((m) => (
        <DropdownMenuItem
          key={m}
          value={m}
          label={AI_CHAT_MODES[m].label}
          leftIcon={AI_CHAT_MODES[m].icon}
          selected={m === mode}
          onSelect={() => selectMode(m)}
        />
      ))}
    </DropdownMenu>
  )
}

// ---------------------------------------------------------------------------
// AiChatModelRow — the Model row of the Model/Effort popover (List Item
// 52411:66801: H Spacing=16, V Spacing=12, Bottom Border=on → 60px). A combo row: a press anywhere on it opens the model picker,
// and its hover is the List Item `hover` overlay. The chevron stays the
// keyboard trigger; its own hover layer is suppressed. Its own component so the
// hover state resets when the popover unmounts it. Internal.
// ---------------------------------------------------------------------------

function AiChatModelRow({ value, onOpenPicker }: { value: React.ReactNode; onOpenPicker: () => void }) {
  const { hover, handlers } = useComboRowHover()
  return (
    <ListItem
      data-slot="ai-chat-input-model-row"
      className={COMBO_ROW_CLASS}
      hover={hover}
      vSpacing={12}
      hSpacing={16}
      hasBorder
      label="Model"
      value={value}
      onClick={onOpenPicker}
      {...handlers}
      actions={
        <GhostIconButton
          aria-label="Change Model"
          // The row's onClick opens the picker; don't run it twice.
          onClick={(e) => {
            e.stopPropagation()
            onOpenPicker()
          }}
        >
          <ChevronRight className="size-4" />
        </GhostIconButton>
      }
    />
  )
}

// ---------------------------------------------------------------------------
// AiChatModelControls — model/effort button + its two surfaces (Model/Effort
// popover 52411:65977, model picker 52416:67061). Owns the model/effort
// controlled-or-uncontrolled state (only this control reads it).
// ---------------------------------------------------------------------------

type AiChatModelControlsProps = {
  modelLabel?: React.ReactNode
  onModelClick?: () => void
  models: AiChatModelGroup[]
  model?: string
  defaultModel?: string
  onModelChange?: (value: string) => void
  efforts: AiChatEffortLevel[]
  effort?: string
  defaultEffort?: string
  onEffortChange?: (value: string) => void
}

function AiChatModelControls({
  modelLabel,
  onModelClick,
  models,
  model: modelProp,
  defaultModel,
  onModelChange,
  efforts,
  effort: effortProp,
  defaultEffort,
  onEffortChange,
}: AiChatModelControlsProps) {
  // --- Model / effort state -------------------------------------------------
  const [internalModel, setInternalModel] = React.useState<string | undefined>(defaultModel)
  const modelValue = modelProp ?? internalModel
  const selectModel = (next: string) => {
    if (modelProp == null) setInternalModel(next)
    onModelChange?.(next)
  }
  const [internalEffort, setInternalEffort] = React.useState<string | undefined>(defaultEffort)
  const effortValue = effortProp ?? internalEffort
  const selectEffort = (next: string) => {
    if (effortProp == null) setInternalEffort(next)
    onEffortChange?.(next)
  }
  const activeModel = models.flatMap((g) => g.models).find((m) => m.value === modelValue)
  const effortIndex = efforts.findIndex((e) => e.value === effortValue)
  const activeEffort = effortIndex >= 0 ? efforts[effortIndex] : undefined
  // Button label = "<model> · <effort>" (Figma 52411:64120 "Claude Opus 5.5 · Max";
  // model labels drop the "Claude " prefix per user request 2026-10-05).
  const joinedLabel = [activeModel?.label, activeEffort?.label].filter(Boolean).join(" · ")
  const resolvedModelLabel = modelLabel ?? (joinedLabel === "" ? "Opus 5.5 · Max" : joinedLabel)

  // Which surface hangs off the model button: the Model/Effort popover
  // (52411:65977) or the model picker (52416:67061). Both anchor to the same
  // button; the popover's chevron swaps to the picker, and choosing a model
  // swaps BACK to the popover (user-defined flow, 2026-10-02).
  const [modelPanel, setModelPanel] = React.useState<null | "settings" | "picker">(null)
  const modelButtonRef = React.useRef<HTMLButtonElement>(null)
  const [modelQuery, setModelQuery] = React.useState("")
  const q = modelQuery.trim().toLowerCase()
  const filteredGroups = models
    .map((g) => ({ ...g, models: q ? g.models.filter((m) => m.label.toLowerCase().includes(q)) : g.models }))
    .filter((g) => g.models.length > 0)

  // Figma Ghost Button state=active (opened trigger, 52411:65927 / 52411:66068)
  // = the basic/bg/pressed overlay (#0a0a0a1a).
  const openTriggerClass = "after:bg-[var(--c3-style-basic-bg-pressed)]"

  // Figma 52411:64120 — model/effort Ghost Button sm, label only. The ONLY
  // shrinkable control in the action bar: its label truncates first.
  const modelButton = (
    <Button
      ref={modelButtonRef}
      type="button"
      variant="ghost"
      appearance="neutral"
      size="sm"
      data-slot="ai-chat-input-model"
      aria-haspopup="dialog"
      aria-expanded={modelPanel != null}
      // Open/close is owned SOLELY by the picker DropdownMenu's trigger toggle
      // (see `onOpenChange` below) — a second setState here would race it.
      onClick={() => onModelClick?.()}
      className={cn(
        "min-w-[var(--c3-style-width-w-56)] max-w-full shrink",
        modelPanel != null && openTriggerClass,
      )}
    >
      <span className="min-w-0 truncate">{resolvedModelLabel}</span>
    </Button>
  )

  return (
    // Settings popover anchors to the button via a virtual ref (an anchor
    // element nested inside the picker's trigger would register with the
    // PICKER's popover context instead); the picker DropdownMenu uses the same
    // button as its trigger. Only one is open at a time.
    <Popover
      open={modelPanel === "settings"}
      onOpenChange={(o) => {
        if (!o) setModelPanel((p) => (p === "settings" ? null : p))
      }}
    >
      <PopoverAnchor virtualRef={modelButtonRef as React.RefObject<HTMLButtonElement>} />
      <DropdownMenu
        side="top"
        align="end"
        // Figma 52416:67061 is 224px (search + separator + 2 providers × 2
        // rows). The real catalog is longer, so cap at the drawn height and
        // scroll the list (same pattern as the Connect an App submenu, 52421:72271).
        className="max-h-[224px] w-[200px]"
        open={modelPanel === "picker"}
        onOpenChange={(o) => {
          // The model button IS this menu's trigger, so every button press
          // lands here exactly once. Trigger toggle semantics:
          //   closed (null)     → o=true  → open the Model/Effort popover
          //   popover open      → o=true  → close it (second press)
          //   picker open       → o=false → close (press or outside/Escape)
          if (o) setModelPanel((p) => (p == null ? "settings" : null))
          else {
            setModelPanel(null)
            setModelQuery("")
          }
        }}
      >
        <DropdownMenuTrigger>{modelButton}</DropdownMenuTrigger>
        {/* Figma 52416:67061 — Menu Header Style=Search (Separator on), then
            per provider: Menu Section Title + Menu Items (no left icon,
            selected = check), groups divided by a Separator. */}
        <DropdownMenuHeader
          search
          searchValue={modelQuery}
          onSearchChange={setModelQuery}
        />
        {filteredGroups.flatMap((g, gi) => [
          gi > 0 ? <DropdownMenuSeparator key={`sep-${g.provider}`} /> : null,
          <DropdownMenuLabel key={`label-${g.provider}`}>{g.provider}</DropdownMenuLabel>,
          ...g.models.map((m) => (
            <DropdownMenuItem
              key={m.value}
              value={m.value}
              label={m.label}
              selected={m.value === modelValue}
              closeOnSelect={false}
              onSelect={() => {
                selectModel(m.value)
                setModelQuery("")
                setModelPanel("settings")
              }}
            />
          )),
        ])}
      </DropdownMenu>
      {/* Figma 52411:65977 (re-read 2026-10-13) — the structured Ion Popover
          (set 43813-23546): Content Width=Full Width, Overflow=No,
          Size-Spacing=16-MD, Header slot hidden, 200×128. Opens ABOVE the
          button, end-aligned, 4px gap. */}
      <PopoverContent
        side="top"
        align="end"
        data-slot="ai-chat-input-model-popover"
        // Anchor-only (no trigger) and no header: name it after its two rows.
        aria-label="Model and effort"
        className="w-[200px] p-0"
        onInteractOutside={(e) => {
          // The button toggles the popover itself (it is an anchor, not a
          // Radix trigger), so a press on it must not count as "outside".
          if (modelButtonRef.current?.contains(e.target as Node)) e.preventDefault()
        }}
      >
        <PopoverSurface size="md" contentWidth="full">
          {/* Container slot 43813:23576 pads 0/0/0/0 and holds ONE frame
              (52878:94677, gap 0): the Model List Item (60px) directly over the
              Effort frame (68px). The framed md body keeps 16px vertical padding
              (SCSS, unlayered → `!`), so zero the top + bottom. */}
          <PopoverSurfaceBody className="flex flex-col pt-[var(--c3-style-spacing-0)]! pb-[var(--c3-style-spacing-0)]!">
            {/* List Item 52411:66801: H Spacing=16, V Spacing=12, Bottom Border=on. Label
                "Model" (P3 fg-secondary) over the model name (P3 fg-primary) +
                chevron-right ghost icon action. Top Align=off → centered: row 60px
                (12 + 36 + 12), actions slot y=16 h=28. */}
            <AiChatModelRow
              value={activeModel?.label ?? modelLabel ?? "Opus 5.5"}
              onOpenPicker={() => setModelPanel("picker")}
            />
            {efforts.length > 0 ? (
              // Effort 52411:66719 (p 12/16/12/16, flex-col gap-4): List Item 52411:66596
              // (0/0 spacing) with a right-aligned horizontal header ("Effort" …
              // value), then Input/Slider Single · sm · Dot Only (52411:66429),
              // one stop per level.
              <div
                data-slot="ai-chat-input-effort"
                className="flex w-full flex-col gap-[var(--c3-style-spacing-4)] px-[var(--c3-style-spacing-16)] pt-[var(--c3-style-spacing-12)] pb-[var(--c3-style-spacing-12)]"
              >
                <ListItem
                  vSpacing={0}
                  hSpacing={0}
                  orientation="right"
                  label="Effort"
                  value={activeEffort?.label}
                />
                <Slider
                  // Figma Input/Slider 52411:66429 (every variant of the set)
                  // has min-height 24, so the row is 24 even without a value box;
                  // the library Slider has no min-height (renders 16).
                  className="min-h-[var(--c3-style-spacing-24)]"
                  size="sm"
                  tickLabel="dotOnly"
                  showValue={false}
                  tickCount={efforts.length}
                  min={0}
                  max={efforts.length - 1}
                  step={1}
                  value={[Math.max(0, effortIndex)]}
                  onValueChange={(v) => {
                    const next = efforts[v[0]]
                    if (next) selectEffort(next.value)
                  }}
                  aria-label="Effort"
                />
              </div>
            ) : null}
          </PopoverSurfaceBody>
        </PopoverSurface>
      </PopoverContent>
    </Popover>
  )
}

// ---------------------------------------------------------------------------
// AiChatContextButton — context gauge ghost icon button + hover tooltip.
// ---------------------------------------------------------------------------

type AiChatContextButtonProps = {
  contextUsage: number
  contextTokens?: { used: number; limit: number }
  contextLabel?: React.ReactNode
  onContextClick?: () => void
}

function AiChatContextButton({ contextUsage, contextTokens, contextLabel, onContextClick }: AiChatContextButtonProps) {
  // Context gauge: token counts (when given) are the single source for the arc,
  // the tooltip title %, and the subtitle; otherwise fall back to the fraction.
  const contextFraction = Math.min(
    1,
    Math.max(
      0,
      contextTokens != null
        ? contextTokens.limit > 0
          ? contextTokens.used / contextTokens.limit
          : 0
        : contextUsage,
    ),
  )
  const usagePct = Math.round(contextFraction * 100)
  const contextDetail =
    contextTokens != null
      ? `${formatAiChatTokenCount(contextTokens.used)} / ${formatAiChatTokenCount(contextTokens.limit)} used`
      : null

  // Figma 52411:64119 — Ghost Icon Button sm holding Context Gauge 52381:85396.
  // Hover tooltip = Figma 52434:81110 ("Context Gauge Hover Tooltip"):
  // Tooltip Position=Top with arrow; Text Container (gap-2) → title
  // L2 "60% Context Used" (fg-inverse) + subtitle P3 "600K / 1000K used"
  // (fg-neutral-inverse).
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <GhostIconButton
          data-slot="ai-chat-input-context"
          aria-label={`${usagePct}% Context Used`}
          onClick={onContextClick}
        >
          <AiChatContextGauge value={contextFraction} />
        </GhostIconButton>
      </TooltipTrigger>
      <TooltipContent side="top" data-slot="ai-chat-input-context-tooltip">
        <TooltipText>
          <TooltipTitle>{contextLabel ?? `${usagePct}% Context Used`}</TooltipTitle>
          {contextDetail != null ? <TooltipSubtitle>{contextDetail}</TooltipSubtitle> : null}
        </TooltipText>
      </TooltipContent>
    </Tooltip>
  )
}

export { AiChatContextGauge, AiChatAddMenu, AiChatModeMenu, AiChatModelControls, AiChatContextButton }
