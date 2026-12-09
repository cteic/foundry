import { useMemo, useState, type CSSProperties, type MouseEvent } from 'react';

import type { DataPoint } from '../core/types.js';
import { chartColors } from '../utils/color.js';
import { Axis } from './axis.js';
import { Crosshair } from './crosshair.js';
import { Grid } from './grid.js';
import {
  createSeriesAxes,
  createSeriesChartGeometry,
  getSeriesHover,
  layoutSeriesTooltip,
  seriesMargin as margin,
  type SeriesChartGeometry,
  type SeriesHover,
} from './series-chart-geometry.js';
import { ChartTooltip } from './tooltip.js';
import { useChartWidth } from './use-chart-width.js';

export interface ChartSeries {
  /** Unique within the chart. */
  key: string;
  /** Shown in the legend and the tooltip. */
  label: string;
  /** Points in ascending `x` order. */
  data: DataPoint[];
  color?: string;
  /** Draw a dashed line, for a target, model or estimate. */
  dashed?: boolean;
}

/** A labelled vertical line at one `x` value, such as an event date. */
export interface ChartMarker {
  x: number;
  label: string;
}

export interface SeriesChartProps {
  /** Lines that share both axes. The first one drives the crosshair. */
  series: ChartSeries[];
  /** `log` suits values that span several orders of magnitude. Points at or below zero are skipped. */
  scale?: 'linear' | 'log';
  markers?: ChartMarker[];
  height?: number;
  formatValue?: (value: number) => string;
  formatTime?: (value: number) => string;
  /** Read by screen readers in place of the drawing. */
  ariaLabel?: string;
  className?: string;
}

type Formatter = (value: number) => string;

const NO_MARKERS: ChartMarker[] = [];
const LEGEND_FONT_SIZE = 11;
const LEGEND_GAP = 14;
const svgStyle: CSSProperties = { display: 'block' };
const tooltipBodyStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2 };
const tooltipTimeStyle: CSSProperties = { opacity: 0.6, fontSize: 11 };

function defaultFormatValue(value: number): string {
  return value.toLocaleString();
}

function defaultFormatTime(value: number): string {
  return new Date(value).toLocaleDateString();
}

interface LayerProps {
  geometry: SeriesChartGeometry;
  height: number;
}

function Markers({ geometry, height }: LayerProps) {
  return geometry.markers.map((marker) => (
    <g key={marker.x} data-marker={marker.label}>
      <line
        x1={marker.position}
        x2={marker.position}
        y1={margin.top}
        y2={height - margin.bottom}
        stroke={chartColors.crosshair}
        strokeDasharray="2,4"
      />
      <text
        x={marker.position + 4}
        y={height - margin.bottom - 6}
        fill={chartColors.text}
        fontSize={10}
        fontFamily="system-ui, sans-serif"
      >
        {marker.label}
      </text>
    </g>
  ));
}

function Lines({ geometry }: Pick<LayerProps, 'geometry'>) {
  return geometry.lines.map((line) => (
    <path
      key={line.key}
      data-series={line.key}
      d={line.path}
      fill="none"
      stroke={line.color}
      strokeWidth={1.5}
      strokeLinejoin="round"
      {...(line.dashed ? { strokeDasharray: '5,4' } : {})}
    />
  ));
}

function Legend({ geometry }: Pick<LayerProps, 'geometry'>) {
  return (
    <text
      x={margin.left + 8}
      y={margin.top + LEGEND_FONT_SIZE}
      fontSize={LEGEND_FONT_SIZE}
      fontFamily="system-ui, sans-serif"
    >
      {geometry.lines.map((line, i) => (
        <tspan key={line.key} fill={line.color} dx={i === 0 ? 0 : LEGEND_GAP}>
          {line.label}
        </tspan>
      ))}
    </text>
  );
}

interface HoverLayerProps {
  hover: SeriesHover;
  width: number;
  height: number;
  formatTime: Formatter;
  formatValue: Formatter;
}

