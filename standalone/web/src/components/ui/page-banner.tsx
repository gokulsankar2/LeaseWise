import * as React from "react"

import { cn } from "@/lib/utils"
// The Figma `Logo/Image` slot's default placeholder is the C3 AI product mark
// (node 45850-8516 = the "C3 Logo" instance). Import it as a React component via
// svgr's `?react` (see vite.config.ts) so its `currentColor` fill inherits the
// logo's `fg-primary` text color and flips with the theme — same pattern as
// AppShell's wordmark. This is the banner's default logo.
import C3AiLogo from '@/components/ui/logos/c3-ai';

/**
 * c3 Page Banner — the full-bleed hero band a Page Layout shows when its header
 * is `banner` (Figma node 45850-8177, "Page Banner"). It stacks a logo + app
 * name over a greeting + description, on `bg-page` with a bottom hairline and an
 * optional background image that fades in left→right behind the copy.
 *
 * The Figma node has no variant axes — it is a single component whose surface is
 * fixed; everything below it is a slot/text prop:
 *
 *   logo         — the leading 48px mark (Figma `Logo/Image` slot). Defaults to
 *                  the C3 AI product logo (the mark Figma places in the slot);
 *                  pass your own product logo, or `logo={null}` to omit it.
 *   vendor       — the small eyebrow line above the app name ("C3 AI" in Figma).
 *   appName      — the application name (both lines are H4-bold 18/28/600).
 *   greeting     — the headline (H3 20/28/500 — "C3 Bold/Heading/H3").
 *   description  — the body copy under the greeting (P2 14/20/400, fg-secondary).
 *   imageSrc     — a background photo; painted at 50% layer opacity and masked
 *                  with a left→right alpha fade (see IMAGE_FADE_MASK) so the left
 *                  side (under the text) is ~faint and the right shows detail.
 *
 * Content is capped at max-w-800px and padded 32px on every side; the outer band
 * spans the full width of its parent (Figma's 1380px frame = the page width). The
 * band and every gap use the c3 spacing tokens; text uses the text-c3-* utilities;
 * colors are role-layer --c3-style-* only. No SCSS.
 *
 * Figma → code name map: `Logo/Image` slot → `logo`; the two `Application Name`
 * text lines → `vendor` (top) + `appName` (bottom); `Greeting Message` →
 * `greeting`; the body paragraph → `description`; `Image` fill → `imageSrc`.
 */

// The Banner Image fades left→right. Figma paints the photo layer at 50% opacity
// (opacity/opacity-50) and applies a horizontal ALPHA mask (node 45862-22161
// "Cover"): a linear gradient, userSpace 0→1380, that holds ~0.2 alpha across the
// left half (stop at 50%) then ramps to full alpha (white) at the right edge — so
// the image is faint under the copy and fully visible at the trailing edge. This
// CSS mask reproduces that exact alpha ramp (0.2 → 1) without shipping the
// per-instance SVG asset. See page-banner.md → Constraints.
const IMAGE_FADE_MASK =
  "linear-gradient(to right, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,1) 100%)"

// Default logo: the C3 AI product mark, painting with `currentColor` so it takes
// the logo slot's `fg-primary` color (matches Figma's Logo/Image placeholder).
const DEFAULT_LOGO = <C3AiLogo aria-hidden />

type PageBannerProps = Omit<React.ComponentProps<"div">, "title"> & {
  /**
   * Leading 48px logo/mark (Figma `Logo/Image` slot). Defaults to the C3 AI
   * product logo. Pass your own product logo (an `<img>`/SVG), or `logo={null}`
   * to render no logo.
   */
  logo?: React.ReactNode
  /** Eyebrow line above the app name (Figma top `Application Name` line — "C3 AI"). */
  vendor?: React.ReactNode
  /** The application name (Figma bottom `Application Name` line). H4-bold. */
  appName?: React.ReactNode
  /** Headline greeting (Figma `Greeting Message`). H3 20/28/500. */
  greeting?: React.ReactNode
  /** Body copy under the greeting (Figma body paragraph). P2 14/20/400, fg-secondary. */
  description?: React.ReactNode
  /** Background photo URL. Painted at 50% opacity with a left→right alpha fade. */
  imageSrc?: string
  /** Alt text for the background image. Default "" (decorative). */
  imageAlt?: string
}

// React 19: ref flows through React.ComponentProps<"div"> + spread — no forwardRef.
function PageBanner({
  className,
  logo = DEFAULT_LOGO,
  vendor,
  appName,
  greeting,
  description,
  imageSrc,
  imageAlt = "",
  children,
  ...props
}: PageBannerProps) {
  const hasLogoRow = logo != null || vendor != null || appName != null
  const hasBody = greeting != null || description != null

  return (
    <div
      data-slot="page-banner"
      className={cn(
        // Figma root: bg-page, bottom hairline, overflow-clip, gap-32, full width.
        "relative isolate flex w-full flex-col items-start gap-[var(--c3-style-spacing-32)] overflow-clip",
        "border-b border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-page)]",
        className,
      )}
      {...props}
    >
      {imageSrc ? (
        // Banner Image: absolute, inset 0 with a -1px bottom (Figma inset-[0_0_-1px_0]
        // so it tucks under the hairline). Layer opacity 50% + left→right alpha fade.
        <div
          aria-hidden
          data-slot="page-banner-image"
          className="pointer-events-none absolute inset-x-0 top-0 bottom-[-1px] -z-10 opacity-50"
          style={{
            WebkitMaskImage: IMAGE_FADE_MASK,
            maskImage: IMAGE_FADE_MASK,
          }}
        >
          <img src={imageSrc} alt={imageAlt} className="size-full object-cover" />
        </div>
      ) : null}

      {/* Content: capped at 800px, padded 32px, gap-32 between the logo row and body. */}
      <div
        data-slot="page-banner-content"
        className="relative flex w-full max-w-[800px] flex-col items-start gap-[var(--c3-style-spacing-32)] p-[var(--c3-style-spacing-32)]"
      >
        {children ?? (
          <>
            {hasLogoRow ? (
              <div
                data-slot="page-banner-identity"
                className="flex items-center gap-[var(--c3-style-spacing-16)]"
              >
                {logo != null ? (
                  <span
                    data-slot="page-banner-logo"
                    className="flex shrink-0 items-center text-[var(--c3-style-basic-fg-primary)] [&_img]:size-12 [&_svg]:size-12"
                  >
                    {logo}
                  </span>
                ) : null}
                {vendor != null || appName != null ? (
                  <div
                    data-slot="page-banner-name"
                    className="flex flex-col justify-center text-c3-bold-heading-h4 text-[var(--c3-style-basic-fg-primary)]"
                  >
                    {vendor != null ? <span data-slot="page-banner-vendor">{vendor}</span> : null}
                    {appName != null ? <span data-slot="page-banner-appname">{appName}</span> : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {hasBody ? (
              <div
                data-slot="page-banner-body"
                className="flex w-full flex-col items-start gap-[var(--c3-style-spacing-8)] pb-[var(--c3-style-spacing-8)]"
              >
                {greeting != null ? (
                  <p
                    data-slot="page-banner-greeting"
                    className="w-full text-c3-bold-heading-h3 text-[var(--c3-style-basic-fg-primary)]"
                  >
                    {greeting}
                  </p>
                ) : null}
                {description != null ? (
                  <p
                    data-slot="page-banner-description"
                    className="w-full text-c3-regular-body-p2 text-[var(--c3-style-basic-fg-secondary)]"
                  >
                    {description}
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

export { PageBanner }
export type { PageBannerProps }
