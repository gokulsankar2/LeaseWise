import * as React from "react"
import { Check, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { SideNavPanelContext } from "./side-nav-panel-context"
import {
  Tooltip,
  TooltipContent,
  TooltipSubtitle,
  TooltipText,
  TooltipTitle,
  TooltipTrigger,
} from "./tooltip"

/**
 * c3 Steps — the stepper/wizard progress component. Two Figma components:
 *   - Form Step  (set 45068-9558): one step (indicator + label block).
 *   - Step Group (set 45084-9925): the container that lays out Form Steps.
 *
 * <Step> = Form Step. <Steps> = Step Group (renders <Step> children with the
 * shared orientation/variation from context).
 *
 * Figma axes → props:
 *   Form Step  State {Completed|In Progress|Not Started|Error} → `state`
 *              ("in-progress" | "completed" | "not-started" | "error")
 *              Selected {Yes|No}      → `selected` (bolds the name; solid/number indicator)
 *              Orientation {H|V}      → inherited from <Steps> (or `orientation`)
 *              Variation {Default|Dot|Bar|Substep-sm|Substep-lg} → `variation`
 *              showLine / showStepNumber / showSubtitle / statusBadge → booleans
 *   Step Group Variation {Default|Dot} × Orientation {H|V} → `variation` + `orientation`
 *              (Figma draws only Default-H, Default-V, Dot-V — Dot-H is not defined.)
 *
 * Indicator (Step Indicator V4), per State (read from nodes 45073:23504 etc.):
 *   completed    bg-success #dcfce7 + border-success #15803d, check glyph (fg-success)
 *   in-progress  bg-success-inverse #15803d (solid), number/glyph in fg-inverse; selected
 *   not-started  bg-primary #fff + border-border #e5e5e5, number in fg-secondary
 *   error        bg-danger #fee2e2 + border-danger #b91c1c, triangle-alert (fg-danger)
 * Divider (connector): fg-success #15803d after a completed step, else border-border #e5e5e5.
 * Default indicator = 32px (shows number/check); Dot indicator = 16px (check or empty).
 * Status Badge (soft): Completed → bg-success/fg-success; In Progress → bg-secondary
 *   #f5f5f5/fg-primary; Not Started → bg-secondary @60%/fg-primary; Error → bg-danger/fg-danger.
 *
 * Tokens are the role-layer --c3-style-* values the nodes consume. Tailwind-only (no SCSS).
 */

type StepState = "completed" | "in-progress" | "not-started" | "error"
type StepsOrientation = "horizontal" | "vertical"
type StepsVariation = "default" | "dot"

type StepsContextValue = {
  orientation: StepsOrientation
  variation: StepsVariation
}
const StepsContext = React.createContext<StepsContextValue>({
  orientation: "vertical",
  variation: "default",
})

// ---- Indicator (Step Indicator V4) -----------------------------------------

// Per-state indicator ring + glyph colors.
const INDICATOR: Record<
  StepState,
  { box: string; glyph: string; number: string }
> = {
  completed: {
    box: "bg-[var(--c3-style-basic-bg-success)] border border-[var(--c3-style-basic-border-success)]",
    glyph: "text-[var(--c3-style-basic-fg-success)]",
    number: "text-[var(--c3-style-basic-fg-success)]",
  },
  "in-progress": {
    box: "bg-[var(--c3-style-basic-bg-success-inverse)] border border-[var(--c3-style-basic-border-success)]",
    glyph: "text-[var(--c3-style-basic-fg-inverse)]",
    number: "text-[var(--c3-style-basic-fg-inverse)]",
  },
  "not-started": {
    box: "bg-[var(--c3-style-basic-bg-primary)] border border-[var(--c3-style-basic-border-border)]",
    glyph: "text-[var(--c3-style-basic-fg-secondary)]",
    number: "text-[var(--c3-style-basic-fg-secondary)]",
  },
  error: {
    box: "bg-[var(--c3-style-basic-bg-danger)] border border-[var(--c3-style-basic-border-danger)]",
    glyph: "text-[var(--c3-style-basic-fg-danger)]",
    number: "text-[var(--c3-style-basic-fg-danger)]",
  },
}

// Connector after a completed step is fg-success; otherwise border-border.
function connectorClass(state: StepState): string {
  return state === "completed"
    ? "bg-[var(--c3-style-basic-fg-success)]"
    : "bg-[var(--c3-style-basic-border-border)]"
}

function StepIndicator({
  state,
  variation,
  orientation,
  stepNumber,
  showLine,
  wrapCircle,
}: {
  state: StepState
  variation: StepsVariation
  orientation: StepsOrientation
  stepNumber?: number
  showLine: boolean
  /** Optional wrapper around the circle (e.g. a Tooltip trigger on the rail). */
  wrapCircle?: (circle: React.ReactElement) => React.ReactNode
}) {
  const dot = variation === "dot"
  const size = dot ? "size-4" : "size-8" // 16px vs 32px (Figma)
  const horizontal = orientation === "horizontal"
  const c = INDICATOR[state]

  // Glyph inside the circle: check (completed), triangle (error), number
  // (default variation, in-progress/not-started), or empty (dot non-completed).
  let glyph: React.ReactNode = null
  if (state === "completed") {
    glyph = <Check className={cn(dot ? "size-2.5" : "size-4", c.glyph)} aria-hidden="true" />
  } else if (state === "error") {
    glyph = <TriangleAlert className={cn(dot ? "size-2.5" : "size-4", c.glyph)} aria-hidden="true" />
  } else if (!dot && stepNumber != null) {
    glyph = (
      <span className={cn("text-c3-regular-label-l3 leading-[12px]", c.number)}>{stepNumber}</span>
    )
  }

  // Figma: vertical indicator is a flex-col (circle over a vertical w-px divider,
  // 45073:22518); horizontal is a flex-row (circle + a horizontal h-px divider to
  // its right, gap-1, h-[34px] to align with the 32px circle — node 45068:9574).
  const circle = (
    <span
      data-slot="step-indicator-circle"
      className={cn(
        "z-[2] flex shrink-0 items-center justify-center rounded-full",
        size,
        c.box,
      )}
    >
      {glyph}
    </span>
  )
  return (
    <div
      className={cn(
        "isolate flex shrink-0 items-center gap-1",
        horizontal ? "h-[34px] w-full flex-row" : "flex-col self-stretch",
      )}
      data-slot="step-indicator"
      data-state={state}
      data-orientation={orientation}
    >
      {wrapCircle ? wrapCircle(circle) : circle}
      {showLine ? (
        <span
          className={cn(
            "z-[1] flex-1 rounded-full",
            horizontal ? "h-px min-w-px" : "min-h-px w-px",
            connectorClass(state),
          )}
        />
      ) : null}
    </div>
  )
}

// ---- Status Badge (soft) ---------------------------------------------------

const STATUS_LABEL: Record<StepState, string> = {
  completed: "Completed",
  "in-progress": "In Progress",
  "not-started": "Not Started",
  error: "Error",
}

// Per-state soft badge fill + text, read from the nodes (Completed = success,
// In Progress = bg-secondary, Not Started = bg-secondary @60%, Error = danger).
const STATUS_BADGE: Record<StepState, string> = {
  completed:
    "bg-[var(--c3-style-basic-bg-success)] text-[var(--c3-style-basic-fg-success)]",
  "in-progress":
    "bg-[var(--c3-style-basic-bg-secondary)] text-[var(--c3-style-basic-fg-primary)]",
  "not-started":
    "bg-[var(--c3-style-basic-bg-secondary)] text-[var(--c3-style-basic-fg-primary)] opacity-60",
  error: "bg-[var(--c3-style-basic-bg-danger)] text-[var(--c3-style-basic-fg-danger)]",
}

function StatusBadge({ state, label }: { state: StepState; label?: React.ReactNode }) {
  return (
    <span
      data-slot="step-status-badge"
      className={cn(
        "inline-flex items-center justify-center gap-0.5 overflow-clip rounded-[var(--c3-style-border-radius-4)]",
        "px-1.5 py-0.5 text-c3-regular-label-l3 leading-[12px]",
        STATUS_BADGE[state],
      )}
    >
      {label ?? STATUS_LABEL[state]}
    </span>
  )
}

// ---- Step (Form Step) ------------------------------------------------------

type StepProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Figma State axis. Default `not-started`. */
  state?: StepState
  /** Figma Selected axis — bolds the step name (paired with in-progress). Default false. */
  selected?: boolean
  /** Eyebrow number, e.g. 1 → "Step 1". Shown in Default indicator too. */
  stepNumber?: number
  /** Eyebrow text override (defaults to `Step {stepNumber}`). */
  eyebrow?: React.ReactNode
  /** The step name (Figma "Step Name"). */
  title?: React.ReactNode
  /** Subtitle line under the badge (Figma "Subtitle", P3). */
  subtitle?: React.ReactNode
  /** Show the connector line below the indicator. Default true (false on the last step). */
  showLine?: boolean
  /** Show the eyebrow "Step N". Default true. */
  showStepNumber?: boolean
  /** Show the subtitle. Default true (only when `subtitle` is set). */
  showSubtitle?: boolean
  /** Show the status badge. Default true. */
  statusBadge?: boolean
  /** Status badge label override (defaults to the state's label). */
  statusLabel?: React.ReactNode
  /** Override orientation/variation (else inherited from <Steps>). */
  orientation?: StepsOrientation
  variation?: StepsVariation
}