function HoverLayer({ hover, width, height, formatTime, formatValue }: HoverLayerProps) {
  const tooltip = layoutSeriesTooltip(hover, { width, formatTime, formatValue });
  return (
    <>
      <Crosshair x={hover.x} y={hover.y} visible width={width} height={height} margin={margin} />
      <ChartTooltip
        x={tooltip.x}
        y={tooltip.y}
        visible
        width={tooltip.width}
        height={tooltip.height}
      >
        <div style={tooltipBodyStyle}>
          <span style={tooltipTimeStyle}>{tooltip.time}</span>
          {tooltip.lines.map((line) => (
            <span key={line.key} style={{ color: line.color }}>
              {line.text}
            </span>
          ))}
        </div>
      </ChartTooltip>
    </>
  );
}

interface PlotProps extends LayerProps {
  width: number;
  formatTime: Formatter;
  formatValue: Formatter;
}

function Plot({ geometry, width, height, formatTime, formatValue }: PlotProps) {
  const axes = createSeriesAxes(geometry, { formatTime, formatValue });
  return (
    <>
      <Grid xTicks={axes.xTicks} yTicks={axes.yTicks} {...{ width, height, margin }} />
      <Markers geometry={geometry} height={height} />
      <Lines geometry={geometry} />
      <Axis
        domain={geometry.yDomain}
        scale={geometry.scaleY}
        orientation="left"
        position={margin.left}
        length={height - margin.top - margin.bottom}
        ticks={axes.yTicks}
      />
      <Axis
        domain={geometry.xDomain}
        scale={geometry.scaleX}
        orientation="bottom"
        position={height - margin.bottom}
        length={width - margin.left - margin.right}
        ticks={axes.xTicks}
      />
      <Legend geometry={geometry} />
    </>
  );
}

export interface SeriesChartViewProps {
  geometry: SeriesChartGeometry | null;
  hover: SeriesHover | null;
  width: number;
  height: number;
  formatValue: Formatter;
  formatTime: Formatter;
  ariaLabel?: string | undefined;
  onHoverXChange: (x: number | null) => void;
}

/** The drawing alone: no effects and no state, so it renders on the server too. */
export function SeriesChartView({
  geometry,
  hover,
  width,
  height,
  formatValue,
  formatTime,
  ariaLabel,
  onHoverXChange,
}: SeriesChartViewProps) {
  if (!geometry) return null;

  function handleMove(event: MouseEvent<SVGSVGElement>) {
    onHoverXChange(event.clientX - event.currentTarget.getBoundingClientRect().left);
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        onHoverXChange(null);
      }}
      style={svgStyle}
      {...(ariaLabel ? { role: 'img', 'aria-label': ariaLabel } : {})}
    >
      <Plot {...{ geometry, width, height, formatTime, formatValue }} />
      {hover && <HoverLayer {...{ hover, width, height, formatTime, formatValue }} />}
    </svg>
  );
}

/**
 * Several lines on shared axes, with a legend, optional event markers and a
 * crosshair that reads every line at once. Use it to compare a measured
 * series with a model or a target: price against a valuation model, or
 * training load against a plan. `scale="log"` handles values that span
 * several orders of magnitude.
 */
export function SeriesChart({
  series,
  scale = 'linear',
  markers = NO_MARKERS,
  height = 360,
  formatValue = defaultFormatValue,
  formatTime = defaultFormatTime,
  ariaLabel,
  className,
}: SeriesChartProps) {
  const { containerRef, width } = useChartWidth();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const geometry = useMemo(
    () => createSeriesChartGeometry({ series, markers, scale, width, height }),
    [series, markers, scale, width, height]
  );
  const hover = useMemo(() => getSeriesHover(geometry, hoverX), [geometry, hoverX]);

  return (
    <div ref={containerRef} className={className} style={{ width: '100%', height }}>
      <SeriesChartView
        {...{ geometry, hover, width, height, formatValue, formatTime, ariaLabel }}
        onHoverXChange={setHoverX}
      />
    </div>
  );
}
