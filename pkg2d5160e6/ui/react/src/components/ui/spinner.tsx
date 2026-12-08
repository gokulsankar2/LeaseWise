import * as React from 'react';
import { LoaderCircle } from 'lucide-react';
import { type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { spinnerVariants } from './spinner-variants';

/**
 * C3 Spinner — atomic loading indicator.
 *
 * FIGMA (Spinner/Icon, set 45367-5338): one axis that matters — `Variant`
 * {Circle, Loader} — plus an `Animation` {1..8} axis that is only the per-frame
 * rotation of the SAME glyph (reproduced here as a CSS animation, not an API).
 *   - `circle` → lucide `loader-circle` (the smooth ring-with-gap), spun
 *     continuously (`animate-spin`).
 *   - `loader` → lucide `loader`'s 8 radial spokes with a comet-tail opacity
 *     fade (Figma tokens opacity 100/80/60/40), spun in 8 discrete 45° steps
 *     (`steps(8)`) — matching the 8 Figma animation frames (frame 2 = frame 1
 *     rotated 45°, verified on node 45449-3189).
 *
 * Fill is monochrome `--basic-fg-primary` #0a0a0a (both variants). The Figma
 * component is a fixed 24×24 and has NO size or tone axis; the `size`/`tone`
 * props are code-only utility EXTENSIONS whose defaults match Figma (24px,
 * fg-primary). `size="inherit"` / `tone="inherit"` emit NO size / text-color
 * class so the spinner adopts a host icon slot's sizing + `currentColor` —
 * used when the built Spinner composes inside Button / Badge / EmptyState slots.
 * See spinner-variants.ts + spinner.md.
 *
 * Tailwind-only (cva variants live in ./spinner-variants for Fast Refresh;
 * import them from there if needed). Spin is disabled under
 * `prefers-reduced-motion: reduce`.
 */

export interface SpinnerProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'role'>,
    VariantProps<typeof spinnerVariants> {
  /**
   * Which Figma glyph to render.
   * - `circle` (default): lucide `loader-circle`, continuous spin.
   * - `loader`: lucide `loader` comet-tail spokes, stepped 8-frame spin.
   */
  variant?: 'circle' | 'loader';
  /** Screen-reader label. When present, adds `role="status"` + an sr-only span. */
  label?: string;
}

/** Comet-tail opacities for the loader spokes, head → tail (Figma 100/80/60/40). */
const LOADER_SPOKE_OPACITY = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3];

/**
 * The lucide `loader` glyph drawn inline so each of the 8 spokes can carry its
 * own opacity (the comet tail). Geometry is lucide `loader` verbatim (24×24,
 * stroke-width 2, round caps). Spokes are ordered head→tail going clockwise so
 * the opacity ramp reads as a trailing fade.
 */
function LoaderGlyph({ className }: { className?: string }) {
  // lucide `loader` spoke paths, clockwise from 12 o'clock.
  const spokes = [
    'M12 2v4', // top
    'm16.2 7.8 2.9-2.9', // top-right
    'M18 12h4', // right
    'm16.2 16.2 2.9 2.9', // bottom-right
    'M12 18v4', // bottom
    'm4.9 19.1 2.9-2.9', // bottom-left
    'M2 12h4', // left
    'm4.9 4.9 2.9 2.9', // top-left
  ];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {spokes.map((d, i) => (
        <path key={d} d={d} opacity={LOADER_SPOKE_OPACITY[i]} />
      ))}
    </svg>
  );
}

export const Spinner = function Spinner({
  className,
  variant = 'circle',
  size,
  tone,
  label,
  ref,
  ...props
}: SpinnerProps & { ref?: React.Ref<HTMLSpanElement> }) {
  return (
    <span
      ref={ref}
      role={label ? 'status' : undefined}
      className={cn('inline-flex shrink-0 items-center', className)}
      {...props}
    >
      {variant === 'loader' ? (
        <LoaderGlyph
          className={cn(
            spinnerVariants({ size, tone }),
            // Reuse Tailwind's `spin` keyframes but step it into the 8 discrete
            // 45° frames Figma defines (frame N = frame 1 rotated N·45°).
            'animate-spin [animation-duration:0.8s] [animation-timing-function:steps(8)] motion-reduce:animate-none',
          )}
        />
      ) : (
        <LoaderCircle className={cn(spinnerVariants({ size, tone }), 'motion-reduce:animate-none')} />
      )}
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
};
