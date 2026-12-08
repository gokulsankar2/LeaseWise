import * as React from "react"
import { Bell, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Avatar } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { notificationCardSurface } from "./notification-surface"

/* =============================================================================
   Notification card — NotificationContent + NotificationCard.
   Part of the Notification family; see notification.tsx for the family map and
   import every piece from "@/components/ui/notification".
   ============================================================================= */

/* -----------------------------------------------------------------------------
   NotificationContent — avatar + title/body/timestamp/actions.

   Figma Notification Header (card 46439-42071 / tray item 46439-44278): a 32px
   square icon Avatar (Bell glyph), gap-12 to a Content column (gap-8) of:
     Header row    — title (H6 14/20/500) + trailing Ghost Icon Button (16px glyph)
     Body          — P3 12/16/400, fg-secondary (wraps; clamps on the tray item)
     Timestamp     — L3 12/12/500, fg-secondary ("1 day ago · MM/DD/YYYY")
     Action Group  — Inline/sm: primary (Accept) + secondary (Reject) + two
                     tertiary (Ghost) buttons [optional]
   An optional unread Read Indicator (8px accent dot) pins to the far right,
   vertically centered (tray item only; the card uses the X close button instead).
   --------------------------------------------------------------------------- */

type NotificationContentProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Title — H6 14/20. Figma "Notification Title". */
  title: React.ReactNode
  /** Body copy — P3, fg-secondary. Wraps (prose); pass `bodyLines` to clamp. */
  body?: React.ReactNode
  /** Timestamp / meta — L3, fg-secondary. Figma "1 day ago · MM/DD/YYYY". */
  timestamp?: React.ReactNode
  /** Leading avatar glyph (Figma Bell). Defaults to <Bell/>. */
  icon?: React.ReactNode
  /** Avatar image src — when set the avatar shows the image instead of the glyph. */
  avatarSrc?: string
  /**
   * The trailing header control. The Card draws a Ghost Icon Button with an X
   * (close/dismiss); the Tray Item draws a MoreHorizontal (overflow). Pass your
   * own <Button variant="ghost" size="icon-sm"> or omit for none.
   */
  action?: React.ReactNode
  /** Inline action group (Accept / Reject / …). Omit for no actions. */
  actions?: React.ReactNode
  /** Clamp the body to N lines instead of wrapping freely (tray item default). */
  bodyLines?: number
  /** Show the trailing 8px accent unread dot (tray item). Default false. */
  unread?: boolean
  /**
   * Reserve the trailing 8px indicator column + its gap even when `unread` is
   * false, so read and unread rows stay vertically aligned (the dot's space is
   * always held). The tray item sets this; the card leaves it off (no dot there).
   */
  reserveIndicator?: boolean
  /** id for the title node, so a parent control can be labelled by it. */
  titleId?: string
}

