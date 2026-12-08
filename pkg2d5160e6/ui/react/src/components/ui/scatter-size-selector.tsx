import { useId, useRef, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"

import { useControllableState } from "@/lib/use-controllable-state"
import { cn } from "@/lib/utils"

/* =============================================================================
   ScatterSizeSelector — Figma `_sizeSelector` (43930:15172), the bubble-size
   range filter a Scatter Plot Chart shows when its `size selector` boolean is on
   (43930:14715). Variants `version=idle` (43930:15173, full range) and
   `version=partial` (43930:15187, a narrowed range) are value states, not a
   prop: they fall out of `value`. Boolean `Show Labels` → `showLabels`;
   text `text` → `title`.

   Geometry (read from the nodes, px):
     row        — title + control, gap space05 16, items-center.
     title      — C3 Regular/Label/L3 (500 12/12) basic/fg/primary.
     control    — 92×41 frame; rail 80×24 at (5, 2).
     rail       — a wedge (thin at the low end, full height at the high end):
                  basic/bg/input fill, radius 2; the selected span is filled
                  opacity/accent/30, clipped to the wedge.
     handles    — 4px wide, basic/fg/inverse fill + 1px OUTSIDE basic/fg/accent
                  stroke, radius 4. Each grows with the wedge: bottom 2px below
                  the rail (y 28), top ~3px above the wedge's top edge (idle low
                  handle y 12 h 16, idle high y 0 h 28, partial high y 5 h 23).
                  Low handle sits inside the selection at its start, high handle
                  at its end (idle: rail x 0–4 and 76–80).
     labels     — `Show Labels`: C3 Regular/Body/P3 (400 12/16) basic/fg/primary,
                  centered under each handle.
   ============================================================================= */

const RAIL_W = 80
const RAIL_H = 24
const RAIL_X = 5
const RAIL_Y = 2
const HANDLE_W = 4
const HANDLE_BOTTOM = 28
/** The wedge's top edge, in rail coords (`blue slider` mask path: M80 24H0V13.0909L80 0). */
const WEDGE_TOP_LEFT = 13.0909
const wedgeTop = (x: number) => WEDGE_TOP_LEFT * (1 - x / RAIL_W)
/** Handle top (control coords) at a rail x — calibrated to the three drawn handles. */
const handleTop = (centerX: number) => Math.max(0, Math.round(RAIL_Y + wedgeTop(centerX) - 2.76))
/** The wedge outline (`slider background`, 43930:15176) — rounded corners included. */
const WEDGE_PATH =
  "M78 24H2C0.895431 24 0 23.1046 0 22V14.7902C0 13.8103 0.709974 12.9747 1.67702 12.8165L77.677 0.380124C78.8943 0.180929 80 1.12038 80 2.35387V12V22C80 23.1046 79.1046 24 78 24Z"

type Range = [number, number]

const defaultFormat = (v: number) => String(Math.round(v))

export interface ScatterSizeSelectorProps
  extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "title"> {
  /** Figma `text`. Default "Size selector title". */
  title?: ReactNode
  /** The size extent the rail spans (size units). */
  min: number
  max: number
  /** Keyboard step. Default 1% of the extent. */
  step?: number
  /** Controlled `[low, high]`. */
  value?: Range
  /** Uncontrolled initial range. Default `[min, max]` (Figma `version=idle`). */
  defaultValue?: Range
  onValueChange?: (value: Range) => void
  /** Figma `Show Labels` — the value under each handle. Default false. */
  showLabels?: boolean
  formatValue?: (value: number) => string
}

export function ScatterSizeSelector({
  title = "Size selector title",
  min,
  max,
  step,
  value: valueProp,
  defaultValue,
  onValueChange,
  showLabels = false,
  formatValue = defaultFormat,
  className,
  "aria-label": ariaLabel,
  ...props
}: ScatterSizeSelectorProps) {
  const [value, setValue] = useControllableState<Range>(valueProp, defaultValue ?? [min, max], onValueChange)
  const railRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<0 | 1 | null>(null)

  const span = max - min || 1
  const keyStep = step ?? span / 100
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  const [lo, hi] = [clamp(Math.min(value[0], value[1])), clamp(Math.max(value[0], value[1]))]
  const toX = (v: number) => ((v - min) / span) * RAIL_W
  const loX = toX(lo)
  const hiX = toX(hi)

  const set = (index: 0 | 1, v: number) => {
    const next: Range = index === 0 ? [Math.min(clamp(v), hi), hi] : [lo, Math.max(clamp(v), lo)]
    if (next[0] !== lo || next[1] !== hi) setValue(next)
  }

  const valueAt = (clientX: number) => {
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect || !rect.width) return lo
    return min + ((clientX - rect.left) / rect.width) * span
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const v = valueAt(e.clientX)
    const index: 0 | 1 = Math.abs(v - lo) <= Math.abs(v - hi) && !(v > hi) ? 0 : 1
    dragRef.current = index
    e.currentTarget.setPointerCapture(e.pointerId)
    set(index, v)
    const handle = e.currentTarget.querySelectorAll<HTMLElement>("[role=slider]")[index]
    handle?.focus()
    e.preventDefault()
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current == null) return
    set(dragRef.current, valueAt(e.clientX))
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    dragRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }

  const onKeyDown = (index: 0 | 1) => (e: KeyboardEvent<HTMLDivElement>) => {
    const current = index === 0 ? lo : hi
    const big = keyStep * 10
    const next =
      e.key === "ArrowLeft" || e.key === "ArrowDown"
        ? current - keyStep
        : e.key === "ArrowRight" || e.key === "ArrowUp"
          ? current + keyStep
          : e.key === "PageDown"
            ? current - big
            : e.key === "PageUp"
              ? current + big
              : e.key === "Home"
                ? min
                : e.key === "End"
                  ? max
                  : null
    if (next == null) return
    e.preventDefault()
    set(index, next)
  }

  // Handle boxes (rail coords): low inside the selection at its start, high at its end.
  const handles = [
    { index: 0 as const, x: Math.min(loX, RAIL_W - HANDLE_W), v: lo, label: "Minimum" },
    { index: 1 as const, x: Math.max(hiX - HANDLE_W, 0), v: hi, label: "Maximum" },
  ]

  const clipId = `scatter-size-wedge-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`

  return (
    <div
      data-slot="scatter-size-selector"
      data-version={lo <= min && hi >= max ? "idle" : "partial"}
      className={cn("flex items-center gap-[var(--c3-style-spacing-16)]", className)}
      {...props}
    >
      <span
        data-slot="scatter-size-selector-title"
        className="whitespace-nowrap text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-primary)]"
      >
        {title}
      </span>
      <div
        data-slot="scatter-size-selector-control"
        className="relative h-[41px] w-[92px] shrink-0 touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          ref={railRef}
          data-slot="scatter-size-selector-rail"
          className="absolute"
          style={{ left: RAIL_X, top: RAIL_Y, width: RAIL_W, height: RAIL_H }}
        >
          <svg width={RAIL_W} height={RAIL_H} viewBox={`0 0 ${RAIL_W} ${RAIL_H}`} className="block" aria-hidden>
            <defs>
              <clipPath id={clipId}>
                <path d={WEDGE_PATH} />
              </clipPath>
            </defs>
            <path d={WEDGE_PATH} fill="var(--c3-style-basic-bg-input)" />
            <rect
              data-slot="scatter-size-selector-range"
              clipPath={`url(#${clipId})`}
              x={loX}
              y={0}
              width={Math.max(0, hiX - loX)}
              height={RAIL_H}
              fill="var(--c3-style-opacity-accent-30)"
            />
          </svg>
        </div>
        {handles.map((h) => {
          const top = handleTop(h.x + HANDLE_W / 2)
          return (
            <div
              key={h.index}
              data-slot="scatter-size-selector-handle"
              className="absolute flex flex-col items-center"
              style={{ left: RAIL_X + h.x, top, width: HANDLE_W }}
            >
              <div
                role="slider"
                tabIndex={0}
                aria-label={ariaLabel ? `${ariaLabel} ${h.label}` : `${h.label} size`}
                aria-valuemin={min}
                aria-valuemax={max}
                aria-valuenow={h.v}
                aria-valuetext={formatValue(h.v)}
                aria-orientation="horizontal"
                onKeyDown={onKeyDown(h.index)}
                // 1px OUTSIDE stroke: the box is the 4px handle + 1px each side
                // (centered over the 4px column by items-center; -1px top).
                className="box-content shrink-0 cursor-grab rounded-[var(--c3-style-border-radius-4)] border border-[var(--c3-style-basic-fg-accent)] bg-[var(--c3-style-basic-fg-inverse)] outline-none focus-visible:shadow-[var(--c3-style-shadow-ring-accent)] active:cursor-grabbing"
                style={{ width: HANDLE_W, height: HANDLE_BOTTOM - top, marginTop: -1 }}
              />
              {showLabels && (
                <span
                  data-slot="scatter-size-selector-label"
                  className="whitespace-nowrap text-center text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-primary)]"
                >
                  {formatValue(h.v)}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
