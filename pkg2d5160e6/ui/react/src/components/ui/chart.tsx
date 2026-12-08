import { useCallback, useEffect, useEffectEvent, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
// TYPES only: the eCharts runtime (~700 kB) is `import()`ed when a chart
// mounts (see the init effect), so a page that merely CAN show a chart — e.g.
// every AppShell screen, via the AI Assistant's rich replies — doesn't load it.
import type { ECharts, EChartsCoreOption } from '@/lib/echarts';
// Re-exported so chart consumers (templates, stories) can import the option
// type from the component they already use, without also importing @/lib/echarts.
export type { ECharts, EChartsCoreOption } from '@/lib/echarts';
import {
  C3_THEME_NAME,
  ensureC3Theme,
  readColor,
  subscribeToThemeChanges,
} from '@/lib/echarts-theme';
import { subscribeZoomHandleTip, type ZoomHandleTip } from '@/lib/echarts-zoom-handles';
import { cn } from '@/lib/utils';
import { ChartLegend, type ChartLegendLayout } from './chart-legend';
import { axisTooltipFormatter, chartPopoverData, resolvePieInsets, type ChartPopoverData } from './chart-options';
import { ChartPopover } from './chart-popover';
import { LegendLabel } from './legend-label';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

// Module scope: the React Compiler can't lower an `import()` inside a component.
const loadECharts = () => import('@/lib/echarts');

/**
 * C3 Chart primitive.
 *
 * Thin React wrapper around an eCharts canvas instance. Reasons we don't use
 * `echarts-for-react`:
 *   - We need to dispose + re-init the instance when the `.dark` class on
 *     <html> changes (eCharts's `theme` param is fixed at `init()` time). The
 *     wrapper handles this via `subscribeToThemeChanges`.
 *   - One fewer dep, and the lifecycle is ~30 lines.
 *
 * Pass an eCharts `option` object. The typed option helpers
 * (`timeSeriesChartOption`, `histogramChartOption`,
 * `heatmapChartOption`, `pieChartOption`, `donutChartOption`, `gaugeChartOption`,
 * `sankeyChartOption`, `axisTooltipFormatter`) live in
 * `./chart-options` — import them from there. The container fills its parent's
 * width and uses `height` (default 320) for vertical sizing.
 *
 * Legend: whenever the option asks for a legend (`legend.show !== false`), the
 * eCharts canvas legend is hidden and an Ion `ChartLegend` (Figma 43930-9760) of
 * `LegendLabel`s is rendered BELOW the canvas, left-aligned, 16px gap — the
 * placement every Figma Chart Example (47508:41759) draws. Clicking a label
 * toggles its series through eCharts' `legendToggleSelect` action, so the hidden
 * eCharts legend stays the single source of selection state.
 *
 * Data-zoom handle tooltip: hovering a `_Data Zoom` handle shows an Ion
 * `Tooltip` with the value at that end of the range; while the handle is
 * dragged the tooltip stays open and tracks the new value (state published by
 * `@/lib/echarts-zoom-handles`). Above x rails, toward the plot for y rails.
 * The text is eCharts' slider label, so `labelFormatter` / `labelPrecision`
 * on a dataZoom option customise it.
 *
 * Hover popover: the option's eCharts tooltip (axis or item trigger) renders
 * the Ion `ChartPopover` (Figma 52692:135510) — title = the axis label (axis
 * trigger) or series name (item trigger), one List Item per series with its
 * legend marker, name and value. eCharts still owns hit-testing + positioning;
 * its own tooltip box is made chromeless and the popover is portaled into it.
 * Applies when `tooltip.formatter` is unset or `axisTooltipFormatter`;
 * `tooltip.valueFormatter` formats the values. A custom formatter opts out
 * (eCharts renders it in the themed default box).
 *
 * Animation: off by default (charts draw in place on mount, option change,
 * legend toggle and theme flip). Set `animation: true` on the option to opt in.
 */
export interface ChartLegendConfig {
  /** Figma `group title`. Omit to hide the title (all Figma chart examples hide it). */
  title?: ReactNode;
  /** Figma `layout`. Default `horizontal`. */
  layout?: ChartLegendLayout;
}

export interface ChartProps
  extends Omit<ComponentProps<'div'>, 'children' | 'aria-label' | 'aria-labelledby' | 'aria-describedby'> {
  option: EChartsCoreOption;
  /** Canvas pixel height. Width always fills the container. The legend (if any) is added below. */
  height?: number | string;
  className?: string;
  /**
   * Text alternative for the canvas (WCAG 1.1.1). When this or
   * `aria-labelledby` is set, the canvas becomes `role="img"` with that name;
   * describe what the chart shows ("Monthly revenue, Jan–Jun 2026"), and give
   * the exact values elsewhere (a table, `aria-describedby`) if they matter.
   */
  'aria-label'?: string;
  /** Id(s) of the visible title naming the chart, e.g. the Container title. */
  'aria-labelledby'?: string;
  /** Id(s) of a longer description (summary, data table). Applied to the canvas. */
  'aria-describedby'?: string;
  /** Show eCharts loading spinner. */
  loading?: boolean;
  /** Pass-through to setOption. Default true (replace, don't merge). */
  notMerge?: boolean;
  /** Called once per init with the live ECharts instance. */
  onReady?: (instance: ECharts) => void;
  /**
   * Ion `ChartLegend` below the canvas.
   *   undefined (default) — shown when the option's `legend.show !== false`.
   *   `true` / config     — always shown (config sets `title` / `layout`).
   *   `false`             — never shown (the eCharts canvas legend is hidden
   *                         either way; render your own ChartLegend if needed).
   */
  legend?: boolean | ChartLegendConfig;
}

type LegendOption = {
  show?: boolean;
  data?: (string | { name?: string })[];
  selected?: Record<string, boolean>;
  formatter?: string | ((name: string) => string);
  [key: string]: unknown;
};

type LegendEntry = { name: string; label: string; color: string };

const firstLegend = (option: EChartsCoreOption): LegendOption | undefined => {
  const l = (option as { legend?: LegendOption | LegendOption[] }).legend;
  return Array.isArray(l) ? l[0] : l;
};

const optionWantsLegend = (option: EChartsCoreOption): boolean => {
  const l = firstLegend(option);
  return !!l && l.show !== false;
};

/** The option eCharts actually gets: legend kept (it owns selection + series
 *  filtering) but not drawn, with the user's current toggles carried over; and
 *  default tooltips swapped for the Ion ChartPopover (see `withIonPopover`). */
const withHiddenLegend = (
  option: EChartsCoreOption,
  selected: Record<string, boolean>,
  renderPopover: PopoverRenderer,
): EChartsCoreOption => {
  const raw = (option as { legend?: LegendOption | LegendOption[] }).legend;
  const hide = (l: LegendOption = {}): LegendOption => ({
    ...l,
    show: false,
    selected: { ...(l.selected ?? {}), ...selected },
  });
  return withIonPopover(
    {
      ...option,
      // Charts render in place — no eCharts entry / update animation. An
      // option can opt back in with `animation: true`.
      animation: (option as { animation?: boolean }).animation ?? false,
      legend: Array.isArray(raw) ? raw.map(hide) : hide(raw),
    },
    renderPopover,
  );
};

type TooltipOption = {
  show?: boolean;
  formatter?: unknown;
  valueFormatter?: (value: unknown, dataIndex: number) => string;
  [key: string]: unknown;
};

type PopoverRenderer = (params: unknown, valueFormatter?: TooltipOption['valueFormatter']) => HTMLElement | string;

// eCharts' own tooltip box, made chromeless — the ChartPopover inside it paints
// the surface (bg / border / radius / shadow / padding all come from Figma
// 52692:135510). Overrides the theme's tooltip box + eCharts' default shadow.
const CHROMELESS_TOOLTIP = {
  padding: 0,
  borderWidth: 0,
  borderRadius: 0,
  backgroundColor: 'transparent',
  shadowBlur: 0,
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  shadowColor: 'transparent',
  extraCssText: '',
};

/** Swap every default tooltip (no formatter, or the shared axisTooltipFormatter)
 *  for the Ion ChartPopover. A custom formatter is left alone. */
const withIonPopover = (option: EChartsCoreOption, renderPopover: PopoverRenderer): EChartsCoreOption => {
  const raw = (option as { tooltip?: TooltipOption | TooltipOption[] }).tooltip;
  if (!raw) return option;
  const swap = (t: TooltipOption): TooltipOption => {
    if (t.show === false) return t;
    if (t.formatter != null && t.formatter !== axisTooltipFormatter) return t;
    const { valueFormatter } = t;
    return {
      ...t,
      ...CHROMELESS_TOOLTIP,
      formatter: (params: unknown) => renderPopover(params, valueFormatter),
    };
  };
  return { ...option, tooltip: Array.isArray(raw) ? raw.map(swap) : swap(raw) };
};

const paletteColor = (i: number) => `var(--c3-style-chart-chart-${(i % 8) + 1})`;

const CSS_VAR_COLOR = /^var\(\s*(--[\w-]+)\s*\)$/;

/** eCharts paints to canvas, which can't read CSS custom properties. Any
 *  option string that is exactly `var(--token)` is resolved to its computed
 *  color here — at every apply, so a theme flip (which re-inits + re-applies)
 *  picks up the new mode's value. Functions and non-plain objects pass through. */
const resolveCssVarColors = (value: unknown, cache = new Map<string, string>()): unknown => {
  if (typeof value === 'string') {
    const m = CSS_VAR_COLOR.exec(value);
    if (!m) return value;
    let c = cache.get(m[1]);
    if (c === undefined) {
      c = readColor(m[1]);
      cache.set(m[1], c);
    }
    return c || value;
  }
  if (Array.isArray(value)) return value.map((v) => resolveCssVarColors(v, cache));
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveCssVarColors(v, cache);
    return out;
  }
  return value;
};