function Step({
  className,
  state = "not-started",
  selected = false,
  stepNumber,
  eyebrow,
  title,
  subtitle,
  showLine = true,
  showStepNumber = true,
  showSubtitle = true,
  statusBadge = true,
  statusLabel,
  orientation: orientationProp,
  variation: variationProp,
  ...props
}: StepProps) {
  const ctx = React.useContext(StepsContext)
  const variation = variationProp ?? ctx.variation
  const orientation = orientationProp ?? ctx.orientation
  const horizontal = orientation === "horizontal"
  // in-progress OR explicit selected → bold name + fg-primary.
  const emphasized = selected || state === "in-progress"

  // Collapsed SideNavPanel rail (Figma 46148-22223): only the dot shows. The
  // labels are hidden here (whatever the caller passes) and surface in a
  // Tooltip on the dot instead — title = the step number ("Step N" / eyebrow),
  // subtitle = the step name + progress state. Tooltip content is a user-
  // directed addition (the collapsed node draws no tooltip), composed from the
  // library Tooltip's own Title/Subtitle slots (15139-15897).
  const { inPanel, collapsed } = React.useContext(SideNavPanelContext)
  const inRail = inPanel && collapsed
  const statusText = statusLabel ?? STATUS_LABEL[state]
  const tooltipTitle = eyebrow ?? (stepNumber != null ? `Step ${stepNumber}` : null)
  const wrapCircle = inRail
    ? (circle: React.ReactElement) => (
        <Tooltip>
          <TooltipTrigger asChild>{circle}</TooltipTrigger>
          <TooltipContent side="right">
            <TooltipText>
              {tooltipTitle != null ? <TooltipTitle>{tooltipTitle}</TooltipTitle> : null}
              <TooltipSubtitle>
                {title != null ? (
                  <>
                    {title} · {statusText}
                  </>
                ) : (
                  statusText
                )}
              </TooltipSubtitle>
            </TooltipText>
          </TooltipContent>
        </Tooltip>
      )
    : undefined
  // The dot alone has no visible name — fall back to "Step N: Name, Status"
  // when the caller didn't supply an aria-label.
  const railAriaLabel =
    inRail && props["aria-label"] == null && typeof title === "string"
      ? [typeof tooltipTitle === "string" ? `${tooltipTitle}:` : null, title, `(${statusText})`]
          .filter(Boolean)
          .join(" ")
      : undefined

  // Figma: vertical Form Step (45068:9580) is a flex-row (indicator column beside
  // the label, gap-8px, pb-4px, min-h-56px). Horizontal (45068:9573) is a flex-col
  // (indicator row on top, label below, gap-8px, pr-4px) — the indicator's own
  // horizontal divider provides the connector between steps.
  return (
    <div
      role="listitem"
      // The selected / in-progress step is the user's current position.
      aria-current={emphasized ? "step" : undefined}
      data-slot="step"
      data-state={state}
      data-variation={variation}
      data-orientation={orientation}
      data-selected={selected || undefined}
      className={cn(
        "relative flex w-full",
        horizontal
          ? "flex-col items-start gap-2 pr-1"
          : "min-h-14 items-start gap-2 pb-1",
        className,
      )}
      aria-label={railAriaLabel}
      {...props}
    >
      <StepIndicator
        state={state}
        variation={variation}
        orientation={orientation}
        stepNumber={stepNumber}
        showLine={showLine}
        wrapCircle={wrapCircle}
      />
      {inRail ? null : (
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col items-start gap-1",
          horizontal ? "pr-2" : "pb-4",
        )}
      >
        {showStepNumber && (eyebrow != null || stepNumber != null) ? (
          <p
            className={cn(
              "truncate text-c3-regular-label-l3 leading-[12px]",
              emphasized
                ? "text-[var(--c3-style-basic-fg-primary)]"
                : "text-[var(--c3-style-basic-fg-secondary)]",
            )}
          >
            {eyebrow ?? `Step ${stepNumber}`}
          </p>
        ) : null}
        <div className="flex w-full flex-col items-start justify-center gap-2">
          {title != null ? (
            <p
              className={cn(
                "w-full min-w-0",
                emphasized
                  ? "text-c3-bold-label-l2 text-[var(--c3-style-basic-fg-primary)]"
                  : "text-c3-regular-label-l2 text-[var(--c3-style-basic-fg-secondary)]",
              )}
            >
              {title}
            </p>
          ) : null}
          {statusBadge ? <StatusBadge state={state} label={statusLabel} /> : null}
        </div>
        {showSubtitle && subtitle != null ? (
          <p className="w-full text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]">
            {subtitle}
          </p>
        ) : null}
      </div>
      )}
    </div>
  )
}

