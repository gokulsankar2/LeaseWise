import * as React from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import "./breadcrumbs.scss"

/**
 * c3 Breadcrumbs — a data-driven navigation trail.
 * Figma: Breadcrumbs container 3771-68266 + Breadcrumb Button 43597-19162.
 *
 * Pass an ordered `items` array; the component renders the trail, the "/"
 * separators, and the current-item styling for you:
 *   - Fewer than 2 levels → renders nothing (a single page needs no trail).
 *   - 5 or more levels → collapses the middle into an overflow crumb:
 *       first / … / second-to-last / last
 *     The "…" crumb is interactive: clicking it opens a DropdownMenu listing the
 *     hidden middle crumbs (Figma Overflow Dropdown, node 52616-102280), each a
 *     DropdownMenuItem that navigates to that crumb (its href / onClick).
 *     Pass `onOverflowClick` to OVERRIDE this with custom behavior (the "…" then
 *     renders as a plain button firing that handler, no built-in menu).
 *   - The last item is the current page: darker (fg-neutral), marked
 *     aria-current="page". Non-interactive by default; give it `onClick` /
 *     `href` to make it actionable (e.g. a branch crumb with `hasDropdown`
 *     that opens a menu) — it then takes the Hover state (fg-primary +
 *     underline) like any link crumb.
 *
 * Figma maps (Breadcrumb Button):
 *   State  Unselected → link (fg-secondary), Selected → current (fg-neutral),
 *          Hover → fg-primary + underline (handled in scss).
 *   Type   Default → normal crumb; Emphasized → `emphasized` item flag (H6
 *          Medium + 0.1px tracking; Figma defines this for lg only); Overflow
 *          → the collapsed "..." crumb.
 *   Size   md / lg → Body/P3 (12/16) / Body/P2 (14/20). Leading icon 14px and
 *          dropdown chevron 16px in BOTH sizes (per Figma).
 *
 * Color/spacing tokens live in breadcrumbs.scss — see
 * references/scss-bem-convention.md. Tailwind here owns layout + typography.
 */
type BreadcrumbsSize = "md" | "lg"

type BreadcrumbItemData = {
  /** The crumb's visible text (or node). */
  label: React.ReactNode
  /** Renders the crumb as a link. Omit for a plain (button/static) crumb. */
  href?: string
  /** Click handler — renders a <button> crumb when there's no href. */
  onClick?: React.MouseEventHandler
  /** Optional leading icon (lucide-react). Sized 14px (Figma left icon). */
  leadingIcon?: React.ReactNode
  /** Optional trailing outline Badge pill — pass its label/content. */
  badge?: React.ReactNode
  /** Renders a trailing chevron, e.g. for a crumb that opens a menu. */
  hasDropdown?: boolean
  /**
   * Emphasized crumb (Figma Type=Emphasized): label in H6 Medium + 0.1px
   * tracking instead of Body Regular. Figma defines this for the lg size only.
   */
  emphasized?: boolean
}

type BreadcrumbsProps = Omit<React.ComponentProps<"nav">, "children"> & {
  items: BreadcrumbItemData[]
  size?: BreadcrumbsSize
  /**
   * Handler for the collapsed overflow ("...") crumb. When provided, the
   * overflow renders as a plain interactive button firing this handler INSTEAD
   * of the built-in dropdown (Figma Overflow type, which has a hover state) —
   * use it when you need custom behavior rather than the default menu of hidden
   * crumbs. Omit it to get the built-in DropdownMenu (Figma 52616-102280).
   */
  onOverflowClick?: React.MouseEventHandler
  /**
   * Render a leading "/" separator before the FIRST crumb too (not just between
   * crumbs). Default `false` — a normal trail (Home / Page / Current) does not
   * lead with a slash. Figma's C3 Code Editor breadcrumb (node 46149-17372) sets
   * every Breadcrumb Button's `showSlash=true`, so it opts in with this flag to
   * get "/ Object / Branch". With this flag on, a single item renders too
   * ("/ Object" — Figma C3 Code Editor (Not Connected to Github), 52502-93341).
   */
  showLeadingSeparator?: boolean
}

