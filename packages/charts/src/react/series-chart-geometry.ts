import { computeAxisTicks, type TickData } from '../core/axis.js';
import { generateLinePath } from '../core/line.js';
import {
  computeDomain,
  computeLogDomain,
  createLinearScale,
  createLogScale,
  logTicks,
} from '../core/scales.js';
import { bisectNearest } from '../core/tooltip-math.js';
import type { DataPoint } from '../core/types.js';
import { at } from '../utils/at.js';
import { chartColors } from '../utils/color.js';
import type { ChartMarker, ChartSeries, SeriesChartProps } from './series-chart.js';

export const seriesMargin = { top: 16, right: 16, bottom: 28, left: 72 };
const DOMAIN_PADDING = 0.05;
const X_TICK_COUNT = 6;
const Y_TICK_COUNT = 5;

type Formatter = (value: number) => string;

interface GeometryOptions {
  series: ChartSeries[];
  markers: ChartMarker[];
  scale: NonNullable<SeriesChartProps['scale']>;
  width: number;
  height: number;
}

/** A log axis cannot place zero or a negative value, so those points are left out. */
function plottable(data: DataPoint[], scale: GeometryOptions['scale']): DataPoint[] {
  return scale === 'log' ? data.filter((point) => point.y > 0) : data;
}

function createValueAxis(values: number[], { scale, height }: GeometryOptions) {
  const range: [number, number] = [height - seriesMargin.bottom, seriesMargin.top];
  if (scale === 'log') {
    const domain = computeLogDomain(values, DOMAIN_PADDING);
    return { domain, scaleY: createLogScale({ domain, range }), ticks: logTicks(...domain) };
  }
  const domain = computeDomain(values, DOMAIN_PADDING);
  return { domain, scaleY: createLinearScale({ domain, range }), ticks: null };
}

export function createSeriesChartGeometry(options: GeometryOptions) {
  const { markers, scale, width } = options;
  const lines = options.series
    .map((entry, i) => ({
      key: entry.key,
      label: entry.label,
      color: entry.color ?? at(chartColors.series, i % chartColors.series.length),
      dashed: entry.dashed ?? false,
      data: plottable(entry.data, scale),
    }))
    .filter((line) => line.data.length >= 2);
  if (lines.length === 0) return null;

  const points = lines.flatMap((line) => line.data);
  const xDomain = computeDomain(points.map((point) => point.x));
  const scaleX = createLinearScale({
    domain: xDomain,
    range: [seriesMargin.left, width - seriesMargin.right],
  });
  const valueAxis = createValueAxis(
    points.map((point) => point.y),
    options
  );

  return {
    xDomain,
    scaleX,
    yDomain: valueAxis.domain,
    scaleY: valueAxis.scaleY,
    logTickValues: valueAxis.ticks,
    lines: lines.map((line) => ({
      ...line,
      path: generateLinePath(line.data, scaleX, valueAxis.scaleY, 'linear'),
    })),
    markers: markers
      .filter((marker) => marker.x >= xDomain[0] && marker.x <= xDomain[1])
      .map((marker) => ({ ...marker, position: scaleX(marker.x) })),
  };
}

export type SeriesChartGeometry = NonNullable<ReturnType<typeof createSeriesChartGeometry>>;

interface AxisFormat {
  formatTime: Formatter;
  formatValue: Formatter;
}

function isInside(tick: TickData, [start, end]: [number, number]): boolean {
  return tick.value >= start && tick.value <= end;
}

/**
 * Axis ticks for the chart, each inside its domain. A log axis uses the
 * powers of ten, and falls back to evenly spaced ticks when the domain is
 * too narrow to hold a power of ten or a 2 or 5 multiple.
 */
export function createSeriesAxes(
  geometry: SeriesChartGeometry,
  { formatTime, formatValue }: AxisFormat
): { xTicks: TickData[]; yTicks: TickData[] } {
  const { scaleX, scaleY, xDomain, yDomain, logTickValues } = geometry;
  const yTicks =
    logTickValues && logTickValues.length > 0
      ? logTickValues.map((value) => ({
          value,
          position: scaleY(value),
          label: formatValue(value),
        }))
      : computeAxisTicks(yDomain, scaleY, Y_TICK_COUNT, formatValue);
  return {
    xTicks: computeAxisTicks(xDomain, scaleX, X_TICK_COUNT, formatTime).filter((tick) =>
      isInside(tick, xDomain)
    ),
    yTicks: yTicks.filter((tick) => isInside(tick, yDomain)),
  };
}

const TOOLTIP_WIDTH = 170;
const TOOLTIP_BASE_HEIGHT = 40;
const TOOLTIP_LINE_HEIGHT = 18;
const TOOLTIP_OFFSET = 10;

export interface TooltipLine {
  key: string;
  color: string;
  text: string;
}

/**
 * Where the tooltip sits and what it says. The box stays inside the plot on
 * the right, and never starts left of the chart on a narrow screen.
 */
export function layoutSeriesTooltip(
  hover: SeriesHover,
  { width, formatTime, formatValue }: { width: number } & AxisFormat
) {
  const lines: TooltipLine[] = hover.readings.map((reading) => ({
    key: reading.key,
    color: reading.color,
    text: `${reading.label} ${reading.value === null ? 'n/a' : formatValue(reading.value)}`,
  }));
  return {
    x: Math.max(Math.min(hover.x, width - seriesMargin.right - TOOLTIP_WIDTH - TOOLTIP_OFFSET), 0),
    y: seriesMargin.top + 40,
    width: TOOLTIP_WIDTH,
    height: TOOLTIP_BASE_HEIGHT + TOOLTIP_LINE_HEIGHT * lines.length,
    time: formatTime(hover.time),
    lines,
  };
}

/**
 * The reading under the pointer: the nearest point of the first series sets
 * the time, and every other series reports its own nearest point to it.
 */
export function getSeriesHover(geometry: SeriesChartGeometry | null, hoverX: number | null) {
  if (!geometry || hoverX === null) return null;
  const primary = bisectNearest(at(geometry.lines, 0).data, hoverX, geometry.scaleX);
  if (!primary) return null;
  const x = geometry.scaleX(primary.point.x);

  return {
    x,
    y: geometry.scaleY(primary.point.y),
    time: primary.point.x,
    readings: geometry.lines.map((line) => ({
      key: line.key,
      label: line.label,
      color: line.color,
      value: bisectNearest(line.data, x, geometry.scaleX)?.point.y ?? null,
    })),
  };
}

export type SeriesHover = NonNullable<ReturnType<typeof getSeriesHover>>;
