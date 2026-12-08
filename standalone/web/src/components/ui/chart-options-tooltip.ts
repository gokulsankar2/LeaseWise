// Shared hover helpers: the raw-eCharts axis tooltip formatter and the `ChartPopover` data mapper.
// Part of the chart option builders; import from `./chart-options` (the barrel re-exports this file).

/** Series id of the event-marker scatter; excluded from the axis tooltip. */
export const CHART_EVENTS_SERIES_ID = '__c3-chart-events';

/**
 * Shared axis-trigger tooltip formatter (marker + series name + right-aligned
 * value, one row per series, the axis label as a heading).
 *
 * NOTE: inside `<Chart>` this formatter is treated as "the default" and is
 * REPLACED by the Ion `ChartPopover` (Figma 52692:135510) — see
 * `chartPopoverData` below. It only renders when the option is used with a
 * raw eCharts instance outside `<Chart>`.
 *
 * eCharts' built-in axis-tooltip formatter renders the value in a hard-coded
 * `font-weight: 900` inline-styled span. Because it's the *element's own*
 * inline style — not inherited — nothing set on `theme.tooltip.textStyle`
 * (or any ancestor) can override it; the only way to get a normal-weight,
 * Inter-rendered number is to supply the HTML ourselves.
 */
export function axisTooltipFormatter(paramsInput: unknown): string {
  type Param = {
    axisValueLabel?: string;
    name?: string;
    marker?: string;
    seriesId?: string;
    seriesName?: string;
    value?: number | string | (number | string)[];
  };
  const params = (
    (Array.isArray(paramsInput) ? paramsInput : [paramsInput]) as Param[]
  ).filter((p) => p?.seriesId !== CHART_EVENTS_SERIES_ID);
  if (!params.length) return '';
  const heading = params[0]?.axisValueLabel ?? params[0]?.name ?? '';
  const rows = params
    .map((p) => {
      const value = Array.isArray(p.value) ? p.value[p.value.length - 1] : p.value;
      return (
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;font-weight:400;">' +
        `<span>${p.marker ?? ''}${p.seriesName ?? ''}</span>` +
        `<span style="font-weight:500;">${value}</span>` +
        '</div>'
      );
    })
    .join('');
  return `<div style="font-weight:500;margin-bottom:4px;">${heading}</div>${rows}`;
}

/* ──────────────────────────────────────────────────────────────────────
 * Chart Popover data — what `<Chart>` renders into the Ion `ChartPopover`
 * (Figma 52692:135510) on hover. Pure: maps eCharts tooltip formatter params
 * to a title + one row per series, so it is unit-testable without eCharts.
 *   axis trigger → title = the axis label; one row per series
 *                  (series color · series name · value).
 *   item trigger → title = the series name; one row for the hovered item
 *                  (item color · item name · value; pie adds "(d%)").
 * The internal events overlay series (CHART_EVENTS_SERIES_ID) is dropped.
 * ──────────────────────────────────────────────────────────────────── */

export interface ChartPopoverItem {
  /** Stable key (series id / index + data index). */
  id: string;
  /** Row label — the series (axis) or item (pie / item) name. */
  label: string;
  /** Resolved marker color (the series / slice visual color). */
  color?: string;
  /** Formatted value text. */
  value: string;
}

export interface ChartPopoverData {
  title?: string;
  items: ChartPopoverItem[];
}

type PopoverParam = {
  componentSubType?: string;
  axisValueLabel?: string;
  name?: string;
  color?: unknown;
  seriesId?: string;
  seriesIndex?: number;
  seriesName?: string;
  dataIndex?: number;
  value?: unknown;
  percent?: number;
};

export function chartPopoverData(
  paramsInput: unknown,
  valueFormatter?: (value: unknown, dataIndex: number) => string,
): ChartPopoverData {
  const isAxis = Array.isArray(paramsInput);
  const params = (
    (isAxis ? paramsInput : [paramsInput]) as PopoverParam[]
  ).filter((p) => p && p.seriesId !== CHART_EVENTS_SERIES_ID);
  if (!params.length) return { items: [] };

  const fmt = (p: PopoverParam): string => {
    // Scatter: the point's [x, y, size?] — "x, y", size appended like pie's percent.
    if (p.componentSubType === 'scatter' && Array.isArray(p.value) && p.value.length >= 2) {
      const f = (v: unknown) => (valueFormatter ? valueFormatter(v, p.dataIndex ?? 0) : String(v ?? ''));
      const [x, y, size] = p.value as unknown[];
      return `${f(x)}, ${f(y)}${size != null ? ` (${f(size)})` : ''}`;
    }
    const raw = Array.isArray(p.value) ? p.value[p.value.length - 1] : p.value;
    const text = valueFormatter ? valueFormatter(raw, p.dataIndex ?? 0) : String(raw ?? '');
    return p.componentSubType === 'pie' && typeof p.percent === 'number'
      ? `${text} (${p.percent}%)`
      : text;
  };
  const color = (p: PopoverParam) => (typeof p.color === 'string' ? p.color : undefined);
  const key = (p: PopoverParam, i: number) =>
    `${p.seriesId ?? p.seriesIndex ?? i}:${p.dataIndex ?? ''}`;

  if (isAxis) {
    return {
      title: params[0].axisValueLabel ?? params[0].name,
      items: params.map((p, i) => ({
        id: key(p, i),
        label: p.seriesName ?? '',
        color: color(p),
        value: fmt(p),
      })),
    };
  }
  const p = params[0];
  // eCharts names an unnamed series `series\u0000<index>` — internal, never a title.
  const seriesName = p.seriesName && !p.seriesName.includes('\u0000') ? p.seriesName : undefined;
  return {
    title: seriesName,
    items: [{ id: key(p, 0), label: p.name || seriesName || '', color: color(p), value: fmt(p) }],
  };
}
