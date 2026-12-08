import * as React from "react"
import { ArrowLeft, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./button"

/**
 * The default brand mark — the C3 AI logo (Figma node 45686-1154 / vector
 * 45686-1152). Rendered when no `logo` prop is supplied. `currentColor` fill so
 * it inherits the logo slot's fg-primary (and flips with the theme); Figma paints
 * it basic-fg-primary #0a0a0a.
 */
function C3Logo(props: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M0 0H32V32H0V28.4444L28.4444 28.4444V17.7778H7.11111V14.2222H28.4444V3.55555L0 3.55556V0Z"
        fill="currentColor"
      />
      <path
        d="M24.8889 7.11111H0V24.8889H24.8889V21.3333H3.55556V10.6667H24.8889V7.11111Z"
        fill="currentColor"
      />
    </svg>
  )
}

type TopNavBarAppearance = "default" | "code-editor"

/**
 * c3 TopNavBar — verified against Figma node 4103-4910 (five Type variants).
 *
 * The application chrome bar at the top of every screen: a 48px-tall, full-width
 * bar. Figma defines FIVE types (not "search vs tabs"):
 *
 *   Default              (43610-39700) — logo + app name (left); global actions
 *                        + avatar (right); no center. bg-primary, 1px bottom rule.
 *   With Object          (46910-16741) — Default + an object title/breadcrumb in
 *                        the LEFT header (after the app name), and an "object
 *                        actions" cluster (e.g. Secondary + Primary buttons) with
 *                        a full-height (48px) 1px vertical separator before the
 *                        global actions.
 *   C3 Code Editor       (43610-40351) — logo + Breadcrumbs (left, no app name);
 *   (Connected to Github)  object actions (Default View · Share · Deploy ·
 *                        settings) + a 28px separator + global actions (right).
 *                        bg-primary with NO bottom rule; header gap 8px
 *                        (`appearance="code-editor"`).
 *   C3 Code Editor       (52502-93337) — same as Connected, but the Breadcrumbs
 *   (Not Connected to      have one level and are followed by a 16px vertical
 *   Github)              separator (Separator Padding=4px) + a "Connect to
 *                        Github" ghost Button (`headerAction`).
 *   Full Page Modal      (47128-95964) — a back-arrow ghost button + modal title
 *   (Uncommon)           (left) and a single close (X) on the right, in place of
 *                        the brand/actions (`modalTitle` + onBack/onClose).
 *
 * These are expressed through slots + a couple of flags rather than a `type`
 * enum, so the bar can host any combination Figma draws without a variant prop
 * that only gates a child:
 *   - brand      logo + appName (+ optional `headerExtra` after the name, e.g. a
 *                Breadcrumb Button / Breadcrumbs — Figma puts the object/page
 *                title HERE in the left header, not the center)
 *   - headerAction  a header-level action after `headerExtra`, preceded by an
 *                   automatic 16px vertical separator (C3 Code Editor Not
 *                   Connected → "Connect to Github")
 *   - objectActions  context actions rendered just before a 1px vertical
 *                    separator, ahead of the global `actions`
 *   - actions    right-aligned global action group: ghost icon Buttons, avatar last
 *
 * There is NO center slot: no Figma type draws centered content (the C3 Code
 * Editor's former centered Tabs row was removed from the Figma set).
 *
 * Padding is symmetric per Figma: pl-16 / pr-16 (both spacing-4), so the logo
 * sits evenly from both edges. The brand/header gap is 16px (spacing-4) — 8px
 * (spacing-2) for the C3 Code Editor types. Color/border live inline via tokens.
 */
