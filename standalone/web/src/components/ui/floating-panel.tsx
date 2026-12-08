import * as React from "react"

import { cn } from "@/lib/utils"
import { Separator } from "./separator"

/**
 * c3 FloatingPanel — Figma component set 46463-81171 ("Floating Panel").
 *
 * An elevated toolbar card that floats over a canvas (map, node graph, 3-D
 * viewer). The Canvas component (45412-105006) places these in its Top Controls /
 * Bottom Controls slots. It is NOT `ActionBar` (the page's full-width sticky bar
 * with a bottom hairline) — FloatingPanel is a detached, rounded, shadowed card.
 *
 * Figma axes: Type {Full Tool Bar, Small Toolbar, Small Toolbar - Horizontal,
 * Small Toolbar - Vertical} × Contains Title {No, Yes}. Only 5 combinations exist:
 *   Full Tool Bar              / Title=No  (45411:6697)  → type="full"
 *   Full Tool Bar              / Title=Yes (45411:6745)  → type="full"  + title
 *   Small Toolbar              / Title=Yes (46463:81172) → type="small" + title
 *   Small Toolbar - Horizontal / Title=No  (46463:81262) → type="small"
 *   Small Toolbar - Vertical   / Title=No  (46463:81621) → type="small" orientation="vertical"
 * A vertical panel never has a title — enforced by the prop types.
 *
 * Surface (identical on all 5 variants): fill `basic-bg-overlay`, 1px INSIDE
 * stroke `basic-border-border`, radius 8 (`rounded-box`), padding 8 (titled
 * variants: left padding 16, rest 8), gap 16,
 * effect style Shadow/default/md, clips content. The inside stroke is drawn as an
 * inset outline so it adds no layout (28px content + 2×8px padding = 44px tall,
 * exactly the Figma symbol height).
 */

type FloatingPanelOrientation = "horizontal" | "vertical"

const FloatingPanelContext = React.createContext<FloatingPanelOrientation>("horizontal")

const SURFACE =
  "flex items-center gap-[var(--c3-style-spacing-16)] overflow-hidden p-[var(--c3-style-spacing-8)] " +
  "rounded-[var(--c3-style-border-radius-8)] bg-[var(--c3-style-basic-bg-overlay)] " +
  "outline outline-1 -outline-offset-1 outline-[var(--c3-style-basic-border-border)] " +
  "shadow-[var(--c3-style-shadow-default-md)]"

// Contains Title=Yes (45411:6745 Full, 46463:81172 Small): left padding is
// spacing-4 = 16px; right/top/bottom stay 8px.
const TITLE_PADDING = "pl-[var(--c3-style-spacing-16)]"

type BaseProps = Omit<React.ComponentProps<"div">, "title" | "children">

type FullFloatingPanelProps = BaseProps & {
  /** Figma `Type=Full Tool Bar`. Default. Stretches to its container's width. */
  type?: "full"
  /** Figma `Contains Title=Yes` — pass an <ActionBarTitle>. Sits before `leftActions`. */
  title?: React.ReactNode
  /** Figma `Left Actions` slot (start-aligned) — e.g. Combobox size="sm". */
  leftActions?: React.ReactNode
  /** Figma `Center Actions` slot (centered) — e.g. Tabs variant="boxed" size="sm". */
  centerActions?: React.ReactNode
  /** Figma `Right Actions` slot (end-aligned) — e.g. ActionGroup scenario="header" size="sm". */
  rightActions?: React.ReactNode
  orientation?: never
  children?: never
}

type SmallHorizontalFloatingPanelProps = BaseProps & {
  /** Figma `Type=Small Toolbar` (with title) / `Small Toolbar - Horizontal` (without). */
  type: "small"
  orientation?: "horizontal"
  /** Figma `Contains Title=Yes` — pass an <ActionBarTitle>. Horizontal only. */
  title?: React.ReactNode
  /** Figma `Content` slot — a row with 8px gap. */
  children?: React.ReactNode
  leftActions?: never
  centerActions?: never
  rightActions?: never
}

