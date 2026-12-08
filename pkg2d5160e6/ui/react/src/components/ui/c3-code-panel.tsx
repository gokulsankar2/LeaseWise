import * as React from "react"
import { ArrowLeft, ArrowRight, Fullscreen, List, Minimize, RotateCw } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import { BrowserTabBar, type BrowserTabBarProps } from "./browser-tab-bar"

/**
 * C3 Code Panel — a windowed, multi-tab tool container (C3 Code).
 *
 * ⚠️ BETA (graduation: Beta). Structure is grounded to Figma; the panel-management
 * interactions (drag a tab out to a new Panel, move Panels in the grid, span a
 * row/column) are a specified model, not drawn — wire them at the call site.
 *
 * FIGMA (C3-Ion-Library---9.x): C3 Code Panel set 52537-160158 (renamed from "Panel" in Figma) — axis `Variant`
 * {Standard Page 52537:159108, App Preview 52537:160159, Empty State 52537:162027}.
 * All three share the window surface + Browser Tab Bar; the three variants differ
 * in what fills the window — so the embedded page is a SLOT (`children`), NOT a
 * Panel variant. BUT the chrome is NOT identical across all three (re-grounded
 * 2026-10-06): the `App Preview` variant adds a browser-chrome ADDRESS BAR row
 * (Figma `Action Bar / Action Bar Base` 52537:160290) between the tab bar and the
 * content, and floats the embedded app as a shadowed "window" inside a `bg-neutral`
 * content area. Those two App-Preview-only pieces are expressed as the `addressBar`
 * slot + `contentBackground="neutral"` (both default off), so a plain
 * Standard Page / Empty State renders exactly as before.
 *
 * Structure (read from 52537:159108):
 *   - A window surface = Figma Container (52537:152655), full-bleed content
 *     (no header/footer): bg-page (#fafafa), 1px border-border, radius-6,
 *     overflow-clip. NOTE: the shipped <Container> is bg-primary (white); the
 *     Panel surface is bg-page, so the window is built here directly and the
 *     relationship is documented rather than forcing the Container component.
 *   - A Browser Tab Bar (52537:152657) across the top — the shipped
 *     <BrowserTabBar> with `EditorTab`s. Its Overflow Actions carry the default
 *     List button PLUS a maximize Toggle Icon Button Ghost (52537:152663, icon
 *     `fullscreen`) — surfaced here as the `maximized` / `onMaximizedChange` API.
 *   - The embedded page (Page Framework / Base) in the content area below the bar
 *     = `children` (bg-page). Pass an AppShell-less page (its own side nav / page
 *     header / content) WITHOUT its own Top Nav Bar (B) — the Panel's tab bar +
 *     the C3 Code Top Nav Bar already supply that chrome.
 *
 * App Preview variant (52537:160159) — the exception. It previews the application
 * the USER is building — a separate, standalone app — so it IS shown complete
 * (with its own Top Nav Bar) inside browser chrome:
 *   - `addressBar` — the Action Bar Base row (52537:160290): a 40px white,
 *     bottom-bordered bar whose Left Actions hold three ghost icon buttons
 *     (back / forward / refresh) then the URL (http:// in fg-secondary, the host
 *     in fg-primary). `C3CodePanelAddressBar` builds exactly that from a `url` + nav
 *     handlers; pass any node for a custom bar.
 *   - `contentBackground="neutral"` — the content area is `bg-neutral` (#d4d4d4)
 *     with 24px padding (52537:160291); the embedded app is a shadowed window.
 *
 * Figma → code:
 *   - `Variant` variants → NOT a prop (the embedded page is `children`); App
 *     Preview's extra chrome is `addressBar` + `contentBackground`.
 *   - Browser Tabs slot → `tabs` (the `EditorTab`s). Tab Action `+` → the bar's
 *     default (overridable via `tabAction`/`onTabAction`).
 *   - Overflow List button → `onOverflowAction`; maximize toggle → `maximized` +
 *     `onMaximizedChange` (adds extra overflow actions via `overflowActions`).
 *   - Action Bar Base 52537:160290 → `addressBar` (+ `C3CodePanelAddressBar`).
 *   - Content area fill 52537:160291 → `contentBackground`.
 *
 * Tailwind-only (no SCSS, no cva). Composes BrowserTabBar + Button.
 */

