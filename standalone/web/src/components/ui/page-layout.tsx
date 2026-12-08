import * as React from "react"
import { ArrowLeft } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ActionBar, ActionBarTitle } from "@/components/ui/action-bar"
import { Header } from "@/components/ui/header"
import { PageBanner } from "@/components/ui/page-banner"
import { Breadcrumbs } from "@/components/ui/breadcrumbs"
import type { BreadcrumbItemData } from "@/components/ui/breadcrumbs"

/**
 * c3 Page Layout — the page-level shell (Figma 46127-12390). Supersedes Page
 * Header by owning the whole page frame (header + content), not just the header.
 *
 * A composition shell, not a new primitive: each region delegates to an existing
 * component (Breadcrumbs, Button, ActionGroup, Tabs) or a caller slot.
 *
 * Four independent axes translated from Figma:
 *   headerType   "default" | "compact-bar" | "banner"
 *     default     — stacked band: back button, breadcrumbs, then title (H4) +
 *                   right actions, inside the padded shell.
 *     compact-bar — a full-bleed sticky Action Bar (48px, white, bottom border):
 *                   H5 title + subtitle + badge on the left, actions on the right,
 *                   over a scrolling content area.
 *     banner      — a full-bleed hero: optional bg image, logo + app name,
 *                   greeting (H3) + description. NOT sticky — it scrolls away with
 *                   the content (approved deviation; see below + registry
 *                   parity.notes). Compact-bar and the tab row DO stick.
 *   contentWidth "full" | "form" | "canvas"
 *     full   — content spans the padded width (32px inline / 16px top / 32px bottom).
 *     form   — content constrained to max-w 848px, centered (same 32px bottom pad).
 *     Every non-canvas layout ends with a 32px bottom gap so content never touches
 *     the bottom edge when scrolled all the way down.
 *     canvas — content edge-to-edge, no padding. Figma defines Canvas ONLY with
 *              the compact-bar header; it has no effect under default/banner.
 *   secondaryColumn — a right/left rail; when present the content becomes a
 *                   16-col grid (primary span-12, secondary span-4, 32/16 gaps).
 *   tabs         — a sticky tab row between the header and the content (Figma
 *                   "Contains Tabs = Yes"); pass a <Tabs variant="bordered">.
 *
 * Spacing note: Figma's spacing steps are converted to their px value and the
 * matching c3 token (Figma spacing-8 = 32px → --c3-style-spacing-32; the c3
 * tokens are literal px: spacing-2=2, -4=4, -6=6, -8=8, -12=12, -16=16, -32=32).
 * Colors/tokens are inline Tailwind arbitrary values (like Button/Badge; no SCSS).
 */
type PageLayoutHeaderType = "default" | "compact-bar" | "banner"
type PageLayoutContentWidth = "full" | "form" | "canvas"
type PageLayoutColumnSide = "left" | "right"

const FORM_MAX_WIDTH = "max-w-[848px]"

type PageLayoutProps = Omit<React.ComponentProps<"div">, "title"> & {
  headerType?: PageLayoutHeaderType
  contentWidth?: PageLayoutContentWidth
  /** Hide the header entirely (Figma `showHeader=false`). */
  hideHeader?: boolean

  // --- Default / Compact Bar header — structured content --------------------
  title?: React.ReactNode
  /** Subtitle/description. Shown inline after the title in the compact bar. */
  description?: React.ReactNode
  /** Right-aligned actions. Pass an <ActionGroup> (or a bare node). */
  actions?: React.ReactNode
  /** Status chip(s) shown after the title. A status is not an action. */
  badges?: React.ReactNode
  /** Breadcrumb trail (default header). Renders <Breadcrumbs size="md">.
   *  Mutually exclusive with `onBack` (either/or) — breadcrumbs win if both are set. */
  breadcrumbs?: BreadcrumbItemData[]
  /** Renders a leading back button (ghost icon). Mutually exclusive with
   *  `breadcrumbs` (either/or) — it shows only when no breadcrumbs are supplied. */
  onBack?: React.MouseEventHandler
  backLabel?: string
  /** Full override of the default header's title/actions row. */
  header?: React.ReactNode
  /** Full override of the compact-bar header. */
  actionBar?: React.ReactNode

  // --- Banner header --------------------------------------------------------
  /** Leading logo/mark in the banner. */
  bannerLogo?: React.ReactNode
  /** App name shown next to the logo (H4). */
  appName?: React.ReactNode
  /** Banner greeting/headline (H3). */
  greeting?: React.ReactNode
  /** Banner body copy under the greeting (P2). */
  bannerDescription?: React.ReactNode
  /** Background image URL for the banner (rendered at 50% opacity). */
  bannerImageSrc?: string
  /** Full override of the banner header. */
  banner?: React.ReactNode

  // --- Tabs + content -------------------------------------------------------
  /** Sticky tab row. Pass a <Tabs variant="bordered">…</Tabs>. */
  tabs?: React.ReactNode
  /** Secondary column content (a rail). Present ⇒ two-column grid. */
  secondaryColumn?: React.ReactNode
  /** Which side the secondary column sits on. Default "right". */
  secondaryColumnSide?: PageLayoutColumnSide
  /** Primary content region. */
  children?: React.ReactNode
}

