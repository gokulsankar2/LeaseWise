import * as React from "react"
import { MoreHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  PopoverSurface,
  PopoverSurfaceHeader,
  PopoverSurfaceBody,
  PopoverSurfaceFooter,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { Header } from "@/components/ui/header"
import { NotificationContent, type NotificationContentProps } from "./notification-card"

/* =============================================================================
   Notification tray — NotificationTray and its item / header / section / list / footer.
   Part of the Notification family; see notification.tsx for the family map and
   import every piece from "@/components/ui/notification".
   ============================================================================= */

/* -----------------------------------------------------------------------------
   NotificationTrayItem — one row inside the tray (Figma Notification Tray Item
   46439-33214, Hover No/Yes: nodes 46439-44275 / 47555-66531).

   An outer p-4 frame wraps a Card Content block (p-3, radius-6) that holds a
   NotificationContent. On hover the Card Content tints with bg-hover. A full-row
   Separator (inset 16px L/R) sits at the row's bottom edge. The trailing header
   action is a MoreHorizontal (overflow) Ghost Icon Button; the far-right 8px
   accent dot marks the item unread.

   `onSelect` makes the whole row an interactive button (so the hover tint reads
   as an affordance); omit it for a static row.
   --------------------------------------------------------------------------- */

type NotificationTrayItemProps = Omit<React.ComponentProps<"div">, "title" | "onSelect"> &
  Pick<
    NotificationContentProps,
    "title" | "body" | "timestamp" | "icon" | "avatarSrc" | "actions" | "unread"
  > & {
    /** Trailing overflow menu trigger / action. Defaults to a MoreHorizontal Ghost Icon Button. */
    action?: React.ReactNode
    /** Render a hairline Separator at the row's bottom edge. Default true. */
    separator?: boolean
    /** Make the whole row an interactive button (adds the hover tint affordance). */
    onSelect?: () => void
  }

function NotificationTrayItem({
  className,
  title,
  body,
  timestamp,
  icon,
  avatarSrc,
  actions,
  unread,
  action,
  separator = true,
  onSelect,
  ...props
}: NotificationTrayItemProps) {
  const interactive = typeof onSelect === "function"
  const titleId = React.useId()

  const overflowAction =
    action !== undefined ? (
      action
    ) : (
      <Button variant="ghost" appearance="neutral" size="icon-sm" aria-label="More actions">
        <MoreHorizontal />
      </Button>
    )

  return (
    <div
      data-slot="notification-tray-item"
      data-interactive={interactive || undefined}
      className={cn("relative flex w-full flex-col p-[var(--c3-style-spacing-4)]", className)}
      {...props}
    >
      {/* Card Content — p-3, 6px radius, bg-hover tint on hover (Figma Hover=Yes
          variant). The row can't BE a <button> (it contains the Accept/Reject
          and overflow buttons; nested controls are invalid), so an interactive
          row lays a real <button> over its surface ("stretched button"), named
          by the title. The nested buttons/links sit above it (relative z-[1]),
          so they stay clickable and reachable; the rest of the row hits the
          overlay. Keyboard: Tab reaches the row, Enter/Space selects it. */}
      <div
        className={cn(
          "relative flex w-full flex-col items-start gap-[var(--c3-style-spacing-12)]",
          "rounded-[var(--c3-style-border-radius-6)] p-[var(--c3-style-spacing-12)]",
          "transition-colors duration-[120ms] hover:bg-[var(--c3-style-basic-bg-hover)]",
          interactive &&
            "cursor-pointer [&_[data-slot=notification-content]_:is(button,a)]:relative [&_[data-slot=notification-content]_:is(button,a)]:z-[1]",
        )}
      >
        {interactive ? (
          <button
            type="button"
            data-slot="notification-tray-item-select"
            aria-labelledby={titleId}
            onClick={() => onSelect?.()}
            className="absolute inset-0 cursor-pointer rounded-[inherit] outline-none focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]"
          />
        ) : null}
        <NotificationContent
          titleId={interactive ? titleId : undefined}
          title={title}
          body={body}
          bodyLines={2}
          timestamp={timestamp}
          icon={icon}
          avatarSrc={avatarSrc}
          action={overflowAction}
          actions={actions}
          unread={unread}
          reserveIndicator
        />
      </div>

      {/* Separator — inset 16px L/R, pinned to the row's bottom edge. */}
      {separator ? (
        <div className="absolute inset-x-[var(--c3-style-spacing-16)] bottom-0">
          <Separator />
        </div>
      ) : null}
    </div>
  )
}

/* -----------------------------------------------------------------------------
   NotificationTray — the full notification Popover (Figma Notification Tray
   46532-27733). A 512px-wide Popover whose Content composes, top to bottom:

     Header region (108px):
       Header row — title "Notifications" (H6) + right actions: a Switch labeled
                    "Only Show Unread" + a "Mark all as Read" Ghost Button
       Tabs       — OPTIONAL boxed Tabs (size `sm`), gated by `showTabs`: notification
                    CATEGORIES (e.g. "All (12)" / "Mentions (8)" / "System (4)"),
                    NOT read vs unread (that's the switch).
     Scrollable list (overflow-y):
       grouped by section header (L3, fg-secondary: "Today", "Yesterday"), each
       section a run of NotificationTrayItems
     Footer (44px):
       a left-aligned "View All Notifications" Ghost Button

   Compose it from the parts (NotificationTrayHeader / NotificationTrayList /
   NotificationTraySection / NotificationTrayItem / NotificationTrayFooter) inside
   a NotificationTray that owns the Popover trigger+content, OR drop the whole
   thing into any Popover yourself. The pieces are exported for flexible assembly.
   --------------------------------------------------------------------------- */

/** The Header region: title + "Only Show Unread" switch + "Mark all as Read" button + Tabs. */
// The tray's popover is a role="dialog"; NotificationTray names it by the
// header title through this id (private; never exported).
const NotificationTrayTitleIdContext = React.createContext<string | undefined>(undefined)

type NotificationTrayHeaderProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Title text — Figma "Notifications". */
  title?: React.ReactNode
  /** "Only Show Unread" switch state (controlled). */
  onlyUnread?: boolean
  onOnlyUnreadChange?: (value: boolean) => void
  /** "Mark all as Read" handler — omit to hide the button. */
  onMarkAllRead?: () => void
  /** The category <Tabs> element (boxed, size `sm`) for the tab row. Supplies the
   *  notification CATEGORY filter (e.g. All / Mentions / System) — NOT read vs
   *  unread (that is the "Only Show Unread" switch above). Rendered only when
   *  `showTabs` is true. */
  tabs?: React.ReactNode
  /** Show/hide the category tab row (Figma Notification Tray boolean toggle on
   *  the Tabs slot). Default false — the tray is tab-less unless a consumer opts
   *  in with `showTabs` + a `tabs` element. */
  showTabs?: boolean
}

