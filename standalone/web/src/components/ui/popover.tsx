import * as React from "react"
import { Popover as PopoverPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { useKeyboardScrollable } from "@/lib/use-keyboard-scrollable"
import { Header } from "@/components/ui/header"
import { ActionGroup } from "@/components/ui/action-group"
import "./popover.scss"

/* =============================================================================
   c3 Popover

   TWO layers, both grounded to Figma:

   1. Positioning primitive (matrix 49869-95529) — a thin Radix wrapper:
        Popover / PopoverTrigger / PopoverContent / PopoverAnchor
      owns positioning + portal + dismissal only. `PopoverContent` sets no inner
      padding/width — consumers (Combobox, DropdownMenu, DatePicker, DataGrid,
      Notification, info panels) supply their own structure. DO NOT add default
      padding/width to PopoverContent: many consumers pass their own `p-0`/`w-*`.

   2. Structured surface (component set 43813-23546) — the drawn Popover with
      header / content / footer chrome and three axes:
        PopoverSurface (card + context) + PopoverSurfaceHeader / PopoverSurfaceBody
        / PopoverSurfaceFooter.
      Axes (match node 43813-23546):
        size:         "md" | "sm" | "xs"   (Figma `Size - Spacing` 16-MD / 12-SM / 8-XS)
                        drives section padding + gap (md 16 / sm 12 / xs 8).
        contentWidth: "contained" | "full" (Figma `Content Width`)
                        contained → body shares the surface's horizontal padding;
                        full → body runs edge-to-edge, header/footer stay padded.
        overflow:     "no" | "yes"         (Figma `Overflow`)
                        no  → one padded card; sections share padding with a gap.
                        yes → p-0 card; header is sticky with a bottom rule, body
                              scrolls, footer gets a top rule.
      PopoverSurfaceHeader COMPOSES the shared <Header> (node 44751-4628) at the
      size's Header size; its `actions` slot is Figma's 28px `right actions`.
      PopoverSurfaceFooter COMPOSES the shared <ActionGroup> (Scenario=Modal/Sticky)
      — tertiary far-left, secondary + primary far-right. Hidden by default (Figma
      `Show Footer=false`); render it only when you pass a footer.
      The Scroll Bar handle Figma draws under Overflow=Yes is a demo affordance —
      NOT reproduced; real scroll is the browser's (library-wide deviation, see
      container.md / page-layout.md). Compose a PopoverSurface inside PopoverContent.
   ============================================================================= */

// Accessible name for the content (Radix gives it role="dialog", which axe
// `aria-dialog-name` requires to be named). Private; never exported. The
// content is labelled by, in order: an explicit `aria-label`/`aria-labelledby`,
// then a PopoverSurfaceHeader `title` (the visible heading), then the trigger
// (its accessible name — text, or its own aria-label for an icon button).
type PopoverNameContextValue = {
  triggerId: string | undefined
  setTriggerId: (id: string | undefined) => void
}
const PopoverNameContext = React.createContext<PopoverNameContextValue | null>(null)
const PopoverTitleContext = React.createContext<((id: string | undefined) => void) | null>(null)

function Popover({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  const [triggerId, setTriggerId] = React.useState<string | undefined>(undefined)
  return (
    <PopoverNameContext.Provider value={{ triggerId, setTriggerId }}>
      <PopoverPrimitive.Root data-slot="popover" {...props} />
    </PopoverNameContext.Provider>
  )
}

function PopoverTrigger({
  id,
  ref,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  const name = React.useContext(PopoverNameContext)
  const fallbackId = React.useId()
  const elRef = React.useRef<HTMLButtonElement | null>(null)
  // Report the RENDERED id (an `asChild` child's own id wins over ours).
  React.useLayoutEffect(() => {
    name?.setTriggerId(elRef.current?.id || undefined)
  })
  const setTriggerId = name?.setTriggerId
  React.useLayoutEffect(() => () => setTriggerId?.(undefined), [setTriggerId])
  return (
    <PopoverPrimitive.Trigger
      data-slot="popover-trigger"
      id={id ?? fallbackId}
      ref={(el) => {
        elRef.current = el
        if (typeof ref === "function") ref(el)
        else if (ref) ref.current = el
      }}
      {...props}
    />
  )
}

function PopoverContent({
  className,
  align = "center",
  sideOffset = 4,
  collisionPadding = 8,
  portalContainer,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  children,
  ...props
}: Omit<React.ComponentProps<typeof PopoverPrimitive.Content>, "asChild"> & {
  /**
   * Render the portaled surface into this element instead of `document.body`.
   * Use to keep the popover inside a locally-themed subtree (e.g. a demo that
   * toggles `.dark` on its own container rather than the document root) — a
   * `document.body` portal escapes that subtree and renders in the root theme.
   */
  portalContainer?: HTMLElement | null
}) {
  const name = React.useContext(PopoverNameContext)
  const [titleId, setTitleId] = React.useState<string | undefined>(undefined)
  // Explicit name wins; else the surface header title; else the trigger. An
  // anchor-only popover (no PopoverTrigger) must pass `aria-label` itself
  // (usage rule `popover-dialog-named`).
  const labelledBy = ariaLabelledBy ?? (ariaLabel ? undefined : (titleId ?? name?.triggerId))
  return (
    <PopoverPrimitive.Portal container={portalContainer}>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        aria-label={ariaLabel}
        aria-labelledby={labelledBy}
        className={cn(
          "popover-content",
          // engineering-ignore E3 -- Radix content takes programmatic focus only (tabIndex -1); its controls carry their own rings
          "z-50 origin-(--radix-popover-content-transform-origin) outline-hidden duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          "motion-reduce:animate-none!",
          className,
        )}
        {...props}
      >
        <PopoverTitleContext.Provider value={setTitleId}>{children}</PopoverTitleContext.Provider>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  )
}

function PopoverAnchor({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

/* -------------------------------------------------------------------------- */
/* Loose "info panel" helpers (unchanged) — the raw use case where you just
   want a title + helper text. Wrappers like Listbox/Menu provide their own. For
   the full drawn header/footer chrome use the PopoverSurface* parts below.      */
/* -------------------------------------------------------------------------- */

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("popover-header flex flex-col text-sm", className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <div
      data-slot="popover-title"
      className={cn("font-medium", className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="popover-description"
      className={cn("popover-description", className)}
      {...props}
    />
  )
}

/* -------------------------------------------------------------------------- */
/* Structured surface — the drawn Popover component set 43813-23546            */
/* -------------------------------------------------------------------------- */

type PopoverSize = "md" | "sm" | "xs"
type PopoverContentWidth = "contained" | "full"
type PopoverOverflow = "no" | "yes"

// Surface size → nested <Header> size. Header has no `xs`; Figma's xs/sm popover
// title both use the Header card-vs-container typography — mirror Container's
// mapping (md → Header md H6 14/20; sm/xs → Header sm P3 Bold 12/16).
const HEADER_SIZE = { md: "md", sm: "sm", xs: "sm" } as const
// Surface size → nested <ActionGroup> size (footer buttons; md=28/sm=28/xs=28 →
// the node's L3 12px footer buttons are the `sm` ActionGroup size at every spacing).
const FOOTER_ACTION_SIZE = { md: "sm", sm: "sm", xs: "sm" } as const

type PopoverSurfaceContextValue = {
  size: PopoverSize
  contentWidth: PopoverContentWidth
  overflow: PopoverOverflow
}
const PopoverSurfaceContext = React.createContext<PopoverSurfaceContextValue>({
  size: "md",
  contentWidth: "contained",
  overflow: "no",
})

type PopoverSurfaceProps = React.ComponentProps<"div"> & {
  /** Figma `Size - Spacing`: md=16 · sm=12 · xs=8 section padding/gap. Default "md". */
  size?: PopoverSize
  /**
   * Figma `Content Width`. "contained" → body shares the surface padding;
   * "full" → body runs edge-to-edge, header/footer stay padded. Default "contained".
   */
  contentWidth?: PopoverContentWidth
  /**
   * Figma `Overflow`. "yes" → p-0 card: sticky header + bottom rule, scrolling
   * body, footer + top rule. Default "no".
   */
  overflow?: PopoverOverflow
}

/**
 * The structured surface. Drop it inside `PopoverContent` as the panel's single
 * child — it owns the surface box's layout (bg/border/radius/shadow come from the
 * `.popover-content` block already on `PopoverContent`), so pass it `className`
 * only for width (e.g. `w-72`).
 */
function PopoverSurface({
  className,
  size = "md",
  contentWidth = "contained",
  overflow = "no",
  children,
  ...props
}: PopoverSurfaceProps) {
  const framed = contentWidth === "full" || overflow === "yes"
  return (
    <div
      data-slot="popover-surface"
      data-size={size}
      data-content-width={contentWidth}
      data-overflow={overflow}
      className={cn(
        "popover-surface flex flex-col",
        `popover-surface--size-${size}`,
        framed && "popover-surface--framed",
        contentWidth === "full" && "popover-surface--full-width-content",
        overflow === "yes" && "popover-surface--overflow",
        className,
      )}
      {...props}
    >
      <PopoverSurfaceContext.Provider value={{ size, contentWidth, overflow }}>
        {children}
      </PopoverSurfaceContext.Provider>
    </div>
  )
}

type PopoverSurfaceHeaderProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Header title — the drawn H6/P3 `title` text. Omit when passing `children`. */
  title?: React.ReactNode
  subtitle?: React.ReactNode
  /** Info affordance after the title (Header `infoIcon` slot). */
  infoIcon?: React.ReactNode
  /** Badges after the title (Header `badges` slot). */
  badges?: React.ReactNode
  /** The 28px right-aligned action slot (Figma `right actions`) — e.g. a close button. */
  actions?: React.ReactNode
  /**
   * Arbitrary header content. When provided it REPLACES the default `<Header>`
   * composition — use it when the node's header slot is not a titled Header (e.g.
   * the User Profile menu's identity row is a `<ListItem>`, node `46187:9297`).
   * When omitted, the title/subtitle/infoIcon/badges/actions props drive a `<Header>`.
   */
  children?: React.ReactNode
}

/**
 * Structured header — composes the shared <Header> by default (sticky + bottom
 * rule when Overflow=yes). Pass `children` to render a custom header slot (e.g. a
 * `<ListItem>` identity row) instead of the titled Header.
 */
function PopoverSurfaceHeader({
  className,
  title,
  subtitle,
  infoIcon,
  badges,
  actions,
  children,
  ...props
}: PopoverSurfaceHeaderProps) {
  const { size } = React.useContext(PopoverSurfaceContext)
  // A titled header names the popover dialog (preferred over the trigger).
  const setTitleId = React.useContext(PopoverTitleContext)
  const titleId = React.useId()
  const titled = children == null && title != null
  React.useLayoutEffect(() => {
    if (!setTitleId || !titled) return
    setTitleId(titleId)
    return () => setTitleId(undefined)
  }, [setTitleId, titled, titleId])
  return (
    <div
      data-slot="popover-surface-header"
      className={cn("popover-surface__header w-full", className)}
      {...props}
    >
      {children ?? (
        <Header
          size={HEADER_SIZE[size]}
          alignment="header"
          title={titled ? <span id={titleId}>{title}</span> : title}
          subtitle={subtitle}
          infoIcon={infoIcon}
          badges={badges}
          actions={actions}
        />
      )}
    </div>
  )
}

/** Structured body. Scrolls (overflow-y-auto) when the surface's Overflow=yes. */
function PopoverSurfaceBody({
  className,
  ref,
  ...props
}: React.ComponentProps<"div">) {
  const { overflow } = React.useContext(PopoverSurfaceContext)
  const scrolling = overflow === "yes"
  // Overflow=yes body scrolls — keep it keyboard-reachable while it overflows.
  const bodyRef = useKeyboardScrollable<HTMLDivElement>()
  return (
    <div
      ref={scrolling ? bodyRef : ref}
      data-slot="popover-surface-body"
      className={cn(
        "popover-surface__body min-w-0 w-full",
        scrolling && "popover-surface__body--overflow flex-1 overflow-y-auto overflow-x-clip",
        className,
      )}
      {...props}
    />
  )
}

type PopoverSurfaceFooterProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Lowest-emphasis action, pinned far-left — a single <Button>. */
  tertiary?: React.ReactNode
  /** Medium-emphasis actions, right group — one or many <Button>s. */
  secondary?: React.ReactNode
  /** Highest-emphasis action, rightmost — a single <Button>. */
  primary?: React.ReactNode
}

/** Structured footer — composes the shared <ActionGroup>. Top rule when Overflow=yes. */
function PopoverSurfaceFooter({
  className,
  tertiary,
  secondary,
  primary,
  ...props
}: PopoverSurfaceFooterProps) {
  const { size } = React.useContext(PopoverSurfaceContext)
  return (
    <div
      data-slot="popover-surface-footer"
      className={cn("popover-surface__footer w-full", className)}
      {...props}
    >
      <ActionGroup
        scenario="modal-sticky"
        size={FOOTER_ACTION_SIZE[size]}
        tertiary={tertiary}
        secondary={secondary}
        primary={primary}
      />
    </div>
  )
}

export {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
  // Structured surface (component set 43813-23546)
  PopoverSurface,
  PopoverSurfaceHeader,
  PopoverSurfaceBody,
  PopoverSurfaceFooter,
  PopoverSurfaceContext,
}
export type {
  PopoverSize,
  PopoverContentWidth,
  PopoverOverflow,
  PopoverSurfaceProps,
}