type C3CodePanelProps = Omit<React.ComponentProps<"section">, "title"> & {
  /**
   * The tab strip — `EditorTab`s (Figma `Browser Tabs` slot). Dragging a tab out
   * to create a new Panel and moving tabs between Panels are call-site behaviors.
   */
  tabs?: React.ReactNode
  /** The embedded page shown below the tab bar (Figma `Page Framework / Base`). */
  children?: React.ReactNode
  /** Figma `Show Tab Action`. Default `true` — the `+` new-tab button. */
  showTabAction?: boolean
  /** Figma `Tab Action` slot. Default: the BrowserTabBar `+` button. */
  tabAction?: React.ReactNode
  /** Click handler for the default `+` tab action. */
  onTabAction?: () => void
  /** Click handler for the default overflow `List` (all-tabs) button. */
  onOverflowAction?: () => void
  /**
   * Extra overflow actions placed BEFORE the maximize toggle. Default: the
   * BrowserTabBar `List` button. The maximize toggle is always appended (see
   * `showMaximize`).
   */
  overflowActions?: React.ReactNode
  /** Figma maximize Toggle Icon Button Ghost (52537:152663). Default `true`. */
  showMaximize?: boolean
  /**
   * Maximize toggle state (`aria-pressed`). `true` = the Panel is maximized to the
   * full work area (the C3 Code Chat Panel is hidden by the layout). Default
   * `false`. The toggle shows `Fullscreen` when `false`, `Minimize` when `true`.
   */
  maximized?: boolean
  /** Fired when the maximize toggle is clicked, with the next `maximized` value. */
  onMaximizedChange?: (maximized: boolean) => void
  /** Accessible name for the maximize toggle. Default derived from `maximized`. */
  maximizeLabel?: string
  /** Accessible name for the tablist, forwarded to BrowserTabBar. Default `"Tabs"`. */
  tabListLabel?: BrowserTabBarProps["tabListLabel"]
  /** Reorder the tabs by drag / Ctrl+Shift+←/→ — forwarded to BrowserTabBar `onTabMove`. */
  onTabMove?: BrowserTabBarProps["onTabMove"]
  /**
   * App-Preview-only browser-chrome row (Figma Action Bar Base 52537:160290),
   * rendered between the tab bar and the content. Default none. Use
   * `<C3CodePanelAddressBar url=… />` for the grounded back/forward/refresh + URL bar,
   * or pass any node. A Standard Page / Empty State Panel omits this.
   */
  addressBar?: React.ReactNode
  /**
   * Content-area fill (Figma window content 52537:152658 vs App Preview 52537:160291).
   * `"page"` (default) = `bg-page`, flush — the embedded page fills the window.
   * `"neutral"` = `bg-neutral` (#d4d4d4) with 24px padding — the App Preview
   * variant, where the embedded standalone app floats as a shadowed window.
   */
  contentBackground?: "page" | "neutral"
}

