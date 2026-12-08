import * as React from "react"
import { Info } from "lucide-react"
import { cn } from "@/lib/utils"
import "./input-frame.scss"

/**
 * c3 InputFrame — rebuilt against Figma node 414-12784 (all 11 symbols).
 *
 * Layout wrapper for one or many inputs. Composes:
 *   - Top row: a Left Label group (label + required asterisk + info icon +
 *     subtitle) and an optional right-aligned Top Right Label.
 *   - Body: the input(s). `layout="settings-horizontal"` moves the top label
 *     beside the input column (a fixed side-by-side layout Figma draws ONLY
 *     with multiple inputs — see constraints below).
 *   - Bottom row: a left helper label and a right counter.
 *   - Optional 1px bottom Separator.
 *
 * State (`appearance`) recolors the Label, Top Right Label, Bottom Left label
 * and Counter to the semantic fg — but the required asterisk ALWAYS stays
 * fg-danger (Figma: the * never recolors on success). Disabled fades only the
 * Top and Bottom label rows (opacity 50%); the input renders its own disabled
 * state and is left untouched.
 *
 * Prop → Figma map:
 *   appearance default|success|danger  → Figma State Default|Success|Danger
 *   (Figma State also has Focus — a passthrough input-level state that leaves
 *   the frame labels unchanged, so it is not a frame prop.)
 *   layout default|settings-horizontal → Figma Style Default|Settings - Horizontal
 *   required (boolean)                 → the fixed red "*" (NOT free text)
 *   infoIcon, labelSubtitle, topRightLabel, helperText, counter, showBorder → slots
 *
 * Theming lives in input-frame.scss.
 */

/**
 * Accessible-name wiring. The frame's label/helper are siblings of the
 * control, not wrappers, and the frame wraps many different controls
 * (Input, Textarea, Combobox, FilledSelect, DatePicker, …) that expose no
 * shared id prop. So the frame wires them itself: every labelable control in
 * its own `.input-frame__inputs` slot (not inside a nested InputFrame) that has
 * no accessible name of its own gets `aria-labelledby` → the label and
 * `aria-describedby` → the helper text (+ `aria-required` when `required`).
 * A control that sets its own `aria-label` / `aria-labelledby` is left alone.
 * Attributes the frame added are tagged with `data-input-frame-wired` so they
 * can be updated or removed without touching the control's own attributes.
 */
const LABELABLE_CONTROLS = [
  "input:not([type=hidden])",
  "textarea",
  "select",
  '[role="combobox"]',
  '[role="textbox"]',
  '[role="spinbutton"]',
  '[role="slider"]',
  '[role="switch"]',
  '[role="listbox"]',
].join(",")
const WIRED = "data-input-frame-wired"

function ownedControls(slot: HTMLElement) {
  return Array.from(slot.querySelectorAll<HTMLElement>(LABELABLE_CONTROLS)).filter(
    (el) => el.closest('[data-slot="input-frame-inputs"]') === slot,
  )
}

function wireControl(
  el: HTMLElement,
  ids: { label?: string; helper?: string; required: boolean },
) {
  // `WIRED` lists the attributes the frame owns on this control (space-separated).
  const owned = new Set((el.getAttribute(WIRED) ?? "").split(" ").filter(Boolean))
  const apply = (attr: string, value: string | undefined, blocked = false) => {
    const mine = owned.has(attr)
    if (!mine && el.hasAttribute(attr)) return // the control set it itself
    if (value && !blocked) {
      el.setAttribute(attr, value)
      owned.add(attr)
    } else if (mine) {
      el.removeAttribute(attr)
      owned.delete(attr)
    }
  }
  // A control's own `aria-label` beats the frame label (aria-labelledby would
  // otherwise take precedence over it).
  apply("aria-labelledby", ids.label, el.hasAttribute("aria-label"))
  apply("aria-describedby", ids.helper)
  apply("aria-required", ids.required && el.getAttribute("role") !== "switch" ? "true" : undefined)
  if (owned.size) el.setAttribute(WIRED, [...owned].join(" "))
  else el.removeAttribute(WIRED)
}

type InputFrameAppearance = "default" | "success" | "danger"
type InputFrameLayout = "default" | "settings-horizontal"

type InputFrameProps = React.ComponentProps<"div"> & {
  /** Primary label text (Figma L3, fg-primary). */
  label?: React.ReactNode
  /** Show the fixed red required asterisk after the label. */
  required?: boolean
  /** Show a 12px info icon after the label group. */
  infoIcon?: boolean
  /** Secondary label line under the label (Figma "Sub Title", fg-secondary P3). */
  labelSubtitle?: React.ReactNode
  /** Right-aligned label on the top row (Figma "Right Label", L3). */
  topRightLabel?: React.ReactNode
  /** Left-aligned helper text on the bottom row (fg-secondary P3). */
  helperText?: React.ReactNode
  /** Right-aligned counter on the bottom row (e.g. "0/3", fg-secondary P3). */
  counter?: React.ReactNode
  /** Show a 1px bottom separator below the frame. */
  showBorder?: boolean
  appearance?: InputFrameAppearance
  disabled?: boolean
  /**
   * `default` stacks label above input. `settings-horizontal` places the label
   * beside the input column (Figma "Settings - Horizontal"). Figma draws that
   * layout ONLY with multiple inputs.
   */
  layout?: InputFrameLayout
  children?: React.ReactNode
}

