import { describe, it, expect } from 'vitest';

import {
  waterfallBlocks,
  alignedDualAxisScales,
  CHART_EVENTS_SERIES_ID,
  chartPopoverData,
  gaugeArcGeometry,
  gaugeArcAngles,
  sankeyChartOption,
  pieChartOption,
  PIE_CHART_PADDING,
  PIE_INSET_KEY,
  resolvePieInsets,
} from './chart-options';

describe('pieChartOption (Figma Pie Chart 45830:5999)', () => {
  const data = [
    { name: 'A', value: 50 },
    { name: 'B', value: 30 },
    { name: 'C', value: 20 },
  ];
  type PieSeries = {
    radius: string;
    percentPrecision: number;
    label: { formatter: string; distanceToLabelLine: number };
    labelLine: { length: number; length2: number };
    data: { itemStyle?: { color: string } }[];
  };
  const series = (o: ReturnType<typeof pieChartOption>) => (o as { series: PieSeries[] }).series[0];

  it('resolves the radius to min(w, h) / 2 − 48 (102px pie radius in a 300px frame)', () => {
    const opt = pieChartOption({ data, labelPosition: 'inside' });
    expect(PIE_CHART_PADDING).toBe(48);
    expect((series(opt) as unknown as Record<string, unknown>)[PIE_INSET_KEY]).toBe(48);
    expect((series(resolvePieInsets(opt, 300, 300)) as unknown as { radius: number }).radius).toBe(102);
    // Chart Examples 46463:74755 (568×392): outside labels fit → Figma's 148.
    const outsideOpt = pieChartOption({ data });
    expect((series(resolvePieInsets(outsideOpt, 568, 392)) as unknown as { radius: number }).radius).toBe(148);
    // Options without an inset pass through untouched.
    const plain = { series: [{ type: 'bar' }] };
    expect(resolvePieInsets(plain, 300, 300)).toBe(plain);
  });

  it('shrinks the pie on a narrow canvas so side labels are not truncated', () => {
    const r = (o: ReturnType<typeof pieChartOption>) => (series(o) as unknown as { radius: number }).radius;
    const sales = [38, 25, 19, 11, 7].map((value, i) => ({ name: `S${i}`, value }));
    const narrow = r(resolvePieInsets(pieChartOption({ data: sales }), 245, 300));
    expect(narrow).toBeLessThan(75);
    // Inside labels need no side room → the plain 48px inset.
    expect(r(resolvePieInsets(pieChartOption({ data: sales, labelPosition: 'inside' }), 245, 300))).toBe(74);
    // Plenty of width → the Figma radius.
    expect(r(resolvePieInsets(pieChartOption({ data: sales }), 800, 300))).toBe(102);
  });

  it('labels are a whole percentage only, with a 16px pointer tail and 4px gap', () => {
    const s = series(pieChartOption({ data }));
    expect(s.label.formatter).toBe('{d}%');
    expect(s.percentPrecision).toBe(0);
    expect(s.labelLine.length2).toBe(16);
    expect(s.label.distanceToLabelLine).toBe(4);
  });

  it('categorical leaves slice colors to the theme palette', () => {
    expect(series(pieChartOption({ data })).data.every((d) => !d.itemStyle)).toBe(true);
  });

  it('single hue sequential runs deco/indigo dark → light', () => {
    const colors = series(pieChartOption({ data, variant: 'single-hue-sequential' })).data.map((d) => d.itemStyle?.color);
    expect(colors).toEqual([
      'var(--c3-style-deco-indigo-fg)',
      'var(--c3-style-deco-indigo-fg-weak)',
      'var(--c3-style-deco-indigo-bg-strong)',
    ]);
  });

  it('multi hue sequential uses the five deco fg hues', () => {
    const colors = series(pieChartOption({ data, variant: 'multi-hue-sequential' })).data.map((d) => d.itemStyle?.color);
    expect(colors).toEqual([
      'var(--c3-style-deco-teal-fg)',
      'var(--c3-style-deco-indigo-fg)',
      'var(--c3-style-deco-orange-fg)',
    ]);
  });
});

/**
 * Unit tests for the PURE, deterministic math in chart-options.ts — the parts
 * that decide pixel/number geometry independently of eCharts rendering, so a
 * story `play()` test can't assert them directly:
 *   - alignedDualAxisScales: the "nice step" dual-axis tick alignment that lets
 *     a left + right y-axis share one gridline set (the subtle bit: it searches
 *     4–7 intervals for the least-headroom fit, and bails to eCharts' own
 *     `alignTicks` when either series goes negative).
 *   - gaugeArcGeometry / gaugeArcAngles: the gauge ring center/radius and the
 *     eCharts start/end angles per shape, shared with the SVG ruler overlay in
 *     ui/gauge.tsx (so a drift here desyncs the ring from its ticks).
 * These are exported already; importing chart-options only pulls a TYPE from
 * @/lib/echarts (erased at transform), so no eCharts runtime loads here.
 */

