import * as React from "react"
import { cva } from "class-variance-authority"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * c3 Node Connector + Node Connector Type — the connection handles drawn on a
 * canvas node (C3-Ion-Library---9.x, page "Node", section "Hidden Components").
 *
 * NodeConnector — Figma set "Connector" 46095-314 (read 2026-10-14).
 *   Axis State {Default 46095:315, Red 46095:317, Green 46095:319, Select 46095:321}.
 *   Non-variant prop: Show icon#60:0 (boolean, default false) → a 4px
 *   Lucide Icons/check, basic/fg/primary.
 *   Geometry: 8×8 frame, rounded (9999), 1px INSIDE stroke, clips content.
 *     Default — fill basic/bg/primary, stroke basic/border/border
 *     Red     — fill basic/bg/danger,  stroke basic/border/danger
 *     Green   — fill basic/bg/success, stroke basic/border/success
 *     Select  — fill basic/bg/primary, stroke basic/border/neutral
 *
 * NodeConnectorType — Figma set "Connector Type" 46095-323 (read 2026-10-14).
 *   Axis "Property 1" {Default 46095:324, One 46095:327, Many 46095:330,
 *   Variant3 46095:333} → `type` (the ERD cardinality marker beside the dot).
 *   8px-wide frame, dot on the right (justify-end); the marker hangs LEFT of the
 *   frame, outside it. Every marker stroke is 1px basic/border/neutral.
 *     Default  — the dot only (its Line layer is hidden).
 *     One      — 8px vertical bar, 4px left of the dot (gap spacing-1) → x −4.
 *     Many     — crow's foot, 3×8 box 2px left of the dot (gap spacing-05) →
 *                x −5…−2; path (3,0)→(0,4.07)→(3,8) in the box.
 *     Variant3 — the One bar + an 8px horizontal line at the dot's mid-height
 *                (y 4) running x −6…2 (its right end sits under the dot).
 *   Name kept as Figma's literal "Variant3" (user decision 2026-10-14) until
 *   design gives it a meaning-based name.
 *
 *   `direction="out"` mirrors the marker to the right of the dot. Figma reaches
 *   the output side by rotating the "ERD Node Prototype" wrapper 180° (instances
 *   46531:1722 / 46534:1440); every marker is vertically symmetric, so a mirror
 *   is the same picture — and it keeps the optional check glyph upright.
 *
 * "ERD Node Prototype" 46095-337 (Expanded? True 46095:338 / False 46095:341) is
 * only a positioning wrapper (it offsets the Connector Type by −8 / −4px) — its
 * geometry is folded into the consumers (DataIntegrationNodePort, the node's
 * connection dots), not exported.
 */

type NodeConnectorState = "default" | "red" | "green" | "select"
type NodeConnectorTypeValue = "default" | "one" | "many" | "variant3"
type NodeConnectorDirection = "in" | "out"

const nodeConnectorVariants = cva(
  // 8×8, fully round, 1px INSIDE stroke (CSS border on a border-box = inside), clips.
  "relative inline-flex size-2 shrink-0 items-center justify-center overflow-clip rounded-[var(--c3-style-border-radius-rounded)] border border-solid",
  {
    variants: {
      state: {
        default:
          "border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-primary)]",
        red: "border-[var(--c3-style-basic-border-danger)] bg-[var(--c3-style-basic-bg-danger)]",
        green:
          "border-[var(--c3-style-basic-border-success)] bg-[var(--c3-style-basic-bg-success)]",
        select:
          "border-[var(--c3-style-basic-border-neutral)] bg-[var(--c3-style-basic-bg-primary)]",
      },
    },
    defaultVariants: { state: "default" },
  },
)

type NodeConnectorProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** Figma `State`. Default `"default"`. */
  state?: NodeConnectorState
  /** Figma `Show icon` — a 4px check inside the dot. Default `false`. */
  showIcon?: boolean
}

// React 19: ref flows through React.ComponentProps<"span"> + spread — no forwardRef.
function NodeConnector({ className, state = "default", showIcon = false, ...props }: NodeConnectorProps) {
  return (
    <span
      data-slot="node-connector"
      data-state={state}
      className={cn(nodeConnectorVariants({ state }), className)}
      {...props}
    >
      {showIcon ? (
        <Check
          aria-hidden="true"
          className="size-1 shrink-0 text-[var(--c3-style-basic-fg-primary)]"
        />
      ) : null}
    </span>
  )
}

/**
 * Marker strokes in an 8×8 box placed at x −6…2 relative to the dot's left edge
 * (so svg x = frame x + 6). Values read from 46095-323 — see the file header.
 */
const MARKER_PATHS: Record<Exclude<NodeConnectorTypeValue, "default">, string> = {
  one: "M2 0V8",
  many: "M4 0L1 4.07L4 8",
  variant3: "M2 0V8M0 4H8",
}

type NodeConnectorTypeProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** Figma `Property 1`. Default `"default"` (dot only). */
  type?: NodeConnectorTypeValue
  /**
   * Which side the marker hangs on. `"in"` (default) = left of the dot, as Figma
   * draws the set; `"out"` = mirrored to the right (an output handle).
   */
  direction?: NodeConnectorDirection
  /** The dot's Figma `State`. Default `"default"`. */
  state?: NodeConnectorState
  /** The dot's Figma `Show icon`. Default `false`. */
  showIcon?: boolean
}

function NodeConnectorType({
  className,
  type = "default",
  direction = "in",
  state = "default",
  showIcon = false,
  ...props
}: NodeConnectorTypeProps) {
  const isOut = direction === "out"
  return (
    <span
      data-slot="node-connector-type"
      data-type={type}
      data-direction={direction}
      className={cn("relative inline-flex w-2 shrink-0 items-center", className)}
      {...props}
    >
      {type !== "default" ? (
        <svg
          aria-hidden="true"
          data-slot="node-connector-marker"
          viewBox="0 0 8 8"
          fill="none"
          className={cn(
            "pointer-events-none absolute top-0 size-2 overflow-visible text-[var(--c3-style-basic-border-neutral)]",
            isOut ? "right-[-6px] -scale-x-100" : "left-[-6px]",
          )}
        >
          <path d={MARKER_PATHS[type]} stroke="currentColor" strokeWidth={1} />
        </svg>
      ) : null}
      {/* Dot after the marker: both positioned, so the dot paints over the
          Variant3 line's right end (Figma layer order). */}
      <NodeConnector state={state} showIcon={showIcon} />
    </span>
  )
}

export { NodeConnector, NodeConnectorType }
export type {
  NodeConnectorProps,
  NodeConnectorTypeProps,
  NodeConnectorState,
  NodeConnectorTypeValue,
  NodeConnectorDirection,
}
