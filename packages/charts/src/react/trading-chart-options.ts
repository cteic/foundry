import { chartColors } from '../utils/color.js';
import type { TradingColors } from './trading-chart-layers.js';

type Formatter = (value: number) => string;

export interface TradingFormatOptions {
  formatValue?: Formatter;
  formatTime?: Formatter;
  formatCrosshairTime?: Formatter;
  formatVolume?: Formatter;
}

export interface TradingColorOptions {
  risingColor?: string;
  fallingColor?: string;
}

const compactNumber = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2,
});

function defaultFormatValue(value: number): string {
  return value.toLocaleString(undefined, { maximumSignificantDigits: 6 });
}

function defaultFormatTime(value: number): string {
  return new Date(value).toLocaleDateString();
}

function defaultFormatVolume(value: number): string {
  return compactNumber.format(value);
}

export function resolveTradingFormat(options: TradingFormatOptions) {
  const formatTime = options.formatTime ?? defaultFormatTime;
  return {
    formatValue: options.formatValue ?? defaultFormatValue,
    formatTime,
    formatCrosshairTime: options.formatCrosshairTime ?? formatTime,
    formatVolume: options.formatVolume ?? defaultFormatVolume,
  };
}

export function resolveTradingColors(options: TradingColorOptions): TradingColors {
  return {
    rising: options.risingColor ?? chartColors.bid,
    falling: options.fallingColor ?? chartColors.ask,
    bandEdge: chartColors.line,
    bandMiddle: chartColors.band,
    volumeAverage: chartColors.trendStrength,
    rsi: chartColors.oscillator,
  };
}