function NotificationTrayHeader({
  title = "Notifications",
  onlyUnread,
  onOnlyUnreadChange,
  onMarkAllRead,
  tabs,
  showTabs = false,
  className,
  ...props
}: NotificationTrayHeaderProps) {
  const titleId = React.useContext(NotificationTrayTitleIdContext)
  return (
    // Header slot (I46532:27393;46187:9333): the structured surface's sticky
    // header + border-b (Overflow=yes) comes from PopoverSurfaceHeader; this adds
    // the node's p-16 gap-16 and the title/switch/button + (optional) sm Tabs it
    // draws. The Tabs slot (I46532:27393;46187:9333;46532:27400, 480×28 = boxed
    // size `sm`) is a boolean-toggled slot on the node — gated here by `showTabs`.
    <PopoverSurfaceHeader
      data-slot="notification-tray-header"
      className={cn("flex flex-col gap-[var(--c3-style-spacing-16)] p-[var(--c3-style-spacing-16)]", className)}
      {...props}
    >
      <Header
        size="md"
        title={titleId ? <span id={titleId}>{title}</span> : title}
        actions={
          // The tray's right-actions slot spaces its Switch + Button 8px apart
          // (I46532:27393;46187:9333;46532:27399;44751:4642 gap spacing-2), not
          // the Header default 4px.
          <div data-slot="notification-tray-header-actions" className="flex items-center gap-[var(--c3-style-spacing-8)]">
            <Switch
              size="sm"
              label="Only Show Unread"
              checked={onlyUnread}
              onCheckedChange={onOnlyUnreadChange}
            />
            {onMarkAllRead ? (
              <Button variant="ghost" appearance="neutral" size="sm" onClick={onMarkAllRead}>
                Mark all as Read
              </Button>
            ) : null}
          </div>
        }
      />
      {showTabs ? tabs : null}
    </PopoverSurfaceHeader>
  )
}

