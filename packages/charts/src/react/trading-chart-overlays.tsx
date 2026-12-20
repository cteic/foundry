import { chartColors } from '../utils/color.js';
import { tradingMargin as margin, type TradingGeometry } from './trading-chart-geometry.js';
import type { TradingColors } from './trading-chart-layers.js';
import type { TradingHover, TradingLegend } from './trading-chart-readings.js';
import { BOLLINGER_PERIOD, BOLLINGER_WIDTH, RSI_PERIOD } from './trading-chart-studies.js';

const FONT = { fontFamily: 'system-ui, sans-serif' } as const;
const LEGEND_SIZE = 11;
const LEGEND_TOP_INSET = 2;
const LEGEND_LINE = 18;
const LEGEND_DESCENT = 3;
const LEGEND_GAP = 8;
const COMPACT_LEGEND_WIDTH = 460;
const TAG_HEIGHT = 18;
const TAG_TEXT_INSET = 6;
const TIME_TAG_WIDTH = 112;

interface TagProps {
  name: string;
  x: number;
  y: number;
  width: number;
  text: string;
  fill: string;
}

function Tag({ name, x, y, width, text, fill }: TagProps) {
  return (
    <g data-tag={name}>
      <rect x={x} y={y - TAG_HEIGHT / 2} width={width} height={TAG_HEIGHT} rx={2} fill={fill} />
      <text
        x={x + TAG_TEXT_INSET}
        y={y}
        dominantBaseline="central"
        fill="white"
        fontSize={10}
        {...FONT}
      >
        {text}
      </text>
    </g>
  );
}

interface LastPriceProps {
  geometry: TradingGeometry;
  width: number;
  colors: TradingColors;
}

export function LastPriceLine({ geometry, width, colors }: LastPriceProps) {
  const last = geometry.lastPrice;
  if (!last) return null;
  const color = last.rising ? colors.rising : colors.falling;
  return (
    <g data-layer="last-price">
      <line
        x1={margin.left}
        x2={width - margin.right}
        y1={last.y}
        y2={last.y}
        stroke={color}
        strokeDasharray="2,3"
      />
      <Tag
        name="last-price"
        x={width - margin.right}
        y={last.y}
        width={margin.right}
        text={last.label}
        fill={color}
      />
    </g>
  );
}

export function timeTagLayout(centreX: number, width: number) {
  const tagWidth = Math.min(TIME_TAG_WIDTH, Math.max(width - margin.left - margin.right, 0));
  const right = Math.max(width - margin.right - tagWidth, margin.left);
  return { x: Math.min(Math.max(centreX - tagWidth / 2, margin.left), right), width: tagWidth };
}

export interface CrosshairLabels {
  price: string | null;
  time: string;
}

interface TradingCrosshairProps {
  hover: TradingHover;
  labels: CrosshairLabels;
  width: number;
  height: number;
}

export function TradingCrosshair({ hover, labels, width, height }: TradingCrosshairProps) {
  const bottom = height - margin.bottom;
  const timeTag = timeTagLayout(hover.x, width);
  return (
    <g data-layer="crosshair" pointerEvents="none">
      <line
        x1={hover.x}
        x2={hover.x}
        y1={margin.top}
        y2={bottom}
        stroke={chartColors.crosshair}
        strokeDasharray="4,4"
      />
      <line
        x1={margin.left}
        x2={width - margin.right}
        y1={hover.y}
        y2={hover.y}
        stroke={chartColors.crosshair}
        strokeDasharray="4,4"
      />
      {labels.price !== null && (
        <Tag
          name="price"
          x={width - margin.right}
          y={hover.y}
          width={margin.right}
          text={labels.price}
          fill="#3a3d45"
        />
      )}
      <Tag
        name="time"
        x={timeTag.x}
        y={bottom + TAG_HEIGHT / 2 + 2}
        width={timeTag.width}
        text={labels.time}
        fill="#3a3d45"
      />
    </g>
  );
}

export function legendClipLayout(width: number, height: number) {
  return {
    x: margin.left,
    y: margin.top,
    width: Math.max(width - margin.left - margin.right, 0),
    height: Math.max(height - margin.top - margin.bottom, 0),
  };
}

