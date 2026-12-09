import { toHeikinAshi } from '../core/candles.js';
import { bollingerBands, rsi, sma } from '../core/indicators.js';
import { awesomeOscillator } from '../core/trend-indicators.js';
import type { BollingerBands, Candle, IndicatorSeries } from '../core/types.js';

export interface TradingStudySelection {
  bollinger: boolean;
  volume: boolean;
  awesome: boolean;
  rsi: boolean;
}

export const ALL_TRADING_STUDIES: Readonly<TradingStudySelection> = Object.freeze({
  bollinger: true,
  volume: true,
  awesome: true,
  rsi: true,
});

export const BOLLINGER_PERIOD = 20;
export const BOLLINGER_WIDTH = 2;
export const VOLUME_AVERAGE_PERIOD = 20;
export const RSI_PERIOD = 14;

export type CandleVariant = 'candles' | 'heikin-ashi';

export interface TradingStudies {
  candles: Candle[];
  closes: number[];
  times: number[];
  bands: BollingerBands | null;
  volume: number[] | null;
  volumeAverage: IndicatorSeries | null;
  awesome: IndicatorSeries | null;
  rsi: IndicatorSeries | null;
}

function volumesOf(data: readonly Candle[]): number[] | null {
  if (!data.some((candle) => candle.volume !== undefined)) return null;
  return data.map((candle) => candle.volume ?? 0);
}

export function computeTradingStudies(
  data: readonly Candle[],
  { variant, studies }: { variant: CandleVariant; studies: TradingStudySelection }
): TradingStudies {
  const closes = data.map((candle) => candle.close);
  const volume = studies.volume ? volumesOf(data) : null;
  return {
    candles: variant === 'heikin-ashi' ? toHeikinAshi(data) : [...data],
    closes,
    times: data.map((candle) => candle.time),
    bands: studies.bollinger ? bollingerBands(closes, BOLLINGER_PERIOD, BOLLINGER_WIDTH) : null,
    volume,
    volumeAverage: volume && sma(volume, VOLUME_AVERAGE_PERIOD),
    awesome: studies.awesome ? awesomeOscillator(data) : null,
    rsi: studies.rsi ? rsi(closes, RSI_PERIOD) : null,
  };
}
