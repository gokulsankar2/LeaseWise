import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * AiSpinner — the C3 "Spinner/AI" ring (Figma component set 45182-16470).
 *
 * A circular spinner: a static grey TRACK ring + a spinning gradient ARC that
 * uses the "Agentic Gradient" (#C799FF → #2266F0 → #B84491). This is NOT the
 * sparkle mark — it is the ring only. The Figma `Property 1` {Default, Variant2,
 * Variant3, Variant4} axis is just the four rotation keyframes of the arc,
 * reproduced here as a continuous CSS spin.
 *
 * SUBCOMPONENT: Figma nests this exact component inside "AI Chat / Sparkle"
 * State=Working in BG (node 45182-16803 inside 45182-16795) — the ring that
 * haloes the sparkle. So `SparkleAiIcon state="working"` composes THIS component
 * rather than inlining its own ring. In that composition the instance is scaled
 * to 26px; both the standalone component and the sparkle instance use the same
 * track token `--basic-border-border` #e5e5e5. `size` and `trackColor` are props
 * so callers can override (e.g. the sparkle scales to 26px).
 *
 * Geometry is the standalone 28px node verbatim (viewBox 0 0 28.0049 28.0049):
 * outer R 14, inner R ≈ 11.9 → ~2.1px ring; the arc is a ~quarter sweep. Scales
 * uniformly to any `size`. Spin honors `prefers-reduced-motion`.
 */

const VIEWBOX = 28.0049;

// Spinner/AI track ring (28px node, 45182-16470). Even-odd donut: outer R14, inner R≈11.9.
const TRACK_D =
  "M28.0024 14.0025C28.0024 21.7345 21.7344 28.0025 14.0024 28.0025C6.27038 28.0025 0.0023669 21.7345 0.0023669 14.0025C0.0023669 6.27053 6.27038 0.00251961 14.0024 0.00251961C21.7344 0.00251961 28.0024 6.27053 28.0024 14.0025ZM2.10237 14.0025C2.10237 20.5747 7.43018 25.9025 14.0024 25.9025C20.5746 25.9025 25.9024 20.5747 25.9024 14.0025C25.9024 7.43033 20.5746 2.10252 14.0024 2.10252C7.43018 2.10252 2.10237 7.43033 2.10237 14.0025Z";

// Spinning gradient arc (~quarter sweep from 12 o'clock).
const ARC_D =
  "M14 0.00244346C12.1615 0.00276432 10.3411 0.365203 8.64262 1.06907C6.94418 1.77293 5.40101 2.80443 4.10122 4.10468C2.80143 5.40492 1.77046 6.94845 1.06719 8.64713C0.363925 10.3458 0.0021223 12.1664 0.00244346 14.0049L2.10244 14.0045C2.10217 12.4418 2.4097 10.8943 3.00748 9.45043C3.60526 8.00655 4.48158 6.69455 5.5864 5.58934C6.69123 4.48413 8.00292 3.60735 9.44659 3.00907C10.8903 2.41079 12.4376 2.10272 14.0004 2.10244L14 0.00244346Z";

export interface AiSpinnerProps extends Omit<
  React.SVGProps<SVGSVGElement>,
  "viewBox"
> {
  /** Rendered square size in px. Default 28 (the standalone Figma component). */
  size?: number;
  /**
   * Track (background ring) color. Default `--c3-style-basic-border-border`
   * (#e5e5e5 — the Figma `--basic-border-border` the Spinner/AI node uses). The
   * sparkle-working composition uses the same token, so this is normally left
   * at its default; exposed as a prop for theming/overrides.
   */
  trackColor?: string;
  /** Screen-reader label. When present, adds `role="status"` + an sr-only span. */
  label?: string;
}

export const AiSpinner = function AiSpinner({
  size = 28,
  trackColor = "var(--c3-style-basic-border-border)",
  label,
  className,
  ref,
  ...props
}: AiSpinnerProps & { ref?: React.Ref<SVGSVGElement> }) {
  const rawId = React.useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const gid = `aispin-${uid}`;
  const styles = `
      @keyframes ${gid}-spin { to { transform: rotate(360deg); } }
      .${gid}-spin {
        transform-box: view-box;
        transform-origin: 50% 50%;
        animation: ${gid}-spin 0.8s linear infinite;
      }
      @media (prefers-reduced-motion: reduce) { .${gid}-spin { animation: none; } }
    `;
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={label ? "status" : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={cn("shrink-0", className)}
      {...props}
    >
      <style>{styles}</style>
      <path
        d={TRACK_D}
        fill={trackColor}
        fillRule="evenodd"
        clipRule="evenodd"
      />
      <g className={`${gid}-spin`}>
        <path d={ARC_D} fill={`url(#${gid}-arc)`} />
      </g>
      <defs>
        <linearGradient
          id={`${gid}-arc`}
          x1="5.50505"
          y1="8.17059"
          x2="11.0437"
          y2="26.6497"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#C799FF" />
          <stop offset="0.525" stopColor="#2266F0" />
          <stop offset="1" stopColor="#B84491" />
        </linearGradient>
      </defs>
    </svg>
  );
};

export { AiSpinner as SpinnerAi };
