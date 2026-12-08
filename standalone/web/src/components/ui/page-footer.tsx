import * as React from "react"
import { ArrowLeft, ArrowRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { ActionGroup } from "./action-group"
import { Button } from "./button"

/**
 * c3 PageFooter — the footer region pinned to the bottom of a page/screen
 * (Figma component "Page Footer", node 47287-88890).
 *
 * The Page Footer is a VERTICAL STACK of up to three optional sub-bars, in this
 * fixed order (top → bottom, matching the Figma frame):
 *
 *   1. Free Content   (47287:88891) — a bare full-width slot for arbitrary
 *                     content. Hidden by default (`showFreeContentFooter`).
 *   2. Step Footer    (47287:88672 / set 46738-25168) — a bordered bar whose
 *                     right side holds a wizard action group (Back/Cancel +
 *                     Next/Submit). Shown by default (`showStepFooter`).
 *   3. Metadata Footer(47287:88633 / set 43821-11190) — a bordered bar with a
 *                     left + right group of small metadata chips. Hidden by
 *                     default (`showMetadataFooter`).
 *
 * Per the Figma symbol, the three bars are gated by boolean props
 * (`showFreeContentFooter` false, `showStepFooter` true, `showMetadataFooter`
 * false). Each visible bar is supplied via its slot prop so callers configure
 * the sub-component (its axes/labels) and the Page Footer just stacks them.
 *
 * The two sub-bars — <StepFooter> and <MetadataFooter> — are also exported for
 * standalone use.
 */

/* =============================================================================
   StepFooter — Figma set 46738-25168 ("Step Footer")
   Axes:  Multi-Step {Yes,No} × Progress {First,Middle,Last}
   Variant set is NON-orthogonal: Multi-Step=No exists ONLY with Progress=First.
   Each variant fixes the two button labels + which icon each button carries:

     multiStep  progress   secondary(outline)  primary(solid)
     ---------  --------   ------------------   --------------
     yes        middle     "Back"  (←)          "Next" (→)
     yes        first      "Cancel"             "Next" (→)
     yes        last       "Back"  (←)          "Submit"
     no         first      "Cancel"             "Submit"

   The bar itself: bg-primary, top hairline (border-border), min-h 48px, p-16.
   The action cluster is the Ion ActionGroup (scenario="modal-sticky", size="lg")
   — secondary left of primary, both right-aligned — composed of Ion Buttons.
   ============================================================================= */

type StepProgress = "first" | "middle" | "last"

// Per-variant canonical content read from the Figma variants (labels + icons).
type StepSpec = {
  backLabel: string
  nextLabel: string
  backIcon: boolean // leading ← on the secondary button
  nextIcon: boolean // trailing → on the primary button
}

function stepSpec(multiStep: boolean, progress: StepProgress): StepSpec {
  if (!multiStep) {
    // Multi-Step=No only exists as Progress=First in Figma → Cancel / Submit.
    return { backLabel: "Cancel", nextLabel: "Submit", backIcon: false, nextIcon: false }
  }
  switch (progress) {
    case "first":
      return { backLabel: "Cancel", nextLabel: "Next", backIcon: false, nextIcon: true }
    case "last":
      return { backLabel: "Back", nextLabel: "Submit", backIcon: true, nextIcon: false }
    case "middle":
    default:
      return { backLabel: "Back", nextLabel: "Next", backIcon: true, nextIcon: true }
  }
}

type StepFooterProps = Omit<React.ComponentProps<"div">, "onSubmit"> & {
  /**
   * Figma `Multi-Step` axis. `true` (default) → the multi-step wizard set
   * (Back/Cancel + Next/Submit with directional icons). `false` → the
   * single-step set (Cancel + Submit, no icons) — Figma only defines this at
   * Progress=First.
   */
  multiStep?: boolean
  /**
   * Figma `Progress` axis — position in the flow. Selects the canonical labels
   * + icons (see the table above). Default `"middle"`. When `multiStep` is
   * false this is forced to `"first"` (the only variant Figma draws).
   */
  progress?: StepProgress
  /** Override the secondary (Back/Cancel) label. Defaults to the Figma label for the variant. */
  backLabel?: React.ReactNode
  /** Override the primary (Next/Submit) label. Defaults to the Figma label for the variant. */
  nextLabel?: React.ReactNode
  /** Click handler for the secondary (Back/Cancel) button. */
  onBack?: React.MouseEventHandler<HTMLButtonElement>
  /** Click handler for the primary (Next/Submit) button. */
  onNext?: React.MouseEventHandler<HTMLButtonElement>
  /**
   * Leave the workflow from step 2+. Renders a ghost neutral "Cancel" in Figma's
   * Tertiary Action slot (Action Group `50079:61700`, far left; hidden by default in
   * Step Footer `46270:8227` / `46738:25402`). Ignored at `progress="first"` and
   * single-step, where Cancel is already the secondary button: wire that via `onBack`.
   * Use the same handler as the rail's back arrow (it opens the exit modal).
   */
  onCancel?: React.MouseEventHandler<HTMLButtonElement>
  /** Override the tertiary Cancel label. Default "Cancel". */
  cancelLabel?: React.ReactNode
  /** Escape hatch: extra props merged onto the secondary <Button> (e.g. `disabled`, `loading`). */
  backButtonProps?: Partial<React.ComponentProps<typeof Button>>
  /** Escape hatch: extra props merged onto the primary <Button> (e.g. `disabled`, `loading`). */
  nextButtonProps?: Partial<React.ComponentProps<typeof Button>>
}

// React 19: ref flows through the props spread — no forwardRef needed.
function StepFooter({
  className,
  multiStep = true,
  progress = "middle",
  backLabel,
  nextLabel,
  onBack,
  onNext,
  onCancel,
  cancelLabel,
  backButtonProps,
  nextButtonProps,
  ...props
}: StepFooterProps) {
  // Multi-Step=No is only drawn at Progress=First in Figma; normalize.
  const effectiveProgress: StepProgress = multiStep ? progress : "first"
  const spec = stepSpec(multiStep, effectiveProgress)
  // Step 1 / single-step already lead with Cancel as the secondary; never show two.
  const showCancel = onCancel != null && effectiveProgress !== "first"

  return (
    <div
      data-slot="step-footer"
      data-multi-step={multiStep}
      data-progress={effectiveProgress}
      className={cn(
        "flex min-h-[48px] w-full items-center",
        "gap-[var(--c3-style-spacing-16)] p-[var(--c3-style-spacing-16)]",
        "border-t border-solid border-[var(--c3-style-basic-border-border)]",
        "bg-[var(--c3-style-basic-bg-primary)]",
        className,
      )}
      {...props}
    >
      <ActionGroup
        scenario="modal-sticky"
        size="lg"
        className="flex-1"
        tertiary={
          showCancel ? (
            <Button data-slot="step-footer-cancel" variant="ghost" appearance="neutral" onClick={onCancel}>
              {cancelLabel ?? "Cancel"}
            </Button>
          ) : undefined
        }
        secondary={
          <Button
            variant="outline"
            appearance="neutral"
            leadingIcon={spec.backIcon ? <ArrowLeft /> : undefined}
            onClick={onBack}
            {...backButtonProps}
          >
            {backLabel ?? spec.backLabel}
          </Button>
        }
        primary={
          <Button
            variant="solid"
            appearance="accent"
            trailingIcon={spec.nextIcon ? <ArrowRight /> : undefined}
            onClick={onNext}
            {...nextButtonProps}
          >
            {nextLabel ?? spec.nextLabel}
          </Button>
        }
      />
    </div>
  )
}

/* =============================================================================
   MetadataFooter — Figma set 43821-11190 ("Metadata Footer")
   Axis:  Style {Default, Accent, Danger, Success, Warning} → the bar background.
   Structure: a full-width bar, top hairline (border-border), px-16 py-0, with two
   flex-1 groups — Left (start-aligned) and Right (end-aligned), gap-16 between
   items. Figma fills each group with Ion Link items (size=sm, Underline=Subtle;
   node 49559:3255) — a 12px leading icon + 12px label at gap-4, text
   --basic-fg-primary #0a0a0a. Per the API decision, the groups are pure slots:
   callers pass their own item content as `left` / `right`.
   ============================================================================= */

type MetadataFooterStyle = "default" | "accent" | "danger" | "success" | "warning"

// Per-Style background, read from the Figma variants' fills.
const METADATA_STYLE_BG: Record<MetadataFooterStyle, string> = {
  default: "bg-[var(--c3-style-basic-bg-primary)]",
  accent: "bg-[var(--c3-style-basic-bg-accent)]",
  danger: "bg-[var(--c3-style-basic-bg-danger)]",
  success: "bg-[var(--c3-style-basic-bg-success)]",
  warning: "bg-[var(--c3-style-basic-bg-warning)]",
}

type MetadataFooterProps = Omit<React.ComponentProps<"div">, "style"> & {
  /**
   * Figma `Style` axis — the bar background swatch. Default `"default"`
   * (bg-primary). Accent/Danger/Success/Warning tint the whole bar.
   */
  variant?: MetadataFooterStyle
  /** Left group content (Figma "Left Action Group", start-aligned). Typically metadata chips. */
  left?: React.ReactNode
  /** Right group content (Figma "Right Action Group", end-aligned). Typically metadata chips. */
  right?: React.ReactNode
}

function MetadataFooter({
  className,
  variant = "default",
  left,
  right,
  ...props
}: MetadataFooterProps) {
  return (
    <div
      data-slot="metadata-footer"
      data-variant={variant}
      className={cn(
        "flex w-full items-start",
        "px-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-0)]",
        "border-t border-solid border-[var(--c3-style-basic-border-border)]",
        METADATA_STYLE_BG[variant],
        className,
      )}
      {...props}
    >
      {/* Left Action Group — start-aligned. */}
      <div className="flex min-h-[24px] min-w-px flex-1 items-center gap-[var(--c3-style-spacing-16)]">
        {left}
      </div>
      {/* Right Action Group — end-aligned. */}
      <div className="flex min-h-[24px] min-w-px flex-1 items-center justify-end gap-[var(--c3-style-spacing-16)]">
        {right}
      </div>
    </div>
  )
}

/* =============================================================================
   PageFooter — Figma "Page Footer" (47287-88890): a vertical stack of the three
   optional bars, gated by booleans matching the Figma symbol properties.
   ============================================================================= */

type PageFooterProps = React.ComponentProps<"div"> & {
  /** Show the top Free Content bar (Figma `showFreeContentFooter`, default false). */
  showFreeContentFooter?: boolean
  /** Show the Step Footer bar (Figma `showStepFooter`, default true). */
  showStepFooter?: boolean
  /** Show the Metadata Footer bar (Figma `showMetadataFooter`, default false). */
  showMetadataFooter?: boolean
  /** Content for the Free Content bar (a bare full-width slot). */
  freeContent?: React.ReactNode
  /** The Step Footer bar — pass a configured <StepFooter/>. */
  stepFooter?: React.ReactNode
  /** The Metadata Footer bar — pass a configured <MetadataFooter/>. */
  metadataFooter?: React.ReactNode
}

function PageFooter({
  className,
  showFreeContentFooter = false,
  showStepFooter = true,
  showMetadataFooter = false,
  freeContent,
  stepFooter,
  metadataFooter,
  ...props
}: PageFooterProps) {
  return (
    <div
      data-slot="page-footer"
      className={cn("flex w-full flex-col items-start", className)}
      {...props}
    >
      {showFreeContentFooter ? (
        <div
          data-slot="page-footer-free-content"
          className="w-full shrink-0"
        >
          {freeContent}
        </div>
      ) : null}
      {showStepFooter ? (stepFooter ?? <StepFooter />) : null}
      {showMetadataFooter ? (metadataFooter ?? <MetadataFooter />) : null}
    </div>
  )
}

export { PageFooter, StepFooter, MetadataFooter }
export type {
  PageFooterProps,
  StepFooterProps,
  StepProgress,
  MetadataFooterProps,
  MetadataFooterStyle,
}