function NotificationContent({
  title,
  body,
  timestamp,
  icon,
  avatarSrc,
  action,
  actions,
  bodyLines,
  unread = false,
  reserveIndicator = false,
  titleId,
  className,
  ...props
}: NotificationContentProps) {
  return (
    // Notification Header: avatar + content column + optional read indicator, gap-12.
    <div
      data-slot="notification-content"
      className={cn("flex w-full items-start gap-[var(--c3-style-spacing-12)]", className)}
      {...props}
    >
      {/* 32px square icon Avatar (Figma Avatar/Square/Icon/Default). The bell is
          the Avatar's own 20px glyph: Figma "Lucide Icons/bell" is 20×20 at x6/y6
          (I46439:35527;44805:7831;46439:42072;43514:6811); its 16.25px is the
          vector's ink, not the icon size. */}
      <Avatar
        type={avatarSrc ? "image" : "icon"}
        shape="rounded"
        src={avatarSrc}
        icon={icon ?? <Bell aria-hidden="true" />}
        size="md"
        className="shrink-0"
      />

      {/* Content column, gap-8. */}
      <div className="flex min-w-0 flex-1 flex-col gap-[var(--c3-style-spacing-8)]">
        {/* Header row: title (truncates) + trailing action, gap-12. */}
        <div className="flex min-h-7 w-full items-center gap-[var(--c3-style-spacing-12)]">
          <span id={titleId} className="min-w-0 flex-1 truncate text-c3-regular-heading-h6 text-[var(--c3-style-basic-fg-primary)]">
            {title}
          </span>
          {action ? <span className="flex shrink-0 items-center">{action}</span> : null}
        </div>

        {body != null ? (
          <p
            className={cn(
              "min-w-0 text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]",
              bodyLines ? "overflow-hidden" : "text-pretty",
            )}
            style={
              bodyLines
                ? ({
                    display: "-webkit-box",
                    WebkitBoxOrient: "vertical",
                    WebkitLineClamp: bodyLines,
                  } as React.CSSProperties)
                : undefined
            }
          >
            {body}
          </p>
        ) : null}

        {timestamp != null ? (
          <span className="text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-secondary)]">
            {timestamp}
          </span>
        ) : null}

        {actions != null ? (
          <div className="w-full pt-[var(--c3-style-spacing-8)]">{actions}</div>
        ) : null}
      </div>

      {/* Read Indicator column — fixed 8px wide, vertically centered against the
          header. Always reserved (when `reserveIndicator`) so read and unread
          rows align; the accent dot only paints when `unread`. */}
      {unread || reserveIndicator ? (
        <span className="flex w-2 shrink-0 items-center self-stretch" aria-hidden={!unread}>
          {unread ? (
            <>
              <span className="size-2 rounded-full bg-[var(--c3-style-basic-fg-accent)]" />
              <span className="sr-only">Unread</span>
            </>
          ) : null}
        </span>
      ) : null}
    </div>
  )
}

/* -----------------------------------------------------------------------------
   NotificationCard — the free-standing notification card (Figma _Notification
   Card 46439-43173, Type=Idle: node 46439-35526).

   400px wide; a `Card / Card Base` surface: bg-overlay, 1px border-border, 6px
   radius, and the Shadow/default/lg drop shadow. Card Slot padding 16px wraps a
   NotificationContent whose trailing action is the X (close) Ghost Icon Button.

   NOTE: the Figma set's "1 Card Behind" / "2 cards behind" variants are NOT
   separate cards to build — they only exist so the design can show the cards
   scaling down inside a stack. NotificationStack renders every stacked card with
   this same surface and handles the receding scale/fade itself.
   --------------------------------------------------------------------------- */

type NotificationCardProps = Omit<React.ComponentProps<"div">, "title"> &
  Pick<
    NotificationContentProps,
    "title" | "body" | "timestamp" | "icon" | "avatarSrc" | "actions" | "unread" | "bodyLines"
  > & {
    /** Dismiss handler for the trailing X (close) Ghost Icon Button. The button
     *  is always drawn (Figma always draws it); pass a handler to make it work. */
    onClose?: () => void
    /** Override / omit the trailing header action. Defaults to the X close button. */
    action?: React.ReactNode
  }


function NotificationCard({
  className,
  title,
  body = "",
  timestamp,
  icon,
  avatarSrc,
  actions,
  unread,
  bodyLines = 2,
  onClose,
  action,
  ...props
}: NotificationCardProps) {
  const closeButton =
    action !== undefined ? (
      action
    ) : (
      <Button
        variant="ghost"
        appearance="neutral"
        size="icon-sm"
        aria-label="Dismiss"
        onClick={onClose}
      >
        <X />
      </Button>
    )

  return (
    <div data-slot="notification-card" className={cn(notificationCardSurface, "font-sans", className)} {...props}>
      <NotificationContent
        title={title}
        body={body}
        bodyLines={bodyLines}
        timestamp={timestamp}
        icon={icon}
        avatarSrc={avatarSrc}
        action={closeButton}
        actions={actions}
        unread={unread}
      />
    </div>
  )
}

export { NotificationContent, NotificationCard }
export type { NotificationContentProps, NotificationCardProps }