/** A section inside the list — an L3 label header + its run of items. */
type NotificationTraySectionProps = React.ComponentProps<"div"> & {
  /** Section label — Figma "Today" / "Yesterday" (L3, fg-secondary). */
  label?: React.ReactNode
}

function NotificationTraySection({ label, className, children, ...props }: NotificationTraySectionProps) {
  return (
    <div data-slot="notification-tray-section" className={cn("flex flex-col", className)} {...props}>
      {label != null ? (
        <div className="px-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-8)] text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-secondary)]">
          {label}
        </div>
      ) : null}
      {children}
    </div>
  )
}
// Tag the section component so NotificationTrayList can identify + re-filter it.
NotificationTraySection.displayName = "NotificationTraySection"

/** The scrollable list region (overflow-y). Holds NotificationTraySections / items.
 *
 *  Pass `onlyUnread` to live-filter the "Only Show Unread" view: the list keeps
 *  only `NotificationTrayItem`s whose `unread` is true, and drops any
 *  `NotificationTraySection` left empty. When the filter clears everything,
 *  `emptyState` renders instead (nothing by default). Consumers who filter their
 *  own data can ignore `onlyUnread` and just render the already-filtered items. */
type NotificationTrayListProps = React.ComponentProps<"div"> & {
  /** When true, hide read items (keep only `unread` ones) and drop emptied sections. */
  onlyUnread?: boolean
  /** Rendered when the filter leaves no visible items. */
  emptyState?: React.ReactNode
}

// Does this element render an unread NotificationTrayItem?
function isUnreadItem(node: React.ReactNode): boolean {
  return (
    React.isValidElement(node) &&
    node.type === NotificationTrayItem &&
    (node.props as NotificationTrayItemProps).unread === true
  )
}

function NotificationTrayList({ className, onlyUnread, emptyState, children, ...props }: NotificationTrayListProps) {
  let content = children

  if (onlyUnread) {
    let anyVisible = false
    content = React.Children.map(children, (child) => {
      if (!React.isValidElement(child)) return null

      // A section: keep only its unread items; drop the whole section if none remain.
      if (child.type === NotificationTraySection) {
        const sectionProps = child.props as NotificationTraySectionProps
        const keptItems = React.Children.toArray(sectionProps.children).filter(isUnreadItem)
        if (keptItems.length === 0) return null
        anyVisible = true
        return React.cloneElement(child, undefined, keptItems)
      }

      // A bare item at the list root.
      if (isUnreadItem(child)) {
        anyVisible = true
        return child
      }

      return null
    })

    if (!anyVisible) content = emptyState ?? null
  }

  return (
    // Body slot (I46532:27393;46187:9335): the structured surface makes this
    // scroll (Overflow=yes → flex-1 overflow-y-auto). Full-width (contentWidth
    // =full) so the list rows own their x-padding; py-8 matches the node's
    // Container (inline beats the framed-md body py-16 in popover.scss, unlayered).
    <PopoverSurfaceBody
      data-slot="notification-tray-list"
      data-only-unread={onlyUnread || undefined}
      className={cn("flex flex-col gap-[var(--c3-style-spacing-16)]", className)}
      style={{
        paddingTop: "var(--c3-style-spacing-8)",
        paddingBottom: "var(--c3-style-spacing-8)",
      }}
      {...props}
    >
      {content}
    </PopoverSurfaceBody>
  )
}

/** The footer region — a left-aligned action row (Figma "View All Notifications").
 *  Renders via PopoverSurfaceFooter so it inherits the structured surface's
 *  border-t (Overflow=yes) and ActionGroup layout. The node's footer is a
 *  modal-sticky ActionGroup with its tertiary (lowest-emphasis) action pinned
 *  far-left, which is exactly where "View All Notifications" sits — so `children`
 *  (the common single-button case) map to the `tertiary` slot. Pass
 *  `tertiary`/`secondary`/`primary` explicitly for multi-action footers. */
type NotificationTrayFooterProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The far-left, lowest-emphasis action (Figma "View All Notifications"). */
  children?: React.ReactNode
  tertiary?: React.ReactNode
  secondary?: React.ReactNode
  primary?: React.ReactNode
}