// ---- Steps (Step Group) ----------------------------------------------------

type StepsProps = React.ComponentProps<"div"> & {
  /** Figma Orientation axis. Default `vertical`. Forced `vertical` inside a <SideNavPanel>. */
  orientation?: StepsOrientation
  /** Figma Variation axis. Default `default`. `dot` uses the 16px dot indicator.
   *  Forced `dot` inside a <SideNavPanel> (plus a px-8 inset that aligns the dots
   *  with the panel header's back arrow / rail icons). */
  variation?: StepsVariation
  /** <Step> children. */
  children: React.ReactNode
}

function Steps({
  className,
  orientation: orientationProp = "vertical",
  variation: variationProp = "default",
  children,
  ...props
}: StepsProps) {
  // Inside a <SideNavPanel> content slot (Figma "Side Navigation Example,
  // Example=Steps": expanded 46148-19368, collapsed 46148-22223) the Step Group
  // is ALWAYS Variation=Dot, Orientation=Vertical, and carries its own px-8
  // (spacing-2) on top of the panel content's px-8. That puts the 16px dots at
  // x=16 — under the header back-arrow glyph (expanded) and centered under the
  // header icon buttons in the 48px rail (collapsed). Enforced here so no caller
  // can ship a Default/horizontal or flush-left step rail in a side nav.
  const { inPanel } = React.useContext(SideNavPanelContext)
  const variation: StepsVariation = inPanel ? "dot" : variationProp
  const orientation: StepsOrientation = inPanel ? "vertical" : orientationProp

  // Figma draws only Default-H, Default-V, Dot-V. Dot-H is not a defined
  // combination; fall back to vertical for dot to avoid an undrawn layout.
  const effectiveOrientation: StepsOrientation =
    variation === "dot" && orientation === "horizontal" ? "vertical" : orientation

  return (
    <StepsContext.Provider value={{ orientation: effectiveOrientation, variation }}>
      <div
        // A list of steps (screen readers announce "list, N items"); each Step
        // is a listitem, so a dot-only Step's aria-label is a valid name.
        role="list"
        data-slot="steps"
        data-orientation={effectiveOrientation}
        data-variation={variation}
        data-in-side-nav-panel={inPanel || undefined}
        className={cn(
          "flex",
          effectiveOrientation === "vertical"
            ? "flex-col items-start justify-start"
            : "flex-row items-start",
          inPanel && "px-[var(--c3-style-spacing-8)]",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </StepsContext.Provider>
  )
}

export { Step, Steps }
export type { StepProps, StepsProps, StepState, StepsOrientation, StepsVariation }
