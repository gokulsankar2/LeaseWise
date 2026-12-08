import * as React from "react"
import { User } from "lucide-react"

import { cn } from "@/lib/utils"
import { Avatar } from "./avatar"
import { Header } from "./header"
import { NodeConnectorType } from "./node-connector"

/**
 * c3 Data Integration Node — a card-like node on a `Canvas type="node"` for data
 * modeling / pipeline graphs (Figma set "Data Integration Node" 46517-3490,
 * symbol Type=Default 46517:3491, C3-Ion-Library---9.x page "Node"; read 2026-10-14).
 *
 * Figma properties → code:
 *   Type (variant, only "Default")         → none (single variant)
 *   Header instance (Header sm (Card), Alignment=Header, Left Avatar, Right Actions)
 *     Avatar  Square · Icon · 32 (Lucide user) → `icon` (rendered in <Avatar size="md">)
 *     title "Container Title"                → `title`
 *     right actions (Ghost Icon Button neutral sm, Lucide ellipsis) → `actions`
 *   Node Labels#46531:26 (bool) + Labels#46531:4 (slot)     → `labels` (omit = off)
 *   Inputs & Outputs#46531:10 (bool) + Connectors#46519:0 (slot) → `ports` (omit = off)
 *   More Actions#46531:22 (bool) + more actions#46531:18 (slot)  → `footer` (omit = off)
 *   Clicked#46531:30 (bool)                → `selected`
 *   Hover#46531:35 (bool)                  → CSS :hover (no prop)
 *   Node - Connection dots#46534:0 (bool)  → `connectionDots`
 *
 * Geometry (read from 46517:3491):
 *   Frame 251 wide (FIXED), hugs height; padding 8; gap 8 (spacing-2); radius 8;
 *   1px CENTER stroke basic/border/border; fill basic/bg/primary. CSS draws the
 *   stroke as a 1px border inside the box, so padding is 8 − 1 = 7 to keep the
 *   content box at Figma's 235px (8px from the frame edge).
 *   Labels (46527:1561) — row, gap 4 (spacing-1), items-center.
 *   Connectors (46519:1234) — column, padding 2/4 (spacing-05 / spacing-1),
 *     radius 6, fill basic/bg/secondary. Rows: DataIntegrationNodePort.
 *   more actions (46531:2121) — row, gap 4, items-center.
 *   Selected Ring (46531:2743) — frame at −2 (255×172, radius 10) with a 2px
 *     OUTSIDE basic/border/accent stroke → outline 2px at offset 2 (inner radius
 *     8 + 2 = 10, matching the frame).
 *   Hover Bg (46531:2747) — basic/bg/hover overlay over the frame + Shadow/xl
 *     (shadow/primary) → `--c3-style-shadow-default-xl`. Figma draws the overlay
 *     at radius 6; code uses the node's radius 8 (APPROVED DEVIATION, user
 *     2026-10-14 — treated as a Figma slip).
 *   Connection dots (46533:5629 / 46534:1440) — ERD Node Prototype Expanded=False
 *     on each side edge: a Connector Type Default centered ON the frame edge,
 *     at mid-height; the right one is the 180° mirror.
 */

