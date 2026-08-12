import { describe, expect, it } from 'vitest';
import { trendDelta, trendDirection, trendPolyline } from './trend';

describe('dashboard active-plan trend', () => {
  it('derives increase, decrease, and stability from the last two months', () => {
    expect(
      trendDirection([
        { month: '2026-07', count: 2 },
        { month: '2026-08', count: 3 },
      ]),
    ).toBe('up');
    expect(
      trendDirection([
        { month: '2026-07', count: 3 },
        { month: '2026-08', count: 2 },
      ]),
    ).toBe('down');
    expect(trendDirection([{ month: '2026-08', count: 2 }])).toBe('stable');
  });

  it('returns the signed delta and deterministic SVG points', () => {
    const points = [
      { month: '2026-07', count: 2 },
      { month: '2026-08', count: 4 },
    ];
    expect(trendDelta(points)).toBe(2);
    expect(trendPolyline(points, 100, 50, 10)).toBe('10.0,25.0 90.0,10.0');
  });
});
