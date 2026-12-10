import { chartColors } from '../utils/color.js';
import type { TradingGeometry } from './trading-chart-geometry.js';
import { tradingMargin as margin, RSI_LOWER, RSI_UPPER } from './trading-chart-geometry.js';

export interface TradingColors {
  rising: string;
  falling: string;
  bandEdge: string;
  bandMiddle: string;
  volumeAverage: string;
  rsi: string;
}

interface LayerProps {
  geometry: TradingGeometry;
  width: number;
  height: number;
  colors: TradingColors;
}

const AXIS_FONT = { fontSize: 10, fontFamily: 'system-ui, sans-serif' } as const;
const AXIS_LABEL_INSET = 6;
const VOLUME_OPACITY = 0.45;
const BAND_FILL_OPACITY = 0.06;
const RSI_BAND_OPACITY = 0.08;

export function TradingGrid({ geometry, width, height }: Omit<LayerProps, 'colors'>) {
  return (
    <g data-layer="grid">
      {geometry.priceTicks.map((tick) => (
        <line
          key={`p-${String(tick.value)}`}
          x1={margin.left}
          x2={width - margin.right}
          y1={tick.position}
          y2={tick.position}
          stroke={chartColors.grid}
        />
      ))}
      {geometry.timeTicks.map((tick) => (
        <line
          key={`t-${String(tick.value)}`}
          x1={tick.position}
          x2={tick.position}
          y1={margin.top}
          y2={height - margin.bottom}
          stroke={chartColors.grid}
        />
      ))}
    </g>
  );
}

export function TradingCandles({ geometry, colors }: Pick<LayerProps, 'geometry' | 'colors'>) {
  return (
    <g data-layer="candles">
      {geometry.bodies.map((body) => {
        const color = body.rising ? colors.rising : colors.falling;
        return (
          <g key={body.candle.time}>
            <line x1={body.x} x2={body.x} y1={body.wickTop} y2={body.wickBottom} stroke={color} />
            <rect
              x={body.bodyX}
              y={body.bodyY}
              width={body.bodyWidth}
              height={body.bodyHeight}
              fill={color}
            />
          </g>
        );
      })}
    </g>
  );
}

export function TradingBands({ geometry, colors }: Pick<LayerProps, 'geometry' | 'colors'>) {
  const { bands } = geometry;
  if (!bands) return null;
  return (
    <g data-layer="bollinger">
      <path d={bands.fill} fill={colors.bandEdge} fillOpacity={BAND_FILL_OPACITY} />
      <path d={bands.upper} fill="none" stroke={colors.bandEdge} />
      <path d={bands.lower} fill="none" stroke={colors.bandEdge} />
      <path d={bands.middle} fill="none" stroke={colors.bandMiddle} />
    </g>
  );
}

export function TradingVolume({ geometry, colors }: Pick<LayerProps, 'geometry' | 'colors'>) {
  const pane = geometry.volume;
  if (!pane) return null;
  const barWidth = Math.max(geometry.slotWidth * 0.7, 1);
  return (
    <g data-pane="volume">
      {pane.bars.map((bar) => (
        <rect
          key={bar.index}
          x={bar.x - barWidth / 2}
          y={bar.y}
          width={barWidth}
          height={bar.height}
          fill={bar.rising ? colors.rising : colors.falling}
          fillOpacity={VOLUME_OPACITY}
        />
      ))}
      <path d={pane.averagePath} fill="none" stroke={colors.volumeAverage} strokeWidth={1.5} />
    </g>
  );
}

export function TradingAwesome({ geometry, colors }: Pick<LayerProps, 'geometry' | 'colors'>) {
  const pane = geometry.awesome;
  if (!pane) return null;
  const barWidth = Math.max(geometry.slotWidth * 0.5, 1);
  return (
    <g data-pane="awesome">
      {pane.bars.map((bar) => (
        <rect
          key={bar.time}
          x={bar.x - barWidth / 2}
          y={bar.y}
          width={barWidth}
          height={bar.height}
          fill={bar.rising ? colors.rising : colors.falling}
        />
      ))}
    </g>
  );
}

export function TradingRsi({ geometry, width, colors }: Omit<LayerProps, 'height'>) {
  const pane = geometry.rsi;
  if (!pane) return null;
  const right = width - margin.right;
  return (
    <g data-pane="rsi">
      <rect
        x={margin.left}
        y={pane.upperY}
        width={right - margin.left}
        height={pane.lowerY - pane.upperY}
        fill={colors.rsi}
        fillOpacity={RSI_BAND_OPACITY}
      />
      {[pane.upperY, pane.lowerY].map((y) => (
        <line
          key={y}
          x1={margin.left}
          x2={right}
          y1={y}
          y2={y}
          stroke={chartColors.crosshair}
          strokeDasharray="4,4"
        />
      ))}
      <path d={pane.path} fill="none" stroke={colors.rsi} strokeWidth={1.5} />
    </g>
  );
}

interface AxisLabel {
  key: string;
  y: number;
  text: string;
}

function rightAxisLabels(geometry: TradingGeometry): AxisLabel[] {
  const labels = geometry.priceTicks.map((tick) => ({
    key: `p-${String(tick.value)}`,
    y: tick.position,
    text: tick.label,
  }));
  if (geometry.awesome) labels.push({ key: 'ao-0', y: geometry.awesome.zeroY, text: '0' });
  if (geometry.rsi) {
    labels.push(
      { key: 'rsi-upper', y: geometry.rsi.upperY, text: String(RSI_UPPER) },
      { key: 'rsi-lower', y: geometry.rsi.lowerY, text: String(RSI_LOWER) }
    );
  }
  return labels;
}

export function TradingAxes({ geometry, width, height }: Omit<LayerProps, 'colors'>) {
  const x = width - margin.right + AXIS_LABEL_INSET;
  return (
    <g data-layer="axes" fill={chartColors.text} {...AXIS_FONT}>
      {rightAxisLabels(geometry).map((label) => (
        <text key={label.key} x={x} y={label.y} dominantBaseline="central">
          {label.text}
        </text>
      ))}
      {geometry.timeTicks.map((tick) => (
        <text
          key={tick.value}
          x={tick.position}
          y={height - margin.bottom + 16}
          textAnchor="middle"
        >
          {tick.label}
        </text>
      ))}
    </g>
  );
}