type DataIntegrationNodeProps = Omit<React.ComponentProps<"div">, "title" | "children"> & {
  /** Header title. Figma default text "Container Title". */
  title: React.ReactNode
  /**
   * The glyph inside the header's 32px square icon Avatar. Default `<User />`
   * (Lucide Icons/user, the Figma default). Pass `null` to drop the avatar.
   */
  icon?: React.ReactNode
  /** Header right actions — usually a Ghost Icon Button neutral `icon-sm` (Figma: ellipsis). */
  actions?: React.ReactNode
  /** Figma `Labels` slot — Soft Badges (secondary · md · square). Omit = Node Labels off. */
  labels?: React.ReactNode
  /** Figma `Connectors` slot — `DataIntegrationNodePort` rows. Omit = Inputs & Outputs off. */
  ports?: React.ReactNode
  /** Figma `more actions` slot — Ghost Buttons neutral `sm`. Omit = More Actions off. */
  footer?: React.ReactNode
  /** Figma `Clicked` — the 2px accent ring. Default `false`. */
  selected?: boolean
  /** Figma `Node - Connection dots` — a dot centered on each side edge. Default `false`. */
  connectionDots?: boolean
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function DataIntegrationNode({
  className,
  title,
  icon,
  actions,
  labels,
  ports,
  footer,
  selected = false,
  connectionDots = false,
  ...props
}: DataIntegrationNodeProps) {
  const avatarIcon = icon === undefined ? <User aria-hidden="true" /> : icon

  return (
    <div
      data-slot="data-integration-node"
      data-selected={selected || undefined}
      className={cn(
        "relative flex w-[251px] flex-col items-start justify-center gap-[var(--c3-style-spacing-8)]",
        "rounded-[var(--c3-style-border-radius-8)] border border-solid border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-primary)]",
        "p-[calc(var(--c3-style-spacing-8)-1px)]",
        // Hover (Figma Hover Bg): Shadow/xl on the node + a bg-hover overlay painted over the content.
        "hover:shadow-[var(--c3-style-shadow-default-xl)]",
        "after:pointer-events-none after:absolute after:-inset-px after:rounded-[inherit] after:bg-transparent hover:after:bg-[var(--c3-style-basic-bg-hover)]",
        // Clicked (Figma Selected Ring): 2px OUTSIDE stroke on a frame inset −2 → outline offset 2.
        selected &&
          "outline-2 outline-offset-2 outline-solid outline-[var(--c3-style-basic-border-accent)]",
        className,
      )}
      {...props}
    >
      <Header
        size="sm"
        alignment="header"
        title={title}
        avatar={
          avatarIcon === null ? undefined : (
            <Avatar type="icon" shape="rounded" size="md" icon={avatarIcon} />
          )
        }
        actions={actions}
      />

      {labels ? (
        <div
          data-slot="data-integration-node-labels"
          className="flex w-full items-center gap-[var(--c3-style-spacing-4)]"
        >
          {labels}
        </div>
      ) : null}

      {ports ? (
        <div
          data-slot="data-integration-node-ports"
          className="flex w-full flex-col items-start rounded-[var(--c3-style-border-radius-6)] bg-[var(--c3-style-basic-bg-secondary)] px-[var(--c3-style-spacing-4)] py-[var(--c3-style-spacing-2)]"
        >
          {ports}
        </div>
      ) : null}

      {footer ? (
        <div
          data-slot="data-integration-node-footer"
          className="flex w-full items-center gap-[var(--c3-style-spacing-4)]"
        >
          {footer}
        </div>
      ) : null}

      {connectionDots ? (
        // Covers the border box (−1px past the padding box) so each dot centres on
        // the frame edge. z-[1] keeps the dots above the hover overlay (Figma layer order).
        <span
          data-slot="data-integration-node-connection-dots"
          className="pointer-events-none absolute -inset-px z-[1]"
        >
          <NodeConnectorType
            data-port="node-input"
            className="pointer-events-auto absolute top-1/2 left-[-4px] -translate-y-1/2"
          />
          <NodeConnectorType
            data-port="node-output"
            direction="out"
            className="pointer-events-auto absolute top-1/2 right-[-4px] -translate-y-1/2"
          />
        </span>
      ) : null}
    </div>
  )
}

/**
 * One input/output row — Figma component "DI Nodes/Input Output" 46531-1733.
 *
 * Props Input#46531:8 / Output#46531:9 (bool, default true) → `input` / `output`
 * (omit = off). 2-column grid, gap 8, padding 4/0; each label C3 Regular/Label/L3,
 * basic/fg/primary, one line + ellipsis; output right-aligned. Each side carries an
 * "ERD Node Prototype" Expanded=True wrapper (left/right −8, 20 wide) holding a
 * Connector Type at −8 → the 8px dot sits 16px outside the row, i.e. centered on the
 * node's frame edge (8 node padding + 4 Connectors padding + 4 half-dot).
 */
type DataIntegrationNodePortProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Input label (left) + its handle. Figma default text "input". Omit = Input off. */
  input?: React.ReactNode
  /** Output label (right) + its handle. Figma default text "output". Omit = Output off. */
  output?: React.ReactNode
  /** Override the input handle. Default `<NodeConnectorType />` (Default dot). */
  inputHandle?: React.ReactNode
  /** Override the output handle. Default `<NodeConnectorType direction="out" />`. */
  outputHandle?: React.ReactNode
}

const PORT_LABEL =
  "min-w-0 self-start truncate text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-primary)]"

function DataIntegrationNodePort({
  className,
  input,
  output,
  inputHandle,
  outputHandle,
  ...props
}: DataIntegrationNodePortProps) {
  const hasInput = input !== undefined && input !== null && input !== false
  const hasOutput = output !== undefined && output !== null && output !== false

  return (
    <div
      data-slot="data-integration-node-port"
      className={cn(
        "relative grid w-full grid-cols-2 gap-[var(--c3-style-spacing-8)] py-[var(--c3-style-spacing-4)]",
        className,
      )}
      {...props}
    >
      {hasInput ? (
        <>
          <span data-slot="data-integration-node-port-input" className={cn(PORT_LABEL, "col-1 row-1")}>
            {input}
          </span>
          <span
            data-port="input"
            className="absolute top-1/2 left-[-16px] inline-flex -translate-y-1/2"
          >
            {inputHandle ?? <NodeConnectorType />}
          </span>
        </>
      ) : null}
      {hasOutput ? (
        <>
          <span
            data-slot="data-integration-node-port-output"
            className={cn(PORT_LABEL, "col-2 row-1 text-right")}
          >
            {output}
          </span>
          <span
            data-port="output"
            className="absolute top-1/2 right-[-16px] inline-flex -translate-y-1/2"
          >
            {outputHandle ?? <NodeConnectorType direction="out" />}
          </span>
        </>
      ) : null}
    </div>
  )
}

export { DataIntegrationNode, DataIntegrationNodePort }
export type { DataIntegrationNodeProps, DataIntegrationNodePortProps }