function TopNavBar({
  className,
  logo,
  appName,
  headerExtra,
  headerAction,
  objectActions,
  actions,
  modalTitle,
  onBack,
  onClose,
  homeHref,
  onHomeClick,
  homeLabel = "Home",
  appearance = "default",
  ...props
}: React.ComponentProps<"header"> & {
  logo?: React.ReactNode
  /** Common Interaction — the logo is the way back to the application's home
   *  page. When `homeHref` (or `onHomeClick`) is set, the logo renders as an
   *  `<a>` to it. Omit both for a static, non-interactive logo (doc
   *  illustrations). `AppShell` ALWAYS wires this (default `/`), so every
   *  screen composed in the shell gets it by default. */
  homeHref?: string
  /** Click handler for the home link (SPA routing: call `e.preventDefault()`
   *  and route yourself; leave modifier-clicks alone so "open in new tab"
   *  still follows `homeHref`). Setting it alone also makes the logo a link. */
  onHomeClick?: React.MouseEventHandler<HTMLAnchorElement>
  /** Accessible name of the home link (the logo itself is decorative).
   *  Default `"Home"`. */
  homeLabel?: string
  /** Application name; typeset text-c3-bold-heading-h6, fg-primary. */
  appName?: React.ReactNode
  /** Extra left-header content after the app name — the object/page title as a
   *  Breadcrumb Button or Breadcrumbs (Figma With Object / C3 Code Editor). */
  headerExtra?: React.ReactNode
  /** A header-level action after `headerExtra`, preceded by an automatic 16px
   *  vertical separator (Figma C3 Code Editor (Not Connected to Github),
   *  52502-93337: Separator Padding=4px + "Connect to Github" ghost Button). */
  headerAction?: React.ReactNode
  /** Context actions rendered before a 1px vertical separator, ahead of the
   *  global `actions` (Figma "Object Actions": Secondary + Primary, or the C3
   *  Code Editor's Default View · Share · Deploy · settings). */
  objectActions?: React.ReactNode
  /** Right-aligned global action group: ghost icon Buttons, avatar last. */
  actions?: React.ReactNode
  /** Full Page Modal header: renders a back-arrow ghost button + this title on
   *  the left and a close (X) on the right, replacing brand/actions. */
  modalTitle?: React.ReactNode
  onBack?: () => void
  onClose?: () => void
  /** `default` = bg-primary + 1px bottom rule, 16px header gap, 48px object-
   *  actions separator (Default / With Object). `code-editor` = bg-primary with
   *  NO bottom rule, 8px header gap, 28px object-actions separator (Figma C3
   *  Code Editor types, 43610-40351 / 52502-93337). */
  appearance?: TopNavBarAppearance
}) {
  const isModal = modalTitle !== undefined
  const isCodeEditor = appearance === "code-editor"
  const logoIsHomeLink = homeHref !== undefined || onHomeClick !== undefined
  const logoClass =
    "inline-flex shrink-0 items-center text-[var(--c3-style-basic-fg-primary)] [&_svg]:size-[18px]"

  const barClass = cn(
    "relative flex h-12 w-full items-center bg-[var(--c3-style-basic-bg-primary)] pl-[var(--c3-style-spacing-16)] pr-[var(--c3-style-spacing-16)]",
    !isCodeEditor && "border-b border-[var(--c3-style-basic-border-border)]",
    className,
  )

  // Full Page Modal (Uncommon) — back-arrow + title on the left, close on the
  // right. pl-8 in Figma (node 47128-95964), tighter than the standard pl-14.
  if (isModal) {
    return (
      <header
        data-slot="top-nav-bar"
        data-appearance={appearance}
        className={cn(barClass, "pl-[var(--c3-style-spacing-8)]")}
        {...props}
      >
        <div className="top-nav-bar__brand flex min-w-px flex-1 items-center gap-[var(--c3-style-spacing-8)]">
          <Button
            variant="ghost"
            appearance="neutral"
            size="icon-sm"
            aria-label="Back"
            onClick={onBack}
          >
            <ArrowLeft />
          </Button>
          <span className="text-c3-bold-heading-h6 whitespace-nowrap text-[var(--c3-style-basic-fg-primary)]">
            {modalTitle}
          </span>
        </div>
        <div className="top-nav-bar__actions flex items-center justify-end">
          <Button
            variant="ghost"
            appearance="neutral"
            size="icon-sm"
            aria-label="Close"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
      </header>
    )
  }

  return (
    <header data-slot="top-nav-bar" data-appearance={appearance} className={barClass} {...props}>
      {/* Header gap: 16px (Default 43718-33150 / With Object 46910-16742) vs 8px
          (C3 Code Editor 43718-33162 / 52502-93338).
          Responsiveness: the brand column is the one that GIVES when the bar runs
          out of room — it is `flex-1 min-w-0` so it can shrink below its content's
          intrinsic width, and `overflow-hidden` clips (so a too-long breadcrumb/
          app name truncates in place instead of bleeding across into the actions
          column). The right-side actions column is content-sized (`shrink-0`), so
          its fixed-width buttons + avatar keep priority and never get squeezed into
          an overflow that collides with the brand (the overlap bug). */}
      <div
        className={cn(
          "top-nav-bar__brand flex min-w-0 flex-1 items-center overflow-hidden",
          isCodeEditor ? "gap-[var(--c3-style-spacing-8)]" : "gap-[var(--c3-style-spacing-16)]",
        )}
      >
        {/* Logo → application home (Common Interaction; user directive
            2026-10-09). Same box/size as the static logo — Figma draws no logo
            state, so the only added chrome is the accessibility focus ring
            (the Link/Button accent ring token, square like Link's focus). */}
        {logoIsHomeLink ? (
          <a
            data-slot="top-nav-bar-logo"
            href={homeHref ?? "/"}
            onClick={onHomeClick}
            aria-label={homeLabel}
            className={cn(
              logoClass,
              "outline-none focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
            )}
          >
            {logo ?? <C3Logo />}
          </a>
        ) : (
          <span data-slot="top-nav-bar-logo" className={logoClass}>
            {logo ?? <C3Logo />}
          </span>
        )}
        {appName ? (
          <span className="text-c3-bold-heading-h6 shrink-0 whitespace-nowrap text-[var(--c3-style-basic-fg-primary)]">
            {appName}
          </span>
        ) : null}
        {headerExtra ? (
          <span className="top-nav-bar__header-extra flex min-w-0 items-center overflow-hidden">
            {headerExtra}
          </span>
        ) : null}
        {headerAction ? (
          <>
            {/* Figma Separator Padding=4px (52502-93410), rotated: a 16px-tall
                1px rule (basic/border/border) with 4px padding either side
                (9px box). The Separator component is horizontal-only, so the
                bar draws the rotated rule itself, as it does for the
                object-actions separator. */}
            <span aria-hidden className="top-nav-bar__header-separator flex h-4 shrink-0 px-[var(--c3-style-spacing-4)]">
              <span className="h-full w-px bg-[var(--c3-style-basic-border-border)]" />
            </span>
            <span className="top-nav-bar__header-action flex shrink-0 items-center">
              {headerAction}
            </span>
          </>
        ) : null}
      </div>

      {/* Right-side actions column — content-sized (`shrink-0`), NOT a competing
          `flex-1`: its fixed-width object actions + global actions keep priority
          and reserve exactly the width they need, so they never get squeezed into
          an overflow that bleeds left into the brand column (the overlap bug). The
          brand column (`flex-1 min-w-0`) absorbs all the shrink instead. */}
      <div className="top-nav-bar__actions flex shrink-0 items-center justify-end gap-[var(--c3-style-spacing-16)]">
        {objectActions ? (
          <>
            <div className="top-nav-bar__object-actions flex items-center gap-[var(--c3-style-spacing-8)]">
              {objectActions}
            </div>
            {/* 1px vertical separator between object actions and global actions.
                With Object (46910-16741 → Separator 47067-27769) spans the FULL
                48px bar (h-12); the C3 Code Editor types (Separator 47515-78064)
                are 28px tall (h-7). */}
            <span
              aria-hidden
              className={cn(
                "top-nav-bar__separator w-px shrink-0 bg-[var(--c3-style-basic-border-border)]",
                isCodeEditor ? "h-7" : "h-12",
              )}
            />
          </>
        ) : null}
        {/* Global actions — the avatar is the trailing element in Figma. The Top
            Nav Bar DEFAULTS the user avatar to 28px (sm), per the Top Nav Bar
            component (node 4103-4910, Avatar instance 28×28 in every variant).
            The 28px default is enforced in avatar.scss (`.top-nav-bar__global-actions
            [data-slot=avatar][data-shape=circle]`) so every top-bar avatar is 28px
            regardless of the `size` a consumer does or doesn't pass — the data-slot
            below is the hook that rule targets. */}
        <div className="top-nav-bar__global-actions flex items-center gap-[var(--c3-style-spacing-8)]">
          {actions}
        </div>
      </div>
    </header>
  )
}

export { TopNavBar }
export type { TopNavBarAppearance }