// Typography is Tailwind's job; SCSS owns color + spacing tokens.
// Figma uses the Body ramp (Regular 400): lg = Body/P2 (14/20), md = Body/P3 (12/16).
const SIZE_TEXT: Record<BreadcrumbsSize, string> = {
  md: "text-c3-regular-body-p3",
  lg: "text-c3-regular-body-p2",
}
// Emphasized (Figma Type=Emphasized): H6 = 14px Medium + 0.1px tracking (lg only in Figma).
const EMPHASIZED_TEXT = "text-c3-regular-heading-h6"
// Figma icon sizes are fixed across md/lg: leading icon 14px, dropdown chevron 16px.
const LEADING_ICON_SLOT = "[&_svg]:size-[14px]"
const CHEVRON_SIZE = "size-4" // 16px

// Sentinel for the collapsed middle. Distinct object identity, never a real item.
const ELLIPSIS = Symbol("breadcrumbs-ellipsis")
type Renderable = BreadcrumbItemData | typeof ELLIPSIS

// Navigate to a crumb picked from the overflow menu. The menu gives us no DOM
// event, so we hand the item's onClick a minimal synthetic event whose
// preventDefault/stopPropagation are no-ops — real consumers call these (e.g.
// `onClick: (e) => { e.preventDefault(); navigate(); }`), so they must not throw.
// With no onClick but an href, we navigate directly (an anchor's default).
function selectHiddenCrumb(item: BreadcrumbItemData) {
  if (item.onClick) {
    const noop = () => {}
    item.onClick({
      preventDefault: noop,
      stopPropagation: noop,
    } as unknown as React.MouseEvent<HTMLElement>)
    return
  }
  if (item.href) window.location.assign(item.href)
}

