export type TrendPoint = { month: string; count: number };

export type TrendDirection = 'up' | 'down' | 'stable';

export function trendDirection(points: TrendPoint[]): TrendDirection {
  const previous = points.at(-2)?.count;
  const current = points.at(-1)?.count;
  if (previous === undefined || current === undefined || previous === current)
    return 'stable';
  return current > previous ? 'up' : 'down';
}

export function trendDelta(points: TrendPoint[]): number {
  const previous = points.at(-2)?.count ?? 0;
  const current = points.at(-1)?.count ?? previous;
  return current - previous;
}

export function trendPolyline(
  points: TrendPoint[],
  width = 640,
  height = 180,
  padding = 12,
): string {
  if (!points.length) return '';
  const maximum = Math.max(1, ...points.map((point) => point.count));
  const horizontalRange = width - padding * 2;
  const verticalRange = height - padding * 2;
  return points
    .map((point, index) => {
      const x =
        padding +
        (points.length === 1
          ? 0
          : (index / (points.length - 1)) * horizontalRange);
      const y =
        padding + verticalRange - (point.count / maximum) * verticalRange;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}