function NotificationTrayFooter({
  className,
  children,
  tertiary,
  secondary,
  primary,
  ...props
}: NotificationTrayFooterProps) {
  return (
    <PopoverSurfaceFooter
      data-slot="notification-tray-footer"
      // Footer slot (I46532:27393;46346:6090): px-16 py-8 in the node (not the
      // framed-md p-16); border-t comes from the surface's Overflow=yes. Inline
      // padding beats the framed-md footer p-16 in popover.scss (unlayered).
      className={className}
      style={{
        paddingLeft: "var(--c3-style-spacing-16)",
        paddingRight: "var(--c3-style-spacing-16)",
        paddingTop: "var(--c3-style-spacing-8)",
        paddingBottom: "var(--c3-style-spacing-8)",
      }}
      tertiary={tertiary ?? children}
      secondary={secondary}
      primary={primary}
      {...props}
    />
  )
}

type NotificationTrayProps = Omit<
  React.ComponentProps<typeof PopoverContent>,
  "children" | "align" | "portalContainer"
> & {
  /** The trigger element (e.g. a bell icon Button). Rendered via PopoverTrigger asChild. */
  trigger: React.ReactNode
  /** The tray body — compose NotificationTrayHeader / NotificationTrayList / NotificationTrayFooter. */
  children: React.ReactNode
  /** Popover open state (controlled). Omit to let the tray manage it. */
  open?: boolean
  /** Initial open state when uncontrolled. Default `false`. */
  defaultOpen?: boolean
  /** Called when the tray opens or closes (trigger, Escape, outside click). */
  onOpenChange?: (open: boolean) => void
  /** Popover alignment. Default "end" (right-aligned under a top-bar trigger). */
  align?: "start" | "center" | "end"
  /** Portal container (for locally-themed subtrees). Forwarded to PopoverContent. */
  portalContainer?: HTMLElement | null
  /**
   * Accessible name of the tray dialog. The dialog is labelled by the
   * NotificationTrayHeader title; this is the fallback when no header renders.
   * Default "Notifications".
   */
  "aria-label"?: string
}

function NotificationTray({
  trigger,
  children,
  open,
  defaultOpen,
  onOpenChange,
  align = "end",
  portalContainer,
  className,
  "aria-label": ariaLabel = "Notifications",
  ...props
}: NotificationTrayProps) {
  const titleId = React.useId()
  return (
    <Popover open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align={align}
        portalContainer={portalContainer}
        // role="dialog" needs a name (axe aria-dialog-name): the header title,
        // with aria-label as the fallback if the referenced title is absent.
        aria-labelledby={titleId}
        aria-label={ariaLabel}
        // 512px wide. Height is RESPONSIVE: it grows with its content up to 80%
        // of the viewport height (80dvh). It is also capped by Radix's
        // --radix-popover-content-available-height (space from the tray's top to
        // the viewport edge, minus the 8px collisionPadding), so it never runs
        // off-screen. Its body scrolls once the list exceeds that height; with
        // little content it stays its natural (shorter) height. The structured surface
        // (Overflow=yes, Full Width) owns the layout + chrome; the PopoverContent
        // sizes the box and clips to the surface's radius.
        className={cn(
          "max-h-[min(80dvh,var(--radix-popover-content-available-height))] w-[512px] p-0",
          className,
        )}
        {...props}
      >
        {/* The structured Ion Popover surface (set 43813-23546), Overflow=yes +
            Full Width: p-0 card, sticky header + border-b, scrolling body, footer
            + border-t. The tray's regions (header/list/footer) render as its
            header/body/footer slots. The surface caps at the SAME responsive
            height as the content box (80dvh, or the available height if less),
            so its flex body (flex-1 overflow-y-auto) scrolls
            once the list exceeds that height. With short content it stays natural
            height (no forced h-full stretch). */}
        <PopoverSurface
          overflow="yes"
          contentWidth="full"
          className="max-h-[min(80dvh,var(--radix-popover-content-available-height))]"
        >
          <NotificationTrayTitleIdContext.Provider value={titleId}>
            {children}
          </NotificationTrayTitleIdContext.Provider>
        </PopoverSurface>
      </PopoverContent>
    </Popover>
  )
}

export {
  NotificationTrayItem,
  NotificationTray,
  NotificationTrayHeader,
  NotificationTraySection,
  NotificationTrayList,
  NotificationTrayFooter,
}
export type {
  NotificationTrayItemProps,
  NotificationTrayProps,
  NotificationTrayHeaderProps,
  NotificationTraySectionProps,
  NotificationTrayListProps,
  NotificationTrayFooterProps,
}