// React 19: ref flows through React.ComponentProps<"nav"> + spread — no forwardRef needed.
function Breadcrumbs({ className, items, size, onOverflowClick, showLeadingSeparator = false, ...props }: BreadcrumbsProps) {
  // A single page (or empty) has no trail to show — UNLESS the trail leads with a
  // "/" (showLeadingSeparator): then it continues a context drawn before it (the
  // C3 Code Editor Top Nav Bar's logo), and one level is a real trail. Figma
  // Type=C3 Code Editor (Not Connected to Github), node 52502-93341, draws a
  // Breadcrumbs instance with exactly one level ("/ Application Name").
  if (items.length < (showLeadingSeparator ? 1 : 2)) return null

  const resolvedSize: BreadcrumbsSize = size ?? "md"
  const textClass = SIZE_TEXT[resolvedSize]

  // Collapse the middle once we hit 5+ levels: first / … / second-to-last / last.
  // The … stands in for the hidden middle crumbs (everything between the first and
  // the last two); the overflow dropdown lists exactly these, in trail order
  // (Figma Overflow Dropdown, node 52616-102280 — Folder 2 / 3 / 4).
  const collapsed = items.length >= 5
  const hiddenItems: BreadcrumbItemData[] = collapsed
    ? items.slice(1, items.length - 2)
    : []
  const visible: Renderable[] = collapsed
    ? [items[0], ELLIPSIS, items[items.length - 2], items[items.length - 1]]
    : items

  return (
    <nav
      data-slot="breadcrumbs"
      data-size={resolvedSize}
      aria-label="Breadcrumb"
      className={cn("breadcrumbs", `breadcrumbs--size-${resolvedSize}`, className)}
      {...props}
    >
      <ol className="breadcrumbs__list">
        {visible.map((entry, i) => {
          const separator =
            i > 0 || showLeadingSeparator ? (
              <li
                key={`sep-${i}`}
                aria-hidden="true"
                className={cn("breadcrumbs__separator inline-flex items-center", textClass)}
              >
                /
              </li>
            ) : null

          if (entry === ELLIPSIS) {
            // Figma Overflow type is an interactive crumb (has a hover state).
            // Default: the "…" opens a DropdownMenu of the hidden middle crumbs
            // (Figma Overflow Dropdown, 52616-102280). Pass `onOverflowClick` to
            // OVERRIDE with a plain button firing a custom handler instead.
            const overflow = onOverflowClick ? (
              <button
                type="button"
                onClick={onOverflowClick}
                aria-label="Show hidden breadcrumbs"
                className={cn("breadcrumbs__link inline-flex items-center", textClass)}
              >
                ...
              </button>
            ) : (
              // Built-in menu: the trigger is the "…" crumb (a compact button, so
              // the menu sizes to its content — matchTriggerWidth off, Figma's
              // 200px menu is wider than the glyph). align="start"/side="bottom"
              // are the defaults, matching the node (menu hangs under the "…").
              <DropdownMenu>
                <DropdownMenuTrigger>
                  <button
                    type="button"
                    aria-label="Show hidden breadcrumbs"
                    className={cn("breadcrumbs__link inline-flex items-center", textClass)}
                  >
                    ...
                  </button>
                </DropdownMenuTrigger>
                {hiddenItems.map((hidden, h) => (
                  <DropdownMenuItem
                    key={h}
                    value={`overflow-${h}`}
                    label={hidden.label}
                    leftIcon={hidden.leadingIcon}
                    onSelect={() => selectHiddenCrumb(hidden)}
                  />
                ))}
              </DropdownMenu>
            )
            return (
              <React.Fragment key="ellipsis">
                {separator}
                <li className="breadcrumbs__item inline-flex items-center">{overflow}</li>
              </React.Fragment>
            )
          }

          const isLast = i === visible.length - 1
          const labelClass = entry.emphasized ? EMPHASIZED_TEXT : textClass
          // Figma Type=Emphasized labels are fg-primary (#0a0a0a), a step darker
          // than a normal link (fg-secondary) or the current crumb (fg-neutral).
          const emphasizedClass = entry.emphasized ? "breadcrumbs__link--emphasized" : ""
          const inner = (
            <>
              {entry.leadingIcon ? (
                <span
                  aria-hidden="true"
                  className={cn("breadcrumbs__icon inline-flex items-center", LEADING_ICON_SLOT)}
                >
                  {entry.leadingIcon}
                </span>
              ) : null}
              <span className={cn("breadcrumbs__label", labelClass)}>{entry.label}</span>
              {entry.badge != null ? (
                <Badge variant="soft" appearance="neutral" shape="square" size="sm">
                  {entry.badge}
                </Badge>
              ) : null}
              {entry.hasDropdown ? (
                <ChevronDown
                  aria-hidden="true"
                  className={cn("breadcrumbs__chevron", CHEVRON_SIZE)}
                />
              ) : null}
            </>
          )

          let crumb: React.ReactNode
          if (isLast && (entry.href || entry.onClick)) {
            // An ACTIONABLE current crumb — e.g. the C3 Code Editor's branch
            // crumb (Figma 47086-42510, Show Dropdown) that opens a branch menu.
            // Rest = Selected (fg-neutral, via __current); hover/focus = the
            // Breadcrumb Button Hover state (fg-primary + underline, via __link).
            const currentLinkClass = cn(
              "breadcrumbs__link breadcrumbs__current inline-flex items-center",
              textClass,
              emphasizedClass,
            )
            crumb = entry.href ? (
              <a href={entry.href} onClick={entry.onClick} aria-current="page" className={currentLinkClass}>
                {inner}
              </a>
            ) : (
              <button type="button" onClick={entry.onClick} aria-current="page" className={currentLinkClass}>
                {inner}
              </button>
            )
          } else if (isLast) {
            crumb = (
              <span
                aria-current="page"
                className={cn("breadcrumbs__current inline-flex items-center", textClass, emphasizedClass)}
              >
                {inner}
              </span>
            )
          } else if (entry.href) {
            crumb = (
              <a
                href={entry.href}
                onClick={entry.onClick}
                className={cn("breadcrumbs__link inline-flex items-center", textClass, emphasizedClass)}
              >
                {inner}
              </a>
            )
          } else if (entry.onClick) {
            crumb = (
              <button
                type="button"
                onClick={entry.onClick}
                className={cn("breadcrumbs__link inline-flex items-center", textClass, emphasizedClass)}
              >
                {inner}
              </button>
            )
          } else {
            crumb = (
              <span className={cn("breadcrumbs__link breadcrumbs__link--static inline-flex items-center", textClass, emphasizedClass)}>
                {inner}
              </span>
            )
          }

          return (
            <React.Fragment key={i}>
              {separator}
              <li className="breadcrumbs__item inline-flex items-center">{crumb}</li>
            </React.Fragment>
          )
        })}
      </ol>
    </nav>
  )
}

export { Breadcrumbs }
export type { BreadcrumbsSize, BreadcrumbItemData }