const visualColor = (
  instance: ECharts,
  finder: { seriesIndex: number; dataIndex?: number },
  fallback: string,
): string => {
  try {
    const c = instance.getVisual(finder, 'color');
    return typeof c === 'string' && c ? c : fallback;
  } catch {
    return fallback;
  }
};

/** Legend entries in eCharts' own order: `legend.data` if given, else series
 *  names (pie: slice names). Colors are the resolved series / slice visuals. */
const readLegendEntries = (instance: ECharts, option: EChartsCoreOption): LegendEntry[] => {
  const legendOpt = firstLegend(option) ?? {};
  const fmt = legendOpt.formatter;
  const format = (name: string) =>
    typeof fmt === 'function' ? fmt(name) : typeof fmt === 'string' ? fmt.replace(/\{name\}/g, name) : name;

  const raw = (option as { series?: unknown }).series;
  const series = (Array.isArray(raw) ? raw : raw ? [raw] : []) as {
    type?: string;
    name?: string;
    data?: unknown[];
  }[];

  const colors = new Map<string, string>();
  const order: string[] = [];
  series.forEach((s, seriesIndex) => {
    if (s.type === 'pie') {
      (s.data ?? []).forEach((d, dataIndex) => {
        const name = (d as { name?: string })?.name;
        if (!name || colors.has(name)) return;
        colors.set(name, visualColor(instance, { seriesIndex, dataIndex }, paletteColor(dataIndex)));
        order.push(name);
      });
    } else if (s.name && !colors.has(s.name)) {
      colors.set(s.name, visualColor(instance, { seriesIndex }, paletteColor(seriesIndex)));
      order.push(s.name);
    }
  });

  const names = legendOpt.data
    ? legendOpt.data.map((d) => (typeof d === 'string' ? d : d?.name)).filter((n): n is string => !!n)
    : order;

  return names.map((name, i) => ({
    name,
    label: format(name),
    color: colors.get(name) ?? paletteColor(i),
  }));
};

