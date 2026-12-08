import { describe, it, expect } from 'vitest';

import { areaChartOption, CHART_EVENTS_SERIES_ID } from './chart-options';

type Series = {
  id?: string;
  name?: string;
  type: string;
  data: number[];
  stack?: string;
  smooth?: boolean;
  yAxisIndex?: number;
  areaStyle?: { opacity: number };
  lineStyle?: { width: number };
};
const seriesOf = (o: ReturnType<typeof areaChartOption>) => (o as { series: Series[] }).series;
const cats = ['a', 'b', 'c'];
const bands = [
  { name: 'A', data: [1, 2, 3] },
  { name: 'B', data: [3, 2, 1] },
];

describe('areaChartOption (Figma Area Chart 43930:15529 + _areaChartType 43930:15873)', () => {
  it('stacked: bands stack, 50% fill + 1px stroke; line is unstacked on the left axis', () => {
    const s = seriesOf(areaChartOption({ categories: cats, series: bands, line: { name: 'L', data: [5, 5, 5] } }));
    expect(s).toHaveLength(3);
    for (const b of s.slice(0, 2)) {
      expect(b.stack).toBe('total');
      expect(b.areaStyle).toEqual({ opacity: 0.5 });
      expect(b.lineStyle?.width).toBe(1);
    }
    expect(s[2]).toMatchObject({ name: 'L', type: 'line', yAxisIndex: 0 });
    expect(s[2].stack).toBeUndefined();
    expect(s[2].areaStyle).toBeUndefined();
  });

  it('percent: each column becomes shares of 100, no stroke, 0–100 scale', () => {
    const o = areaChartOption({ type: 'percent', categories: cats, series: bands });
    const s = seriesOf(o);
    expect(s[0].data).toEqual([25, 50, 75]);
    expect(s[1].data).toEqual([75, 50, 25]);
    expect(s[0].lineStyle?.width).toBe(0);
    expect((o as { yAxis: { min: number; max: number }[] }).yAxis[0]).toMatchObject({ min: 0, max: 100 });
  });

  it('diverging: one unstacked series + a bounded piecewise visualMap split at zero', () => {
    const o = areaChartOption({ type: 'diverging', categories: cats, series: [{ name: 'V', data: [3, -2, 1] }] });
    const s = seriesOf(o);
    expect(s).toHaveLength(1);
    expect(s[0].stack).toBeUndefined();
    const vm = (o as { visualMap: { pieces: Record<string, number>[] } }).visualMap;
    // Finite bounds: open-ended pieces crash eCharts' line gradient.
    expect(vm.pieces.every((p) => Object.values(p).every((v) => typeof v !== 'number' || Number.isFinite(v)))).toBe(true);
    expect(vm.pieces[0]).toMatchObject({ gt: 0 });
    expect(vm.pieces[1]).toMatchObject({ lte: 0 });
  });

  it('smooth / line are drawn for stacked only (ignored elsewhere)', () => {
    const s = seriesOf(
      areaChartOption({ type: 'percent', smooth: true, line: { name: 'L', data: [1, 1, 1] }, categories: cats, series: bands }),
    );
    expect(s).toHaveLength(2);
    expect(s.every((x) => !x.smooth)).toBe(true);
  });

  it('caps the series at 4 (Figma draws 4 bands)', () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ name: `S${i}`, data: [1, 1, 1] }));
    expect(seriesOf(areaChartOption({ categories: cats, series: five }))).toHaveLength(4);
  });

  it('two y-axes: the line reads the right axis with one shared gridline set', () => {
    const o = areaChartOption({ categories: cats, series: bands, line: { name: 'L', data: [10, 20, 30] }, twoYAxes: true });
    const s = seriesOf(o);
    expect(s[2].yAxisIndex).toBe(1);
    const [l, r] = (o as { yAxis: { max: number; interval: number }[] }).yAxis;
    expect(l.max / l.interval).toBe(r.max / r.interval);
  });

  it('keeps the event markers series last', () => {
    const s = seriesOf(areaChartOption({ categories: cats, series: bands, events: [{ at: 1, type: 'circle' }] }));
    expect(s[s.length - 1].id).toBe(CHART_EVENTS_SERIES_ID);
  });
});