describe('alignedDualAxisScales', () => {
  it('shares one gridline set: both axes get min 0 and max = n * interval', () => {
    const [left, right] = alignedDualAxisScales([0, 50, 100], [0, 2, 4]);
    expect(left.min).toBe(0);
    expect(right.min).toBe(0);
    // max must be an exact multiple of the interval (so ticks land evenly).
    expect((left.max as number) % (left.interval as number)).toBeCloseTo(0, 9);
    expect((right.max as number) % (right.interval as number)).toBeCloseTo(0, 9);
    // The chosen interval count is shared → both maxes are n*interval with the
    // SAME n, which is what makes the gridlines coincide.
    const nLeft = (left.max as number) / (left.interval as number);
    const nRight = (right.max as number) / (right.interval as number);
    expect(nLeft).toBe(nRight);
  });

  it('covers the data: max is >= the largest value on each axis', () => {
    const [left, right] = alignedDualAxisScales([0, 37, 91], [0, 1.3, 6.8]);
    expect(left.max as number).toBeGreaterThanOrEqual(91);
    expect(right.max as number).toBeGreaterThanOrEqual(6.8);
  });

  it('rounds the step to a "nice" number (1/2/5 × 10^k), not a raw fraction', () => {
    const [, right] = alignedDualAxisScales([0, 100], [0, 6.8]);
    // 6.8 / n for n in 4..7 is never an integer; niceStep rounds up to a 1/2/5
    // decade step, so the interval is one of those nice magnitudes.
    const step = right.interval as number;
    const mantissa = step / 10 ** Math.floor(Math.log10(step));
    expect([1, 2, 5]).toContainEqual(Math.round(mantissa));
  });

  it('delegates to eCharts alignTicks when either series goes negative', () => {
    const [left, right] = alignedDualAxisScales([-5, 10], [0, 4]);
    // The nice-step search only handles all-non-negative data; a negative value
    // returns the escape hatch ({} left, { alignTicks:true } right).
    expect(left).toEqual({});
    expect(right).toEqual({ alignTicks: true });
  });

  it('is stable for all-zero data (no divide-by-zero, max falls back to 1)', () => {
    const [left, right] = alignedDualAxisScales([0, 0], [0, 0]);
    expect(Number.isFinite(left.max as number)).toBe(true);
    expect(Number.isFinite(right.max as number)).toBe(true);
    expect(left.interval as number).toBeGreaterThan(0);
    expect(right.interval as number).toBeGreaterThan(0);
  });
});

describe('gaugeArcGeometry', () => {
  it('centers the ring and sets the outer radius flush with the canvas edge', () => {
    expect(gaugeArcGeometry(320)).toEqual({ center: 160, radiusPx: 160 });
    expect(gaugeArcGeometry(240)).toEqual({ center: 120, radiusPx: 120 });
  });
});

describe('gaugeArcAngles', () => {
  it('half gauge sweeps the top semicircle (180° → 0°)', () => {
    expect(gaugeArcAngles('half')).toEqual({ startAngle: 180, endAngle: 0 });
  });

  it('arc-240 opens downward (210° → -30°, a 240° sweep)', () => {
    const { startAngle, endAngle } = gaugeArcAngles('arc-240');
    expect(startAngle - endAngle).toBe(240);
  });

  it('full ring is a complete 360° sweep from the top', () => {
    const { startAngle, endAngle } = gaugeArcAngles('full');
    expect(startAngle - endAngle).toBe(360);
  });
});

describe('chartPopoverData (Ion ChartPopover, Figma 52692:135510)', () => {
  it('axis trigger: title = axis label, one row per series, events overlay dropped', () => {
    const data = chartPopoverData([
      { axisValueLabel: 'Mon', seriesId: 'a', seriesName: 'Revenue', color: '#9333ea', dataIndex: 0, value: 12 },
      { axisValueLabel: 'Mon', seriesId: 'b', seriesName: 'Cost', color: '#2563eb', dataIndex: 0, value: ['Mon', 7] },
      { axisValueLabel: 'Mon', seriesId: CHART_EVENTS_SERIES_ID, seriesName: 'Events', dataIndex: 0, value: 1 },
    ]);
    expect(data.title).toBe('Mon');
    expect(data.items.map((i) => [i.label, i.value, i.color])).toEqual([
      ['Revenue', '12', '#9333ea'],
      ['Cost', '7', '#2563eb'],
    ]);
  });

  it('item trigger (pie): title = series name, one row with value + percent', () => {
    const data = chartPopoverData({
      componentSubType: 'pie', seriesName: 'Share', name: 'Alpha', value: 30, percent: 25, color: '#9333ea', dataIndex: 2,
    });
    expect(data.title).toBe('Share');
    expect(data.items).toHaveLength(1);
    expect(data.items[0]).toMatchObject({ label: 'Alpha', value: '30 (25%)' });
  });

  it("item trigger: eCharts' generated name for an unnamed series is never the title", () => {
    const data = chartPopoverData({ componentSubType: 'pie', seriesName: 'series\u00000', name: 'Alpha', value: 1, percent: 100 });
    expect(data.title).toBeUndefined();
    expect(data.items[0].label).toBe('Alpha');
  });

  it('applies tooltip.valueFormatter; non-string colors fall back to undefined', () => {
    const data = chartPopoverData(
      [{ axisValueLabel: 'Q1', seriesName: 'A', color: { type: 'linear' }, dataIndex: 0, value: 1200 }],
      (v) => `$${v}`,
    );
    expect(data.items[0]).toMatchObject({ value: '$1200', color: undefined });
  });
});