function C3CodePanel({
  tabs,
  children,
  showTabAction = true,
  tabAction,
  onTabAction,
  onOverflowAction,
  overflowActions,
  showMaximize = true,
  maximized = false,
  onMaximizedChange,
  maximizeLabel,
  tabListLabel = "Tabs",
  onTabMove,
  addressBar,
  contentBackground = "page",
  className,
  ...props
}: C3CodePanelProps) {
  const maximizeToggle = showMaximize ? (
    <Button
      variant="ghost"
      appearance="neutral"
      size="icon-sm"
      aria-pressed={maximized}
      aria-label={maximizeLabel ?? (maximized ? "Restore Panel" : "Maximize Panel")}
      onClick={() => onMaximizedChange?.(!maximized)}
    >
      {maximized ? <Minimize /> : <Fullscreen />}
    </Button>
  ) : null

  return (
    <section
      data-slot="c3-code-panel"
      data-maximized={maximized || undefined}
      className={cn(
        // Window surface = Figma Container 52537:152655 (full-bleed content, no
        // header): bg-page, 1px border-border, radius-6, clipped. Border is a
        // plain 1px CSS border here (the window takes its own box; unlike the
        // shipped Container's inside-stroke, there is no fixed-size spec to match).
        "flex min-h-0 min-w-0 flex-col overflow-hidden",
        "rounded-[var(--c3-style-border-radius-6)] border border-[var(--c3-style-basic-border-border)]",
        "bg-[var(--c3-style-basic-bg-page)]",
        className,
      )}
      {...props}
    >
      {/* Browser Tab Bar (52537:152657) — EditorTabs + `+` + overflow (List + maximize). */}
      <BrowserTabBar
        tabListLabel={tabListLabel}
        onTabMove={onTabMove}
        showTabAction={showTabAction}
        tabAction={tabAction}
        onTabAction={onTabAction}
        overflowActions={
          <>
            {/* Figma overflow actions (52537:152657 → Overflow Actions): a List
                "all tabs" ghost button then the maximize toggle. Panel builds the
                set explicitly so the toggle is always present and last. */}
            {overflowActions ?? (
              <Button
                variant="ghost"
                appearance="neutral"
                size="icon-sm"
                aria-label="All Tabs"
                onClick={onOverflowAction}
              >
                <List />
              </Button>
            )}
            {maximizeToggle}
          </>
        }
      >
        {tabs}
      </BrowserTabBar>

      {/* App-Preview-only browser-chrome row (Action Bar Base 52537:160290),
          between the tab bar and the content. Omitted for Standard Page / Empty State. */}
      {addressBar}

      {/* Embedded page (Page Framework / Base, I52537:152658): fills + scrolls within
          the window. Pass a page WITHOUT its own Top Nav Bar (B).
          This is the SINGLE scroll container for the embedded page: the tab bar
          above stays pinned while the whole page (its header, cards, lists, …)
          scrolls here as one. The embedded page must therefore NOT add its own
          inner scroller — a nested scroller would give the list its own
          scrollbar instead of scrolling the page as a whole.
          contentBackground="neutral" is the App Preview content area (52537:160291):
          bg-neutral (#d4d4d4) + 24px padding, so the embedded standalone app floats
          as a shadowed window. */}
      <div
        data-slot="c3-code-panel-content"
        data-content-background={contentBackground}
        className={cn(
          // `@container/c3-code-panel`: a size container so the embedded page's responsive
          // classes can key off the PANEL's width (`@md/c3-code-panel:…`, or plain `@md:…`
          // with no nearer container) — a Panel is usually far narrower than the
          // viewport, so viewport breakpoints (`md:`) pick the wrong layout here.
          // `*:min-w-0`: the embedded page can always shrink to the window (a flex
          // child's default `min-width: auto` would otherwise lay it out at its
          // content's min-content width and the window would clip it).
          "@container/c3-code-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto *:min-w-0",
          contentBackground === "neutral"
            ? "items-stretch bg-[var(--c3-style-basic-bg-neutral)] p-[var(--c3-style-spacing-24)]"
            : "bg-[var(--c3-style-basic-bg-page)]",
        )}
      >
        {contentBackground === "neutral" ? (
          // App Preview (52537:160291): the embedded standalone app floats as a
          // shadowed, rounded window (radius-6, Shadow/default/2xl). Panel owns
          // this window so every consumer gets the same chrome AND the same
          // shrink-to-fit behavior (`min-w-0` here + `*:min-w-0` on the app root).
          <div
            data-slot="c3-code-panel-window"
            className="flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-[var(--c3-style-border-radius-6)] shadow-[var(--c3-style-shadow-default-2xl)] *:min-w-0"
          >
            {children}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  )
}

type C3CodePanelAddressBarProps = Omit<React.ComponentProps<"div">, "children"> & {
  /**
   * The address shown after the nav buttons. A string renders the Figma split:
   * the `http://` scheme in `fg-secondary` and the rest in `fg-primary`
   * (52537:160285). Pass a node for full control.
   */
  url: React.ReactNode
  /** Back / forward / refresh handlers (Figma Left Actions ghost buttons 52537:160281–283). */
  onBack?: () => void
  onForward?: () => void
  onRefresh?: () => void
  /** Disable the back / forward buttons (no history either direction). Default false. */
  backDisabled?: boolean
  forwardDisabled?: boolean
}

/** Split a `scheme://rest` URL into the Figma two-tone label (scheme secondary, host primary). */
function AddressBarUrl({ url }: { url: React.ReactNode }) {
  if (typeof url !== "string") return <>{url}</>
  const match = url.match(/^([a-z][a-z0-9+.-]*:\/\/)(.*)$/i)
  if (!match) return <span className="text-[var(--c3-style-basic-fg-primary)]">{url}</span>
  return (
    <>
      {match[1]}
      <span className="text-[var(--c3-style-basic-fg-primary)]">{match[2]}</span>
    </>
  )
}

/**
 * C3 Code Panel Address Bar — the App Preview browser-chrome row (Figma Action Bar Base
 * 52537:160290): a 40px white, bottom-bordered bar whose Left Actions are three
 * ghost icon buttons (back `ArrowLeft` 52537:160281 / forward `ArrowRight`
 * 52537:160282 / refresh `RotateCw` 52537:160283) followed by the URL
 * (`http://` fg-secondary, host fg-primary — 52537:160285). The Right Actions
 * slot is drawn empty in the node. Pass to `<C3CodePanel addressBar={…} />`.
 */
function C3CodePanelAddressBar({
  url,
  onBack,
  onForward,
  onRefresh,
  backDisabled = false,
  forwardDisabled = false,
  className,
  ...props
}: C3CodePanelAddressBarProps) {
  return (
    <div
      data-slot="c3-code-panel-address-bar"
      className={cn(
        // Action Bar Base 52537:160290: 40px, bg-primary, 1px bottom border, p-6.
        "flex h-[40px] w-full shrink-0 items-center gap-[var(--c3-style-spacing-8)] overflow-hidden",
        "border-b border-solid border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-primary)]",
        "px-[var(--c3-style-spacing-6)]",
        className,
      )}
      {...props}
    >
      <div className="flex shrink-0 items-center gap-[var(--c3-style-spacing-8)]">
        <Button
          variant="ghost"
          appearance="neutral"
          size="icon-sm"
          aria-label="Back"
          disabled={backDisabled}
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
        <Button
          variant="ghost"
          appearance="neutral"
          size="icon-sm"
          aria-label="Forward"
          disabled={forwardDisabled}
          onClick={onForward}
        >
          <ArrowRight />
        </Button>
        <Button
          variant="ghost"
          appearance="neutral"
          size="icon-sm"
          aria-label="Refresh"
          onClick={onRefresh}
        >
          <RotateCw />
        </Button>
      </div>
      {/* URL (52537:160285): P2 14/20, fg-secondary scheme + fg-primary host; truncates. */}
      <span className="min-w-0 flex-1 truncate font-sans text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]">
        <AddressBarUrl url={url} />
      </span>
    </div>
  )
}

export { C3CodePanel, C3CodePanelAddressBar }
export type { C3CodePanelProps, C3CodePanelAddressBarProps }