// Back button — ghost icon button, nudged -8px left to align optically (Figma).
function BackButton({ onBack, backLabel }: { onBack: React.MouseEventHandler; backLabel?: string }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      appearance="neutral"
      className="-ml-2"
      onClick={onBack}
      aria-label={backLabel ?? "Back"}
      data-slot="page-layout-back"
    >
      <ArrowLeft />
    </Button>
  )
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function PageLayout({
  className,
  headerType = "default",
  contentWidth = "full",
  hideHeader = false,
  title,
  description,
  actions,
  badges,
  breadcrumbs,
  onBack,
  backLabel,
  header,
  actionBar,
  bannerLogo,
  appName,
  greeting,
  bannerDescription,
  bannerImageSrc,
  banner,
  tabs,
  secondaryColumn,
  secondaryColumnSide = "right",
  children,
  ...props
}: PageLayoutProps) {
  const isForm = contentWidth === "form"
  // Canvas is only defined with the Compact Bar header in Figma (the sole Canvas
  // variant is Compact Bar). With any other header type it is not a valid
  // combination, so Canvas has no effect there (content keeps its normal padding).
  const isCanvas = contentWidth === "canvas" && headerType === "compact-bar"
  const showHeader = !hideHeader

  // Primary + optional secondary column. Two-column ⇒ 16-col grid (12 / 4),
  // gap-x 32px / gap-y 16px; the secondary side flips the grid columns.
  // Booleans count as absent so `secondaryColumn={open && <Panel />}` collapses
  // back to one column instead of leaving an empty 4-col rail.
  const hasSecondary = secondaryColumn != null && typeof secondaryColumn !== "boolean"
  const contentInner = hasSecondary ? (
    <div className="grid h-full w-full grid-cols-[repeat(16,minmax(0,1fr))] gap-x-[var(--c3-style-spacing-32)] gap-y-[var(--c3-style-spacing-16)]">
      {secondaryColumnSide === "left" ? (
        <>
          <div data-slot="page-layout-secondary-column" className="col-[1/span_4] min-w-0">{secondaryColumn}</div>
          <div data-slot="page-layout-primary-column" className="col-[5/span_12] min-w-0">{children}</div>
        </>
      ) : (
        <>
          <div data-slot="page-layout-primary-column" className="col-[1/span_12] min-w-0">{children}</div>
          <div data-slot="page-layout-secondary-column" className="col-[13/span_4] min-w-0">{secondaryColumn}</div>
        </>
      )}
    </div>
  ) : (
    children
  )

  // ----- Default header type: padded shell, stacked header, in-flow content --
  if (headerType === "default") {
    return (
      <div
        data-slot="page-layout"
        data-header-type="default"
        data-content-width={contentWidth}
        className={cn(
          // overflow-y-auto (not overflow-clip): this padded column is the page's
          // single scroll region — the stacked header + content scroll together.
          // (banner/compact-bar use a separate inner scroller instead; default
          // keeps its in-flow padded layout and simply scrolls the whole column.)
          // The host must give it a bounded height (AppShell <main> is overflow-hidden).
          "relative isolate flex h-full w-full flex-col items-center overflow-y-auto overflow-x-clip",
          // pb-32 (not py-16): every non-canvas layout keeps a 32px gap below the last
          // element when scrolled to the bottom (user directive 2026-10-09; matches the
          // Banner variant 47130:118556, whose content slot ends 32px above its frame).
          "gap-[var(--c3-style-spacing-16)] px-[var(--c3-style-spacing-32)] pt-[var(--c3-style-spacing-16)] pb-[var(--c3-style-spacing-32)]",
          "bg-[var(--c3-style-basic-bg-page)]",
          className,
        )}
        {...props}
      >
        {showHeader ? (
          <div className={cn("flex w-full flex-col items-start", isForm && FORM_MAX_WIDTH)}>
            {/* Back button and breadcrumbs are mutually exclusive (either/or) —
                breadcrumbs take precedence if both are supplied. */}
            {breadcrumbs?.length ? (
              <Breadcrumbs items={breadcrumbs} size="md" />
            ) : onBack ? (
              <BackButton onBack={onBack} backLabel={backLabel} />
            ) : null}
            {/* pb-6 when no tabs follow; tabs supply their own spacing via the parent gap */}
            <div className={cn("flex w-full flex-col gap-[var(--c3-style-spacing-16)]", !tabs && "pb-[var(--c3-style-spacing-6)]")}>
              {/* Page header = the shared Header at xl (H4-bold title, P2 subtitle);
                  at xl it top-aligns actions to the block, so a description never
                  pushes the actions to the vertical middle. */}
              {header ??
                (title != null || actions != null || badges != null ? (
                  <Header
                    size="xl"
                    title={title}
                    subtitle={description}
                    badges={badges}
                    actions={actions}
                  />
                ) : null)}
            </div>
          </div>
        ) : null}

        {/* Sticky offset = −(scroller padding-top). This column is itself the
            scroll container with py-16, and a sticky child's `top` is measured
            from the scrollport inset by that padding — so `top-0` pinned the tabs
            16px below the Top Nav Bar, with content scrolling visibly through the
            gap. Cancelling the padding pins the row flush to the scroller's top
            edge. (Resting position is unaffected — sticky only kicks in once the
            row would scroll past.) */}
        {tabs ? (
          // Form width constrains the tab row too: Figma "Tab (Sticky to Top)"
          // is max-w 848 in the form layout (Guidelines 105:117924 / 105:116493).
          <div data-slot="page-layout-tabs" className={cn("sticky top-[calc(-1*var(--c3-style-spacing-16))] z-[3] flex w-full flex-col bg-[var(--c3-style-basic-bg-page)]", isForm && FORM_MAX_WIDTH)}>
            {tabs}
          </div>
        ) : null}

        {/* No extra form pb here — the root's pb-32 already owns the bottom gap.
            NO min-h-0: this column is the scroller, so the content wrapper must not
            shrink below its content — if it did, tall content would overflow past
            the root's pb-32 and land flush against the bottom edge when scrolled. */}
        <div className={cn("w-full flex-1", isForm && FORM_MAX_WIDTH)}>
          {contentInner}
        </div>
      </div>
    )
  }

  // ----- Compact Bar + Banner: full-bleed sticky header, own content padding -
  const contentPadding = isCanvas ? "" : "px-[var(--c3-style-spacing-32)]"

  return (
    <div
      data-slot="page-layout"
      data-header-type={headerType}
      data-content-width={contentWidth}
      className={cn(
        "relative isolate flex h-full w-full flex-col items-center overflow-clip",
        "bg-[var(--c3-style-basic-bg-page)]",
        className,
      )}
      {...props}
    >
      {showHeader && headerType === "compact-bar" ? (
        <div className="sticky top-0 z-[2] flex w-full flex-col">
          {/* Figma Compact Bar embeds an `Action Bar / Action Bar Base` instance
              (Has Title=Yes, 46603:30365) with an in-line `_Action Bar Title`:
              compose the shipped ActionBar, never a hand-rolled grid. */}
          {actionBar ?? (
            <ActionBar
              title={
                title != null ? (
                  <ActionBarTitle title={title} subtitle={description} trailing={badges} />
                ) : undefined
              }
              rightActions={actions}
            />
          )}
        </div>
      ) : null}

      {tabs ? (
        <div data-slot="page-layout-tabs" className="sticky top-0 z-[3] flex w-full flex-col bg-[var(--c3-style-basic-bg-page)]">
          {tabs}
        </div>
      ) : null}

      {/* Scrolling content area. Banner + Compact bar: pt-16 pb-32 (always a 32px bottom gap).
          Canvas: no padding, fills edge-to-edge.
          The banner (when present) renders INSIDE this scroller as a full-bleed first child so it
          scrolls away with the content — it is NOT sticky (compact-bar + tabs are). */}
      <div
        className={cn(
          "flex w-full min-h-0 flex-1 flex-col items-center overflow-x-clip overflow-y-auto",
        )}
      >
        {showHeader && headerType === "banner" ? (
          <div className="flex w-full flex-col">
            {banner ?? (
              <PageBanner
                logo={bannerLogo}
                appName={appName}
                greeting={greeting}
                description={bannerDescription}
                imageSrc={bannerImageSrc}
              />
            )}
          </div>
        ) : null}

        {/* Padded layouts drop min-h-0 so the padded box grows with its content and the
            pb-32 stays BELOW the last element at scroll end (with min-h-0 the box shrank
            to the viewport and content overflowed past the padding). Canvas keeps
            min-h-0 — it fills the area exactly and its child owns any scrolling. */}
        <div
          className={cn(
            "flex w-full flex-1 flex-col items-center",
            isCanvas ? "min-h-0" : "pt-[var(--c3-style-spacing-16)] pb-[var(--c3-style-spacing-32)]",
            contentPadding,
          )}
        >
          <div className={cn("flex w-full flex-1 flex-col", isCanvas && "min-h-0", isForm && FORM_MAX_WIDTH)}>{contentInner}</div>
        </div>
      </div>
    </div>
  )
}

export { PageLayout }
export type { PageLayoutHeaderType, PageLayoutContentWidth, PageLayoutColumnSide }
