import { chartColors } from '../utils/color.js';
import type {
  AcceleratorPaneOptions,
  BollingerOptions,
  CandlestickChartProps,
  DmiOptions,
  RsiOptions,
} from './candlestick-chart.js';

export const DEFAULT_RSI_HEIGHT = 96;
export const DEFAULT_PANE_HEIGHT = 96;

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

export function resolveAccelerator(option: boolean | AcceleratorPaneOptions | undefined) {
  if (!option) return null;
  const {
    fastPeriod = 5,
    slowPeriod = 34,
    signalPeriod = 5,
    height = DEFAULT_PANE_HEIGHT,
  } = option === true ? {} : option;
  return { fastPeriod, slowPeriod, signalPeriod, height };
}

export function resolveDmi(option: boolean | DmiOptions | undefined) {
  if (!option) return null;
  const { period = 14, height = DEFAULT_PANE_HEIGHT } = option === true ? {} : option;
  return { period, height };
}

export type StudyOptions = Pick<CandlestickChartProps, 'bollinger' | 'rsi' | 'accelerator' | 'dmi'>;

function bollingerFields(option: StudyOptions['bollinger']) {
  const resolved = resolveBollinger(option);
  return { bollingerPeriod: resolved?.period, bollingerMultiplier: resolved?.multiplier };
}

function rsiFields(option: StudyOptions['rsi']) {
  const resolved = resolveRsi(option);
  return { rsiPeriod: resolved?.period, rsiHeight: resolved?.height ?? 0 };
}

function acceleratorFields(option: StudyOptions['accelerator']) {
  const resolved = resolveAccelerator(option);
  if (!resolved) return { acceleratorPeriods: undefined, acceleratorHeight: undefined };
  const { height, ...periods } = resolved;
  return { acceleratorPeriods: periods, acceleratorHeight: height };
}

function dmiFields(option: StudyOptions['dmi']) {
  const resolved = resolveDmi(option);
  return { dmiPeriod: resolved?.period, dmiHeight: resolved?.height };
}

/** Every indicator option with its defaults filled in, as the geometry expects them. */
export function resolveStudies({ bollinger, rsi, accelerator, dmi }: StudyOptions) {
  return {
    ...bollingerFields(bollinger),
    ...rsiFields(rsi),
    ...acceleratorFields(accelerator),
    ...dmiFields(dmi),
  };
}

export type AppearanceOptions = Pick<
  CandlestickChartProps,
  | 'risingColor'
  | 'fallingColor'
  | 'bandColor'
  | 'plusDiColor'
  | 'minusDiColor'
  | 'adxColor'
  | 'formatValue'
  | 'formatTime'
>;

export function resolveAppearance({
  risingColor = chartColors.bid,
  fallingColor = chartColors.ask,
  bandColor = chartColors.band,
  plusDiColor = risingColor,
  minusDiColor = fallingColor,
  adxColor = chartColors.trendStrength,
  formatValue = (value) => value.toLocaleString(),
  formatTime = (value) => new Date(value).toLocaleDateString(),
}: AppearanceOptions) {
  return {
    risingColor,
    fallingColor,
    bandColor,
    plusDiColor,
    minusDiColor,
    adxColor,
    formatValue,
    formatTime,
  };
}

export type Appearance = ReturnType<typeof resolveAppearance>;

export function createViewBox(width: number, height: number): string {
  return `0 0 ${String(width)} ${String(height)}`;
}
