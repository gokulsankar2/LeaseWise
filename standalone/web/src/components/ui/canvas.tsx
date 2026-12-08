import * as React from "react"
import { cva } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import { EmptyState } from "./empty-state"

/**
 * c3 Canvas — Figma component set 45412-105006 ("Canvas").
 *
 * The full-bleed surface a map, node graph, or 3-D viewer renders into, with two
 * overlay slots for FloatingPanels. Ion owns the CHROME only; the rendering
 * engine (Leaflet / MapLibre, React Flow, three.js, …) goes in `children`.
 *
 * Figma axes: Type {Node, Map, 3D Viewer, Error State} × Content Width
 * {Full-Width, Contained} — all 8 combinations exist:
 *   Node       Full 45412:11144  · Contained 45413:105863
 *   Map        Full 45412:105007 · Contained 45413:105868
 *   3D Viewer  Full 45645:5597   · Contained 45645:5602
 *   Error      Full 48638:93751  · Contained 48638:94312
 *
 * Read from every variant:
 *   - fill `basic/bg/secondary` (#f5f5f5), clips content.
 *   - Contained adds radius `border radius/4` + 1px INSIDE stroke
 *     `basic/border/border` (#e5e5e5). Full-Width has neither.
 *   - Node draws a Dot Grid (2px dots, 24px pitch, `basic/bg/neutral` #d4d4d4,
 *     anchored so a dot sits on the canvas centre — Figma constraint CENTER).
 *     Map / 3D Viewer draw only the fill; their map / model artwork is
 *     placeholder Canvas Content.
 *   - `Canvas Content` slot fills the frame (STRETCH × STRETCH).
 *   - `Top Controls` slot: inset 16 (top/left/right), row, SPACE_BETWEEN, items top.
 *   - `Bottom Controls` slot: inset 16 (bottom/left/right), row, SPACE_BETWEEN, items bottom.
 *   - Error State: no slots — the shipped EmptyState (Alignment=Center,
 *     Size=lg - Pages, 400px wide) centred; copy "404 - Not Found" /
 *     "The requested URL was not found on this server." + Solid "Primary" /
 *     Ghost "Tertiary" (same instance + copy as Document Viewer's error state).
 *
 * Interactions are the engine's job, but every canvas page follows ONE model —
 * select / deselect / double-click to centre, pan + zoom with a zoom focus, a
 * view pinned top-left (the side panel never moves content), a dot grid that
 * moves with the view, draggable nodes, edge tones. Full spec: canvas.md →
 * "Interactions"; reference engines: src/templates/CanvasPage/ (LeafletMap,
 * PipelineGraph).
 */

type CanvasType = "node" | "map" | "3d-viewer" | "error"
type CanvasContentWidth = "full-width" | "contained"

const DEFAULT_ERROR_TITLE = "404 - Not Found"
const DEFAULT_ERROR_SUBTITLE = "The requested URL was not found on this server."

const canvasVariants = cva(
  // `isolate` makes the canvas its own stacking context, so an engine's internal
  // z-indexes (Leaflet panes reach ~800) can't escape and outrank page chrome.
  "relative isolate h-full min-h-0 w-full min-w-0 overflow-hidden bg-[var(--c3-style-basic-bg-secondary)]",
  {
    variants: {
      contentWidth: {
        "full-width": "",
        // Figma stroke is INSIDE (adds no layout) → inset outline. Painted last in
        // the canvas's stacking context, so it stays on top of engine content.
        contained:
          "rounded-[var(--c3-style-border-radius-4)] outline outline-1 -outline-offset-1 outline-[var(--c3-style-basic-border-border)]",
      },
      type: {
        // Dot Grid: 2px dot (radius 1) centred in a 24px tile; background-position
        // center puts a tile centre — i.e. a dot — on the canvas centre.
        node: "bg-[radial-gradient(circle,var(--c3-style-basic-bg-neutral)_1px,transparent_1px)] bg-[length:24px_24px] bg-center",
        map: "",
        "3d-viewer": "",
        error: "flex items-center justify-center",
      },
    },
    defaultVariants: { contentWidth: "full-width", type: "node" },
  },
)

// Overlay slot rows. pointer-events pass through the empty space between panels
// so the engine underneath stays pannable; the panels themselves stay interactive.
const CONTROLS =
  "pointer-events-none absolute inset-x-[var(--c3-style-spacing-16)] z-10 flex justify-between *:pointer-events-auto"

type CanvasProps = React.ComponentProps<"div"> & {
  /** Figma `Type`. Default `"node"` (the Figma default). `node` draws the dot grid;
   *  `map` / `3d-viewer` draw only the fill (the engine supplies the picture);
   *  `error` replaces everything with the error EmptyState. */
  type?: CanvasType
  /** Figma `Content Width`. Default `"full-width"`. `contained` adds a 4px radius
   *  and a 1px inside border. */
  contentWidth?: CanvasContentWidth
  /** Figma `Top Controls` slot — FloatingPanels, spaced apart (first left, last right). */
  topControls?: React.ReactNode
  /** Figma `Bottom Controls` slot — FloatingPanels, spaced apart, bottom-aligned. */
  bottomControls?: React.ReactNode
  /** `error` only — EmptyState title. Default "404 - Not Found" (Figma copy). */
  errorTitle?: React.ReactNode
  /** `error` only — EmptyState subtitle. Default "The requested URL was not found on this server." */
  errorSubtitle?: React.ReactNode
  /** `error` only — EmptyState actions. Default Solid accent "Primary" + Ghost "Tertiary"
   *  (Figma copy); pass `null` for none. */
  errorActions?: React.ReactNode
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function Canvas({
  type = "node",
  contentWidth = "full-width",
  topControls,
  bottomControls,
  errorTitle = DEFAULT_ERROR_TITLE,
  errorSubtitle = DEFAULT_ERROR_SUBTITLE,
  errorActions,
  className,
  children,
  ...props
}: CanvasProps) {
  const isError = type === "error"

  const defaultErrorActions = (
    <>
      <Button variant="solid" appearance="accent">Primary</Button>
      <Button variant="ghost" appearance="neutral">Tertiary</Button>
    </>
  )

  return (
    <div
      data-slot="canvas"
      data-type={type}
      data-content-width={contentWidth}
      className={cn(canvasVariants({ type, contentWidth }), className)}
      {...props}
    >
      {isError ? (
        <EmptyState
          data-slot="canvas-error"
          alignment="center"
          size="lg"
          className="w-[400px] max-w-full shrink-0"
          title={errorTitle}
          subtitle={errorSubtitle}
          actions={errorActions === undefined ? defaultErrorActions : errorActions}
        />
      ) : (
        <>
          {/* Figma `Canvas Content` slot — fills the frame. `isolate` traps the
              engine's own z-indexes here, below the z-10 control rows. */}
          <div data-slot="canvas-content" className="absolute inset-0 isolate">
            {children}
          </div>
          {topControls ? (
            <div
              data-slot="canvas-top-controls"
              className={cn(CONTROLS, "top-[var(--c3-style-spacing-16)] items-start")}
            >
              {topControls}
            </div>
          ) : null}
          {bottomControls ? (
            <div
              data-slot="canvas-bottom-controls"
              className={cn(CONTROLS, "bottom-[var(--c3-style-spacing-16)] items-end")}
            >
              {bottomControls}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

export { Canvas }
export type { CanvasProps, CanvasType, CanvasContentWidth }
