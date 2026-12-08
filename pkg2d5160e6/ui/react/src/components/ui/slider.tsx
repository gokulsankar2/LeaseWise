import * as React from "react"
import { Slider as SliderPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { TextInput } from "./text-input"
import "./slider.scss"

/* =============================================================================
   c3 Slider — wraps Radix `Slider`. One thumb (drag a single value) or two
   (drag a range — pass a 2-item `value`/`defaultValue`). Ticks are computed
   from `min`/`max`/`tickCount`, matching the Figma "Show All" (dot + number),
   "Dot Only" (dot, no number), and "No Label" (neither) variants. An editable
   value box renders per thumb by default — reuses the existing <TextInput>.

   Figma: 45161-892 (component set) + 45161-1020 (tick). The thumb hover/focus
   ring is a code-added affordance — Figma's state axis is only Default/Disabled
   (approved deviation, see figma-parity/components/slider.json).
   ============================================================================= */

type SliderSize = "sm" | "md" | "lg"
type SliderTickLabel = "showAll" | "dotOnly" | "none"

// Matches Progress's track-thickness scale (Figma nodes share the same meter idiom).
const TRACK_HEIGHT: Record<SliderSize, string> = {
  sm: "h-1.5", // 6px
  md: "h-2", //   8px
  lg: "h-3", //  12px
}

// Tick row ("Numbers" slot) horizontal padding, read per size from Figma:
// sm 45161:1017 = spacing-0, md 45164:2038 = 1px (t--spacing-px — no role
// token exists for 1px), lg 45164:2453 = spacing-05 (2px). Each tick column is
// 6px wide and the row is justify-between, so the end tick CENTERS sit
// 3 / 4 / 5px in from the track ends (not on the track edges).
const TICK_ROW_PADDING: Record<SliderSize, string> = {
  sm: "px-[var(--c3-style-spacing-0)]",
  md: "px-px",
  lg: "px-[var(--c3-style-spacing-2)]",
}

// Pull the number out of typed text that may still carry the formatter's
// prefix/suffix/grouping ("42%", "$1,200", "3.5 kg"), since the box shows
// formatValue(value) and people edit that text in place.
function parseSliderDraft(text: string): number {
  const match = text.replace(/,/g, "").match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i)
  return match ? Number(match[0]) : NaN
}

// Local draft text, decoupled from the (reformatted) numeric value so typing
// isn't fought by a re-render mid-edit. Commits on blur / Enter, matching a
// plain number field rather than mirroring every keystroke into the slider.
function SliderValueBox({
  value,
  onCommit,
  formatValue,
  size,
  disabled,
  "aria-label": ariaLabel,
}: {
  value: number
  /** Applies the typed number and returns the value actually committed (clamped + snapped). */
  onCommit: (next: number) => number
  formatValue: (value: number) => string
  size: SliderSize
  disabled?: boolean
  "aria-label": string
}) {
  const [draft, setDraft] = React.useState(formatValue(value))
  const focused = React.useRef(false)

  React.useEffect(() => {
    if (!focused.current) setDraft(formatValue(value))
  }, [value, formatValue])

  const commit = () => {
    const parsed = parseSliderDraft(draft.trim())
    // Always show what the thumb actually landed on: an unparseable, clamped,
    // or off-step entry would otherwise linger when `value` does not change.
    setDraft(formatValue(Number.isNaN(parsed) ? value : onCommit(parsed)))
  }

  return (
    <TextInput
      size={size}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={() => {
        focused.current = true
      }}
      onBlur={() => {
        focused.current = false
        commit()
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit()
      }}
      disabled={disabled}
      className="slider-wrapper__value w-16 shrink-0 text-center"
      aria-label={ariaLabel}
    />
  )
}

type SliderProps = Omit<React.ComponentProps<typeof SliderPrimitive.Root>, "asChild"> & {
  size?: SliderSize
  tickLabel?: SliderTickLabel
  tickCount?: number
  showValue?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  formatValue?: (value: number) => string
  /**
   * Accessible name for the thumb(s). Single: the thumb's name (default
   * "Value"). Range: prefixes "Minimum" / "Maximum" (default "Minimum value" /
   * "Maximum value" — the same names as the value boxes).
   */
  "aria-label"?: string
}

const defaultFormatValue = (value: number) => String(value)