type SmallVerticalFloatingPanelProps = BaseProps & {
  /** Figma `Type=Small Toolbar - Vertical`. */
  type: "small"
  orientation: "vertical"
  /** Figma `Content` slot — a column with 8px gap. */
  children?: React.ReactNode
  title?: never
  leftActions?: never
  centerActions?: never
  rightActions?: never
}

type FloatingPanelProps =
  | FullFloatingPanelProps
  | SmallHorizontalFloatingPanelProps
  | SmallVerticalFloatingPanelProps

// Figma `Left/Center/Right Actions` slots: each FILL width, row, gap 8, center-aligned.
const COLUMN = "flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-8)]"

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function FloatingPanel(props: FloatingPanelProps) {
  if (props.type === "small") {
    const { type, orientation = "horizontal", title, children, className, ...rest } =
      props as SmallHorizontalFloatingPanelProps | SmallVerticalFloatingPanelProps
    const vertical = orientation === "vertical"
    return (
      <FloatingPanelContext.Provider value={orientation}>
        <div
          data-slot="floating-panel"
          data-type={type}
          data-orientation={orientation}
          className={cn(SURFACE, "w-fit", !vertical && title && TITLE_PADDING, className)}
          {...rest}
        >
          {!vertical && title ? <div className="flex min-w-0 shrink-0 items-center">{title}</div> : null}
          {/* Figma `Content` slot: hug, gap 8, items start (row for horizontal, column for vertical). */}
          <div
            data-slot="floating-panel-content"
            className={cn(
              "flex gap-[var(--c3-style-spacing-8)]",
              vertical ? "flex-col items-start" : "items-start",
            )}
          >
            {children}
          </div>
        </div>
      </FloatingPanelContext.Provider>
    )
  }

  const {
    type = "full",
    title,
    leftActions,
    centerActions,
    rightActions,
    className,
    ...rest
  } = props as FullFloatingPanelProps

  const left = leftActions ? <div className={COLUMN}>{leftActions}</div> : null

  return (
    <FloatingPanelContext.Provider value="horizontal">
      <div
        data-slot="floating-panel"
        data-type={type}
        className={cn(SURFACE, "w-full", title && TITLE_PADDING, className)}
        {...rest}
      >
        {title ? (
          // Figma `Header` frame (Contains Title=Yes): FILL, gap 16 — title then Left Actions.
          <div
            data-slot="floating-panel-header"
            className="flex min-w-0 flex-1 items-center gap-[var(--c3-style-spacing-16)]"
          >
            <div className="flex min-w-0 shrink-0 items-center">{title}</div>
            {left}
          </div>
        ) : (
          left
        )}
        {centerActions ? <div className={cn(COLUMN, "justify-center")}>{centerActions}</div> : null}
        {rightActions ? <div className={cn(COLUMN, "justify-end")}>{rightActions}</div> : null}
      </div>
    </FloatingPanelContext.Provider>
  )
}

/**
 * The Separator instance Figma places inside a panel's Content slot. In a
 * horizontal panel Figma rotates it into a 1px vertical rule that stretches to
 * the row height (28px); in a vertical panel it is the plain horizontal
 * Separator, full content width. Orientation comes from the parent panel.
 */
function FloatingPanelSeparator({ className, ...props }: React.ComponentProps<"div">) {
  const orientation = React.useContext(FloatingPanelContext)
  if (orientation === "vertical") {
    return <Separator data-slot="floating-panel-separator" className={className} {...props} />
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      data-slot="floating-panel-separator"
      className={cn("w-px shrink-0 self-stretch bg-[var(--c3-style-basic-border-border)]", className)}
      {...props}
    />
  )
}

export { FloatingPanel, FloatingPanelSeparator }
export type { FloatingPanelProps, FloatingPanelOrientation }
