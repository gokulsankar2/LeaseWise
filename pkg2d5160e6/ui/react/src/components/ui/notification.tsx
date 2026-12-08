/* =============================================================================
   c3 Notification — the notification family from Figma C3-Ion-Library---9.x.

   FOUR pieces, each its own Figma component set:
     NotificationCard     _Notification Card   46439-43173 (Type=Idle front card;
                          the "1 Card Behind" / "2 cards behind" variants are NOT
                          separate components — they are Figma's way of drawing
                          the smaller cards receding behind the top of a stack)
     NotificationStack    Notification Stack   46492-3798 (Hover × Number of
                          Notifications 1/2/3+) — a basic card stack: up to 3
                          visible cards, each 10% smaller and more faded
     NotificationTrayItem Notification Tray Item 46439-33214 (Hover No/Yes) — one
                          row inside the tray
     NotificationTray     Notification Tray    46532-27733 — the full Popover:
                          Header (title + "Only Show Unread" switch + "Mark all as
                          Read" ghost button) + boxed Tabs + scrollable grouped
                          list of NotificationTrayItems + footer

   Shared sub-component (not a separate Figma set): NotificationContent — the
   avatar + title/body/timestamp/actions block drawn identically on the Card and
   the Tray Item. It composes shipped Avatar / Button / ActionGroup.

   Tokens are the --c3-style-* role layer (mapped from the Figma vars the nodes
   consume: --basic-bg-overlay, --basic-border-border, --basic-fg-primary/
   secondary/neutral/accent, --spacing-*, --border-radius-*, Shadow/default/lg).
   ============================================================================= */


/* The family is split by piece — notification-card.tsx (Content + Card),
   notification-stack.tsx, notification-tray.tsx — and re-exported here, the
   one import path for consumers. */
export { NotificationContent, NotificationCard } from "./notification-card"
export type { NotificationContentProps, NotificationCardProps } from "./notification-card"
export { NotificationStack } from "./notification-stack"
export type { NotificationStackProps, NotificationStackItem } from "./notification-stack"
export {
  NotificationTrayItem,
  NotificationTray,
  NotificationTrayHeader,
  NotificationTraySection,
  NotificationTrayList,
  NotificationTrayFooter,
} from "./notification-tray"
export type {
  NotificationTrayItemProps,
  NotificationTrayProps,
  NotificationTrayHeaderProps,
  NotificationTraySectionProps,
  NotificationTrayListProps,
  NotificationTrayFooterProps,
} from "./notification-tray"