function Slider({
  className,
  size = "md",
  tickLabel = "showAll",
  tickCount = 5,
  showValue = true,
  leftIcon,
  rightIcon,
  formatValue = defaultFormatValue,
  min = 0,
  max = 100,
  step = 1,
  value,
  defaultValue,
  onValueChange,
  disabled,
  "aria-label": ariaLabel,
  ...props
}: SliderProps) {
  const initial = value ?? defaultValue ?? [min]
  const [internal, setInternal] = React.useState<number[]>(initial)
  const current = value ?? internal
  const isRange = current.length > 1

  const commit = (next: number[]) => {
    if (value === undefined) setInternal(next)
    onValueChange?.(next)
  }

  const setThumb = (index: number, raw: number) => {
    // Same constraints as dragging: snap to `step` from `min`, then clamp. The
    // toFixed trims float noise (0.1 + 0.2) to the step's precision.
    const decimals = (String(step).split(".")[1] ?? "").length
    const snapped = Number((min + Math.round((raw - min) / step) * step).toFixed(decimals))
    const clamped = Math.min(max, Math.max(min, snapped))
    const next = [...current]
    if (isRange) {
      next[index] = index === 0 ? Math.min(clamped, next[1]) : Math.max(clamped, next[0])
    } else {
      next[index] = clamped
    }
    commit(next)
    return next[index]
  }

  const ticks = tickLabel === "none"
    ? []
    : Array.from({ length: tickCount }, (_, i) => min + (i * (max - min)) / (tickCount - 1))

  return (
    <div
      data-slot="slider-wrapper"
      data-size={size}
      data-disabled={disabled || undefined}
      className={cn("slider-wrapper flex items-center gap-3", className)}
    >
      {/* Figma Double (45164:2081): the MIN value box leads the row, before the
          left icon. Figma Single (45164:2033) has no leading box. */}
      {showValue && isRange && (
        <SliderValueBox
          value={current[0]}
          onCommit={(n) => setThumb(0, n)}
          formatValue={formatValue}
          size={size}
          disabled={disabled}
          aria-label="Minimum value"
        />
      )}

      {leftIcon != null && (
        <span className="slider-wrapper__icon inline-flex shrink-0 items-center [&_svg]:size-4">
          {leftIcon}
        </span>
      )}

      <div className="slider-wrapper__control flex min-w-0 flex-1 flex-col">
        {/* Figma "Slider" frame: a 16px band (thumb height) with the track
            vertically centered in it — track center at y=8 for every size
            (sm 5+3, md 4+4, lg 2+6; nodes 45161:1016 / 45164:2037 / 45164:2452). */}
        <SliderPrimitive.Root
          data-slot="slider"
          data-size={size}
          min={min}
          max={max}
          step={step}
          value={current}
          onValueChange={commit}
          disabled={disabled}
          className="slider relative flex h-4 w-full touch-none items-center select-none"
          {...props}
        >
          <SliderPrimitive.Track
            className={cn(
              "slider__track relative w-full grow rounded-[var(--c3-style-border-radius-rounded)] bg-[var(--c3-style-basic-bg-neutral)]",
              TRACK_HEIGHT[size],
            )}
          >
            {/* Tick dots sit ON the track, centered on its centerline (Dot frame
                6x16 at y=0, 2px dot at y=7 → center y=8 = track center; tick
                45161:1020). Painted above the track but below the range/thumb,
                matching Figma's layer order (Slider path → Numbers → Mover). */}
            {ticks.length > 0 && (
              <div
                className={cn(
                  "slider__ticks pointer-events-none absolute inset-0 flex items-center justify-between",
                  TICK_ROW_PADDING[size],
                )}
                aria-hidden="true"
              >
                {ticks.map((_, i) => (
                  <span key={i} className="slider__tick flex w-1.5 shrink-0 justify-center">
                    <span className="slider__tick-dot block size-0.5 rounded-full bg-[var(--c3-style-basic-fg-secondary)]" />
                  </span>
                ))}
              </div>
            )}
            <SliderPrimitive.Range className="slider__range absolute h-full rounded-[var(--c3-style-border-radius-rounded)] bg-[var(--c3-style-basic-fg-accent)]" />
          </SliderPrimitive.Track>
          {current.map((_, i) => (
            <SliderPrimitive.Thumb
              key={i}
              // role="slider" needs a name; the Root is a plain span, so the
              // label goes on each thumb, not the Root.
              aria-label={
                isRange
                  ? `${ariaLabel ? `${ariaLabel} ` : ""}${i === 0 ? "Minimum" : "Maximum"}${ariaLabel ? "" : " value"}`
                  : (ariaLabel ?? "Value")
              }
              className="slider__thumb block rounded-full"
            />
          ))}
        </SliderPrimitive.Root>

        {/* Numbers: 2px below the 16px dot band (gap spacing-05, label at y=18),
            each centered under its 6px tick column — same padding + justify-between
            as the dot row so labels line up with the dots exactly. */}
        {tickLabel === "showAll" && ticks.length > 0 && (
          <div
            className={cn(
              "slider__tick-labels mt-[var(--c3-style-spacing-2)] flex w-full justify-between",
              TICK_ROW_PADDING[size],
            )}
            aria-hidden="true"
          >
            {ticks.map((tickValue, i) => (
              <span key={i} className="flex w-1.5 shrink-0 justify-center">
                <span className="slider__tick-label text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-secondary)]">
                  {formatValue(tickValue)}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      {rightIcon != null && (
        <span className="slider-wrapper__icon inline-flex shrink-0 items-center [&_svg]:size-4">
          {rightIcon}
        </span>
      )}

      {/* Trailing value box: the single value (Single 45164:2033, x=336 — after
          the slider) or the MAX of a range (Double 45164:2081). */}
      {showValue && (
        <SliderValueBox
          value={isRange ? current[1] : current[0]}
          onCommit={(n) => setThumb(isRange ? 1 : 0, n)}
          formatValue={formatValue}
          size={size}
          disabled={disabled}
          aria-label={isRange ? "Maximum value" : "Value"}
        />
      )}
    </div>
  )
}

export { Slider }
export type { SliderProps, SliderSize, SliderTickLabel }
