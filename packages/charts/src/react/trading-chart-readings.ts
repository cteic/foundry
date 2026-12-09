import type { IndicatorSeries } from '../core/types.js';
import { at } from '../utils/at.js';
import { clamp } from '../utils/clamp.js';
import { tradingMargin, type TradingGeometry } from './trading-chart-geometry.js';
import type { TradingStudies } from './trading-chart-studies.js';

type Formatter = (value: number) => string;

export interface Pointer {
  x: number;
  y: number;
}

function priceAt(geometry: TradingGeometry, y: number): number {
  const [low, high] = geometry.priceDomain;
  const span = geometry.priceBottom - tradingMargin.top;
  return low + ((geometry.priceBottom - y) / span) * (high - low);
}

function hasPriceAt(geometry: TradingGeometry, y: number): boolean {
  return geometry.priceBottom > tradingMargin.top && y <= geometry.priceBottom;
}

export function tradingHover(geometry: TradingGeometry, pointer: Pointer | null, height: number) {
  if (!pointer || geometry.slotWidth <= 0) return null;
  const { window, slotWidth } = geometry;
  const offset = Math.floor((pointer.x - tradingMargin.left) / slotWidth);
  const index = clamp(window.start + offset, window.start, window.end - 1);
  const y = clamp(pointer.y, tradingMargin.top, height - tradingMargin.bottom);
  return {
    index,
    x: geometry.scaleX(index),
    y,
    price: hasPriceAt(geometry, y) ? priceAt(geometry, y) : null,
  };
}

export type TradingHover = NonNullable<ReturnType<typeof tradingHover>>;

const MISSING = 'n/a';

function reading(
  series: IndicatorSeries | readonly number[] | null,
  index: number,
  format: Formatter
) {
  if (!series) return null;
  const value = series[index] ?? null;
  return value === null ? MISSING : format(value);
}

export function formatOscillator(value: number): string {
  return Number(value.toPrecision(4)).toString();
}

export function formatChange(change: number, base: number, formatValue: Formatter): string {
  const sign = change < 0 ? '-' : '+';
  const percent = base === 0 ? 0 : (Math.abs(change) / Math.abs(base)) * 100;
  return `${sign}${formatValue(Math.abs(change))} (${sign}${percent.toFixed(2)}%)`;
}

export interface LegendFormat {
  formatValue: Formatter;
  formatVolume: Formatter;
}

export function tradingLegend(studies: TradingStudies, index: number, format: LegendFormat) {
  const candle = at(studies.candles, index);
  const { formatValue, formatVolume } = format;
  const bands = studies.bands;
  return {
    ohlc: [
      { label: 'O', value: formatValue(candle.open) },
      { label: 'H', value: formatValue(candle.high) },
      { label: 'L', value: formatValue(candle.low) },
      { label: 'C', value: formatValue(candle.close) },
    ],
    rising: candle.close >= candle.open,
    change: formatChange(candle.close - candle.open, candle.open, formatValue),
    bands:
      bands &&
      [bands.middle, bands.upper, bands.lower].map(
        (series) => reading(series, index, formatValue) ?? MISSING
      ),
    volume: reading(studies.volume, index, formatVolume),
    volumeAverage: reading(studies.volumeAverage, index, formatVolume),
    awesome: reading(studies.awesome, index, formatOscillator),
    rsi: reading(studies.rsi, index, (value) => value.toFixed(2)),
  };
}

export type TradingLegend = ReturnType<typeof tradingLegend>;