export function Chart({
  option,
  height = 320,
  className,
  loading = false,
  notMerge = true,
  onReady,
  legend,
  style,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  ...props
}: ChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<ECharts | null>(null);

  const legendOn = legend === false ? false : legend ? true : optionWantsLegend(option);
  const legendConfig: ChartLegendConfig = typeof legend === 'object' ? legend : {};

  const [entries, setEntries] = useState<LegendEntry[]>([]);
  const [zoomTip, setZoomTip] = useState<ZoomHandleTip | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  // Hover popover: eCharts calls the formatter on hover; we render the Ion
  // ChartPopover into this stable host (portal) and hand the host back to
  // eCharts, which appends + positions it. flushSync so the content is laid out
  // before eCharts measures the box to position it.
  const [popoverHost] = useState(() => document.createElement('div'));
  const [popover, setPopover] = useState<ChartPopoverData | null>(null);
  const renderPopover = useCallback<PopoverRenderer>(
    (params, valueFormatter) => {
      const data = chartPopoverData(params, valueFormatter);
      if (!data.items.length) return '';
      flushSync(() => setPopover(data));
      return popoverHost;
    },
    [popoverHost],
  );
  // Mirrors `selected` for the init / option effects (they must not re-run on toggle).
  const selectedRef = useRef<Record<string, boolean>>({});
  const legendOnRef = useRef(legendOn);
  useEffect(() => {
    legendOnRef.current = legendOn;
  }, [legendOn]);

  // Apply the option (legend hidden + toggles carried over) and re-read entries.
  // The eCharts canvas legend is NEVER drawn — Figma only uses the Ion
  // ChartLegend (43930-9760) of LegendLabels, below the chart. `legend={false}`
  // means "no Ion legend from <Chart>" (e.g. the caller renders its own), not
  // "fall back to eCharts' legend".
  const apply = useCallback(
    (instance: ECharts, opt: EChartsCoreOption) => {
      instance.setOption(
        resolveCssVarColors(
          withHiddenLegend(
            resolvePieInsets(opt, instance.getWidth(), instance.getHeight()),
            selectedRef.current,
            renderPopover,
          ),
        ) as EChartsCoreOption,
        { notMerge },
      );
      if (!legendOnRef.current) {
        setEntries([]);
        return;
      }
      setEntries(readLegendEntries(instance, opt));
      const initial = { ...(firstLegend(opt)?.selected ?? {}), ...selectedRef.current };
      selectedRef.current = initial;
      setSelected(initial);
    },
    [notMerge, renderPopover],
  );

  // Reads the LATEST option/onReady at (re)init time without making the init
  // effect depend on them — option changes are synced by the effect below, so
  // depending on `option` here would force a full re-init on every change.
  const applyInitial = useEffectEvent((instance: ECharts) => {
    apply(instance, option);
  });
  const notifyReady = useEffectEvent((instance: ECharts) => {
    onReady?.(instance);
  });
  const applyLoading = useEffectEvent((instance: ECharts) => {
    if (loading) instance.showLoading();
  });
  // Resize, then re-resolve size-dependent radii (pie inset → px radius;
  // a no-op merge for every other option).
  const resizeInstance = useEffectEvent((instance: ECharts) => {
    instance.resize();
    const resolved = resolvePieInsets(option, instance.getWidth(), instance.getHeight());
    if (resolved === option) return;
    const raw = (resolved as { series?: unknown }).series;
    const series = (Array.isArray(raw) ? raw : [raw]) as Record<string, unknown>[];
    instance.setOption({ series: series.map((s) => (s?.type === 'pie' ? { radius: s.radius } : {})) });
  });

  // Init + theme-refresh + resize. Runs once per mount. The eCharts runtime is
  // loaded lazily here; the canvas div already reserves `height`, so there is
  // no layout shift while it loads. Unmounting before it resolves is a no-op.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Same DOM survives theme re-inits, so one subscription covers them.
    const unsubTip = subscribeZoomHandleTip(container, setZoomTip);
    let disposed = false;
    let teardown: (() => void) | undefined;

    void loadECharts().then(({ echarts }) => {
      if (disposed) return;
      ensureC3Theme(echarts);

      const init = (): ECharts => {
        const instance = echarts.init(container, C3_THEME_NAME, {
          renderer: 'canvas',
        });
        applyInitial(instance);
        // The hidden eCharts legend is the source of truth for selection.
        instance.on('legendselectchanged', (e: unknown) => {
          const next = { ...((e as { selected?: Record<string, boolean> }).selected ?? {}) };
          selectedRef.current = next;
          setSelected(next);
        });
        // `loading` may have been set before the runtime arrived.
        applyLoading(instance);
        notifyReady(instance);
        return instance;
      };

      let instance = init();
      instanceRef.current = instance;

      const handleResize = () => resizeInstance(instance);
      window.addEventListener('resize', handleResize);

      // `window.resize` alone misses container-driven layout changes — a card
      // reflowing in a grid, a sidebar collapsing, a Storybook docs page
      // settling into its final width. eCharts caches the canvas size from
      // whatever the container measured at init, so without this the chart
      // stays sized to that first (sometimes too-narrow, or 0-width mid-layout)
      // measurement and visibly clips against its own container afterward.
      const resizeObserver = new ResizeObserver(() => resizeInstance(instance));
      resizeObserver.observe(container);

      // Re-init on theme flip; toggled-off series stay off (selectedRef), and
      // legend colors are re-read from the new palette.
      const unsubTheme = subscribeToThemeChanges(() => {
        setZoomTip(null);
        instance.dispose();
        instance = init();
        instanceRef.current = instance;
      });

      teardown = () => {
        window.removeEventListener('resize', handleResize);
        resizeObserver.disconnect();
        unsubTheme();
        instance.dispose();
        instanceRef.current = null;
      };
    });

    return () => {
      disposed = true;
      unsubTip();
      teardown?.();
    };
  }, []);

  // Sync option changes without re-initing the instance.
  const firstSync = useRef(true);
  useEffect(() => {
    if (firstSync.current) {
      firstSync.current = false;
      return;
    }
    if (instanceRef.current) apply(instanceRef.current, option);
  }, [option, apply, legendOn]);

  // Loading state
  useEffect(() => {
    const inst = instanceRef.current;
    if (!inst) return;
    if (loading) inst.showLoading();
    else inst.hideLoading();
  }, [loading]);

  const showLegend = legendOn && entries.length > 0;
  // A canvas has no text alternative of its own; once the caller names the
  // chart, expose the canvas as one image with that name (WCAG 1.1.1).
  const named = !!(ariaLabel || ariaLabelledBy);

  // The canvas div is ALWAYS the same element (eCharts is bound to it); only
  // the wrapper's layout changes when the legend shows.
  return (
    <div
      {...props}
      data-slot="chart"
      className={cn(
        'relative w-full',
        showLegend && 'flex flex-col items-start gap-[var(--c3-style-spacing-16)]',
        className,
      )}
      style={showLegend ? style : { height, ...style }}
    >
      <div
        ref={containerRef}
        data-slot="chart-canvas"
        role={named ? 'img' : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        className="w-full"
        style={{ height: showLegend ? height : '100%' }}
      />
      {popover
        ? createPortal(<ChartPopover title={popover.title} items={popover.items} />, popoverHost)
        : null}
      {zoomTip ? (
        // Zero-interaction anchor over the handle; the canvas keeps every
        // pointer event. `updatePositionStrategy="always"` re-positions the
        // bubble every frame so it follows the handle while dragging.
        <Tooltip open>
          <TooltipTrigger asChild>
            <span
              aria-hidden
              data-slot="chart-zoom-handle-anchor"
              className="pointer-events-none absolute"
              style={{
                left: zoomTip.rect.x,
                top: zoomTip.rect.y,
                width: zoomTip.rect.width,
                height: zoomTip.rect.height,
              }}
            />
          </TooltipTrigger>
          <TooltipContent side={zoomTip.side} updatePositionStrategy="always">
            {zoomTip.text}
          </TooltipContent>
        </Tooltip>
      ) : null}
      {showLegend ? (
        <ChartLegend title={legendConfig.title} layout={legendConfig.layout}>
          {entries.map((e) => (
            <LegendLabel
              key={e.name}
              color={e.color}
              inactive={selected[e.name] === false}
              onInactiveChange={() =>
                instanceRef.current?.dispatchAction({ type: 'legendToggleSelect', name: e.name })
              }
            >
              {e.label}
            </LegendLabel>
          ))}
        </ChartLegend>
      ) : null}
    </div>
  );
}

Chart.displayName = 'Chart';
