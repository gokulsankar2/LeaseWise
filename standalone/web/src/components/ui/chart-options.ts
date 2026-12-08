/* --------------------------------------------------------------------------
 * Typed option helpers — sugar over the most common chart shapes so consumers
 * don't hand-author the full eCharts option for trivial cases. The bare
 * `option` prop on `<Chart>` (from ./chart) stays as the escape hatch.
 *
 * Kept in this sibling module (not chart.tsx) so the component file only exports
 * components — otherwise a non-component export breaks React Fast Refresh
 * (react-refresh/only-export-components). Import builders from here directly.
 * -------------------------------------------------------------------------- */

// Each chart lives in its own `chart-options-<chart>.ts` file; this barrel
// re-exports them all so `@/components/ui/chart-options` stays the one import path.
export * from './chart-options-axes';
export * from './chart-options-tooltip';
export * from './chart-options-legacy';
export * from './chart-options-time-series';
export * from './chart-options-area';
export * from './chart-options-histogram';
export * from './chart-options-scatter';
export * from './chart-options-heatmap';
export * from './chart-options-pie';
export * from './chart-options-gauge';
export * from './chart-options-sankey';
export * from './chart-options-waterfall';