describe('sankeyChartOption', () => {
  const nodes = [
    { name: 'a', color: 'chart-1' as const },
    { name: 'b', color: 'accent' as const, label: 'Bee', valueLabel: 'Custom' },
    { name: 'c' },
  ];
  const links = [
    { source: 'a', target: 'b', value: 30 },
    { source: 'a', target: 'c', value: 12 },
  ];
  const series = (opt: unknown) => (opt as { series: Record<string, unknown>[] }).series[0];

  it('uses the Figma geometry: 8px bars, 180px right pad, 16px top/bottom, source-colored links at 0.2', () => {
    const s = series(sankeyChartOption({ nodes, links }));
    expect(s).toMatchObject({
      type: 'sankey',
      left: 0,
      right: 180,
      top: 16,
      bottom: 16,
      nodeWidth: 8,
      nodeGap: 32,
      layoutIterations: 0,
      draggable: true,
      lineStyle: { color: 'source', opacity: 0.2 },
      // The box draws only the 1px border (centered on its edge → distance
      // 16.5, padding 0.5); the fill lives on the rich rows (no 2px ring).
      label: {
        position: 'right',
        distance: 16.5,
        padding: 0.5,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: 'var(--c3-style-basic-border-border)',
      },
    });
  });

  it('maps node colors to chart tokens and builds title / value label lines', () => {
    const data = series(sankeyChartOption({ nodes, links })).data as {
      itemStyle?: { color: string };
      label: { formatter: string };
    }[];
    expect(data[0].itemStyle?.color).toBe('var(--c3-style-chart-chart-1)');
    expect(data[1].itemStyle?.color).toBe('var(--c3-style-chart-accent)');
    expect(data[2].itemStyle).toBeUndefined();
    // Value line defaults to the node's flow total (max of in / out).
    expect(data[0].label.formatter).toBe('{pt| }\n{title|a}\n{gap| }\n{value|42}\n{pb| }');
    expect(data[1].label.formatter).toBe('{pt| }\n{title|Bee}\n{gap| }\n{value|Custom}\n{pb| }');
  });

  it('honors linkOpacity (before after draws 0.25)', () => {
    const s = series(sankeyChartOption({ nodes, links, linkOpacity: 0.25 }));
    expect((s.lineStyle as { opacity: number }).opacity).toBe(0.25);
  });
});

describe('waterfallBlocks', () => {
  const steps = [
    { label: 'A', value: 10 },
    { label: 'B', value: -4 },
    { label: 'T', total: true },
  ];

  it('floats each step from the running total; the total runs from 0', () => {
    const b = waterfallBlocks(steps);
    expect(b.map((x) => [x.start, x.end, x.kind])).toEqual([
      [0, 10, 'increase'],
      [10, 6, 'decrease'],
      [0, 6, 'total'],
    ]);
    expect(b[2].value).toBe(6);
  });

  it('standard colors by sign; total is chart-3 (44523:6000)', () => {
    expect(waterfallBlocks(steps).map((x) => x.colorVar)).toEqual([
      '--c3-style-chart-success',
      '--c3-style-chart-danger',
      '--c3-style-chart-chart-3',
    ]);
  });

  it('positive colors by step order, cycling chart-1..8 (44523:5891)', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ label: `${i}`, value: 1 }));
    const c = waterfallBlocks([...many, { label: 'T', total: true }], 'positive').map((x) => x.colorVar);
    expect(c[0]).toBe('--c3-style-chart-chart-1');
    expect(c[7]).toBe('--c3-style-chart-chart-8');
    expect(c[8]).toBe('--c3-style-chart-chart-1');
    expect(c[9]).toBe('--c3-style-chart-chart-3');
  });
});