interface OhlcSpansProps {
  ohlc: TradingLegend['ohlc'];
  changeColor: string;
  leadingGap: boolean;
}

function OhlcSpans({ ohlc, changeColor, leadingGap }: OhlcSpansProps) {
  return (
    <>
      {ohlc.map((item, index) => (
        <tspan key={item.label} {...(leadingGap || index > 0 ? { dx: LEGEND_GAP } : {})}>
          {item.label} <tspan fill={changeColor}>{item.value}</tspan>
        </tspan>
      ))}
    </>
  );
}

interface PriceLegendProps {
  legend: TradingLegend;
  title: string;
  colors: TradingColors;
  width: number;
  clipPathId: string;
}

export function PriceLegend({ legend, title, colors, width, clipPathId }: PriceLegendProps) {
  const changeColor = legend.rising ? colors.rising : colors.falling;
  const x = margin.left + 4;
  const top = margin.top + LEGEND_SIZE + LEGEND_TOP_INSET;
  const isCompact = Math.max(width - margin.left - margin.right, 0) < COMPACT_LEGEND_WIDTH;
  const bandsY = top + LEGEND_LINE * (isCompact ? 2 : 1);
  return (
    <g data-layer="legend" clipPath={`url(#${clipPathId})`} fontSize={LEGEND_SIZE} {...FONT}>
      <text x={x} y={top} fill={chartColors.text}>
        <tspan fill="white">{title}</tspan>
        {!isCompact && <OhlcSpans ohlc={legend.ohlc} changeColor={changeColor} leadingGap />}
        <tspan dx={LEGEND_GAP} fill={changeColor}>
          {legend.change}
        </tspan>
      </text>
      {isCompact && (
        <text x={x} y={top + LEGEND_LINE} fill={chartColors.text}>
          <OhlcSpans ohlc={legend.ohlc} changeColor={changeColor} leadingGap={false} />
        </text>
      )}
      {legend.bands && (
        <text x={x} y={bandsY} fill={chartColors.text}>
          {`BB ${String(BOLLINGER_PERIOD)} ${String(BOLLINGER_WIDTH)}`}
          <tspan dx={LEGEND_GAP} fill={colors.bandMiddle}>
            {legend.bands[0]}
          </tspan>
          <tspan dx={LEGEND_GAP} fill={colors.bandEdge}>
            {`${legend.bands[1] ?? ''}  ${legend.bands[2] ?? ''}`}
          </tspan>
        </text>
      )}
    </g>
  );
}

interface PaneLegendsProps {
  geometry: TradingGeometry;
  legend: TradingLegend;
  colors: TradingColors;
  clipPathId: string;
}

export function PaneLegends({ geometry, legend, colors, clipPathId }: PaneLegendsProps) {
  const x = margin.left + 4;
  const at = (top: number) => top + LEGEND_SIZE + LEGEND_TOP_INSET;
  const fits = (frame: { top: number; bottom: number }) =>
    at(frame.top) + LEGEND_DESCENT <= frame.bottom;
  return (
    <g
      data-layer="pane-legends"
      clipPath={`url(#${clipPathId})`}
      fontSize={LEGEND_SIZE}
      fill={chartColors.text}
      {...FONT}
    >
      {geometry.volume && fits(geometry.volume) && (
        <text x={x} y={at(geometry.volume.top)}>
          Volume <tspan fill="white">{legend.volume}</tspan>
          <tspan
            dx={LEGEND_GAP}
            fill={colors.volumeAverage}
          >{`MA ${legend.volumeAverage ?? ''}`}</tspan>
        </text>
      )}
      {geometry.awesome && fits(geometry.awesome) && (
        <text x={x} y={at(geometry.awesome.top)}>
          AO <tspan fill="white">{legend.awesome}</tspan>
        </text>
      )}
      {geometry.rsi && fits(geometry.rsi) && (
        <text x={x} y={at(geometry.rsi.top)}>
          {`RSI ${String(RSI_PERIOD)} `}
          <tspan fill={colors.rsi}>{legend.rsi}</tspan>
        </text>
      )}
    </g>
  );
}
