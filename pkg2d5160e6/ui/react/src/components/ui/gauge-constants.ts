/**
 * Gauge constants + helpers that are NOT React components — kept out of gauge.tsx
 * so that file only exports components (react-refresh/only-export-components).
 * gauge.tsx imports these and re-exports `GAUGE_TICKER_SEGMENTS_DEFAULT` so the
 * public surface is unchanged.
 */
// The Figma success → warning → danger zones for the Ticker style, on a
// 0–100 scale. Consumers override via the `segments` prop.
export const GAUGE_TICKER_SEGMENTS_DEFAULT: readonly { toPct: number; token: string }[] = [
  { toPct: 33, token: '--c3-style-chart-success' },
  { toPct: 66, token: '--c3-style-chart-warning' },
  { toPct: 100, token: '--c3-style-chart-danger' },
];
