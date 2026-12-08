import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import "./tabs.scss"

/* =============================================================================
   c3 Tabs — wraps Radix `Tabs` with two visual variants:
     variant="boxed"    grey pill row, active tab is a raised white chip
     variant="bordered" baseline rule, active tab is underlined in accent

   Sizes (sm/md/lg) drive the trigger height & padding. Variant context is
   passed via TabsContext so triggers know which size + skin to render.

   Figma:
     - List & container: 16292-165001
     - Tab item state matrix: 408-8904
   ============================================================================= */

type TabsVariant = "boxed" | "bordered"
type TabsSize = "sm" | "md" | "lg"
/** Boxed only. `hug` (default) sizes the pill row to its tabs; `fill`
 *  stretches the row to its container and shares the width equally between
 *  tabs (Figma filter popover "Filter by" tabs, 52566-7556: Tab Slot flex-1,
 *  each Tab Item flex-1). */
type TabsWidth = "hug" | "fill"

type TabsContextValue = {
  variant: TabsVariant
  size: TabsSize
  showBorder: boolean
  width: TabsWidth
  /** True once any <TabsContent> is mounted in this Tabs. */
  hasPanels: boolean
  registerPanel: () => () => void
}
const TabsContext = React.createContext<TabsContextValue>({
  variant: "boxed",
  size: "md",
  showBorder: false,
  width: "hug",
  hasPanels: true,
  registerPanel: () => () => {},
})

type TabsProps = React.ComponentProps<typeof TabsPrimitive.Root> & {
  variant?: TabsVariant
  size?: TabsSize
  /**
   * Boxed only — draw a 1px border-border hairline around the pill row
   * (Figma container `Show Border` axis, node 50990-42112). Default false.
   * No-op for the bordered variant, whose baseline rule is inherent.
   */
  showBorder?: boolean
  /** Boxed only — `hug` (default) or `fill` (stretch to the container, tabs
   *  share the width equally). No-op for bordered. */
  width?: TabsWidth
}

function Tabs({
  className,
  variant = "boxed",
  size = "md",
  showBorder = false,
  width = "hug",
  ...props
}: TabsProps) {
  // Tabs are often used as a view switcher with NO <TabsContent> panels (page
  // headers, action bars, canvas toolbars). Radix still points each trigger's
  // aria-controls at a panel id, which then doesn't exist — an invalid ARIA
  // reference. Panels register here; with none mounted, triggers drop
  // aria-controls (see TabsTrigger).
  const [panelCount, setPanelCount] = React.useState(0)
  const registerPanel = React.useCallback(() => {
    setPanelCount((n) => n + 1)
    return () => setPanelCount((n) => n - 1)
  }, [])
  const fill = variant === "boxed" && width === "fill"
  return (
    <TabsContext.Provider
      value={{ variant, size, showBorder, width: fill ? "fill" : "hug", hasPanels: panelCount > 0, registerPanel }}
    >
      <TabsPrimitive.Root
        data-slot="tabs"
        data-variant={variant}
        data-size={size}
        data-width={fill ? "fill" : "hug"}
        className={cn("tabs flex flex-col", fill && "w-full", className)}
        {...props}
      />
    </TabsContext.Provider>
  )
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  const { variant, showBorder, width } = React.useContext(TabsContext)
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      data-show-border={variant === "boxed" && showBorder ? "" : undefined}
      data-width={width}
      className={cn(
        "tabs__list",
        `tabs__list--${variant}`,
        variant === "boxed"
          ? width === "fill"
            ? "flex w-full items-center"
            : "inline-flex w-fit items-center"
          : "inline-flex w-full items-center border-b border-solid",
        className,
      )}
      {...props}
    />
  )
}

const SIZE_BOXED: Record<TabsSize, string> = {
  sm: "h-6 max-h-6 [&>svg]:size-4",
  md: "h-7 max-h-7 [&>svg]:size-4",
  lg: "h-9 max-h-9 [&>svg]:size-5",
}

const SIZE_BORDERED: Record<TabsSize, string> = {
  sm: "h-7 max-h-7 [&>svg]:size-4",
  md: "h-8 max-h-8 [&>svg]:size-4",
  lg: "h-10 max-h-10 [&>svg]:size-5",
}

/** True when a trigger's children are only elements (an icon), with no text. */
function isIconOnly(children: React.ReactNode): boolean {
  const nodes = React.Children.toArray(children)
  return nodes.length > 0 && nodes.every((n) => React.isValidElement(n))
}

function TabsTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const { variant, size, width, hasPanels } = React.useContext(TabsContext)
  const sizing = variant === "boxed" ? SIZE_BOXED[size] : SIZE_BORDERED[size]
  // Icon-only tabs exist for the boxed variant (compact view switchers, e.g.
  // List / Board / Table) — Figma Tab Item 408:8904 with left-icon ON and {label}
  // OFF: children are only elements (the icon) AND the trigger
  // has an aria-label. Requiring the label keeps a `<span>Label</span>` child from
  // being mistaken for an icon.
  const iconOnly =
    variant === "boxed" && isIconOnly(children) && Boolean(props["aria-label"] || props["aria-labelledby"])
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      data-variant={variant}
      data-size={size}
      data-icon-only={iconOnly || undefined}
      className={cn(
        "tabs__trigger",
        `tabs__trigger--${variant}`,
        `tabs__trigger--size-${size}`,
        "relative inline-flex shrink-0 items-center justify-center whitespace-nowrap font-sans text-c3-regular-label-l2",
        // fill: tabs share the row equally (Figma Tab Item flex-1 min-w-px).
        width === "fill" && "min-w-0 flex-1 shrink",
        "outline-hidden focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        sizing,
        className,
      )}
      {...(hasPanels ? null : { "aria-controls": undefined })}
      {...props}
    >
      {children}
    </TabsPrimitive.Trigger>
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  const { registerPanel } = React.useContext(TabsContext)
  React.useLayoutEffect(() => registerPanel(), [registerPanel])
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("tabs__content outline-hidden", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
export type { TabsVariant, TabsSize, TabsWidth, TabsProps }