function InputFrame({
  className,
  label,
  required = false,
  infoIcon = false,
  labelSubtitle,
  topRightLabel,
  helperText,
  counter,
  showBorder = false,
  appearance = "default",
  disabled = false,
  layout = "default",
  children,
  ...props
}: InputFrameProps) {
  const showTop = label != null || required || infoIcon || labelSubtitle != null || topRightLabel != null
  const showBottom = helperText != null || counter != null

  // Accessible-name wiring (see `wireControl` above).
  const uid = React.useId()
  const labelId = label != null ? `${uid}-label` : undefined
  const subtitleId = labelSubtitle != null ? `${uid}-subtitle` : undefined
  const helperId = helperText != null ? `${uid}-helper` : undefined
  const describedBy = [subtitleId, helperId].filter(Boolean).join(" ") || undefined
  const inputsRef = React.useRef<HTMLDivElement>(null)

  React.useLayoutEffect(() => {
    const slot = inputsRef.current
    if (!slot) return
    const wire = () => {
      for (const el of ownedControls(slot)) {
        wireControl(el, { label: labelId, helper: describedBy, required })
      }
    }
    wire()
    // Controls can mount/swap after the frame renders (async pickers, a
    // Combobox switching between trigger and input) — re-wire on DOM changes.
    // Only childList is observed, so our own attribute writes can't loop.
    const observer = new MutationObserver(wire)
    observer.observe(slot, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [labelId, describedBy, required])

  // Like a native <label>: clicking the label text focuses the first control.
  const focusControl = () => {
    const slot = inputsRef.current
    const el = slot && ownedControls(slot).find((c) => !c.matches(":disabled"))
    el?.focus()
  }

  const top = showTop && (
    <div className="input-frame__top flex w-full items-end gap-[var(--c3-style-spacing-4)]">
      <div className="input-frame__left-label flex min-w-0 flex-1 flex-col items-start justify-center gap-[var(--c3-style-spacing-4)]">
        <div className="input-frame__label-group flex items-center gap-[var(--c3-style-spacing-4)]">
          {label != null && (
            // engineering-ignore E1 -- mirrors a native <label> click (mouse only); keyboard users Tab to the control, which the label already names
            <span
              id={labelId}
              onClick={focusControl}
              className="input-frame__label flex items-center py-[var(--c3-style-spacing-2)] font-sans text-c3-regular-label-l3 whitespace-nowrap"
            >
              {label}
            </span>
          )}
          {required && (
            <span aria-hidden className="input-frame__required font-sans text-c3-regular-label-l3">*</span>
          )}
          {infoIcon && <Info aria-hidden className="input-frame__info size-3 shrink-0" />}
        </div>
        {labelSubtitle != null && (
          <span id={subtitleId} className="input-frame__subtitle w-full font-sans text-c3-regular-body-p3">
            {labelSubtitle}
          </span>
        )}
      </div>
      {topRightLabel != null && (
        <span className="input-frame__top-right flex items-center justify-end py-[var(--c3-style-spacing-2)] text-right font-sans text-c3-regular-label-l3 whitespace-nowrap">
          {topRightLabel}
        </span>
      )}
    </div>
  )

  const bottom = showBottom && (
    <div className="input-frame__bottom flex w-full items-center justify-between">
      {helperText != null ? (
        <span id={helperId} className="input-frame__helper flex-1 truncate font-sans text-c3-regular-body-p3">
          {helperText}
        </span>
      ) : (
        <span />
      )}
      {counter != null && (
        <span className="input-frame__counter font-sans text-c3-regular-body-p3">{counter}</span>
      )}
    </div>
  )

  const body = (
    <div className="input-frame__body flex w-full flex-col items-start gap-[var(--c3-style-spacing-8)]">
      <div
        ref={inputsRef}
        data-slot="input-frame-inputs"
        className="input-frame__inputs flex w-full items-center gap-[var(--c3-style-spacing-8)]"
      >
        {children}
      </div>
      {layout === "settings-horizontal" && bottom}
    </div>
  )

  return (
    <div
      data-slot="input-frame"
      data-appearance={appearance}
      data-layout={layout}
      data-disabled={disabled || undefined}
      className={cn(
        "input-frame",
        `input-frame--appearance-${appearance}`,
        `input-frame--layout-${layout}`,
        disabled && "input-frame--disabled",
        "flex w-72 items-start",
        layout === "settings-horizontal"
          ? "flex-row items-center gap-[var(--c3-style-spacing-8)]"
          : "flex-col gap-[var(--c3-style-spacing-8)]",
        className,
      )}
      {...props}
    >
      {top}
      {body}
      {layout === "default" && bottom}
      {showBorder && (
        <div className="input-frame__separator relative h-px w-full" aria-hidden />
      )}
    </div>
  )
}

export { InputFrame }
export type { InputFrameAppearance, InputFrameLayout }
