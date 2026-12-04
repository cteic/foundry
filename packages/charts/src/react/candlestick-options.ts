import { chartColors } from '../utils/color.js';
import type { BollingerOptions, CandlestickChartProps, RsiOptions } from './candlestick-chart.js';

export const DEFAULT_RSI_HEIGHT = 96;

export function resolveBollinger(option: boolean | BollingerOptions | undefined) {
  if (!option) return null;
  const { period = 20, multiplier = 2 } = option === true ? {} : option;
  return { period, multiplier };
}

export function resolveRsi(option: boolean | RsiOptions | undefined) {
  if (!option) return null;
  const { period = 14, height = DEFAULT_RSI_HEIGHT } = option === true ? {} : option;
  return { period, height };
}

export type AppearanceOptions = Pick<
  CandlestickChartProps,
  'risingColor' | 'fallingColor' | 'bandColor' | 'formatValue' | 'formatTime'
>;

export function resolveAppearance({
  risingColor = chartColors.bid,
  fallingColor = chartColors.ask,
  bandColor = chartColors.band,
  formatValue = (value) => value.toLocaleString(),
  formatTime = (value) => new Date(value).toLocaleDateString(),
}: AppearanceOptions) {
  return { risingColor, fallingColor, bandColor, formatValue, formatTime };
}

export type Appearance = ReturnType<typeof resolveAppearance>;

export function createViewBox(width: number, height: number): string {
  return `0 0 ${String(width)} ${String(height)}`;
}
