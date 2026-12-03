import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';

import type { Candle } from '../core/types.js';
import { chartColors } from '../utils/color.js';
import { createCandleChartGeometry, getCandleHover } from './candlestick-geometry.js';
import { CandleLayers } from './candlestick-layers.js';

export interface BollingerOptions {
  period?: number;
  multiplier?: number;
}

export interface MovingAverageOptions {
  kind: 'sma' | 'ema';
  period: number;
  color?: string;
}

export interface RsiOptions {
  period?: number;
  /** Height of the RSI pane in px. */
  height?: number;
}

export interface CandlestickChartProps {
  /** OHLC candles in time order. */
  data: Candle[];
  /**
   * `candles` draws the data as given. `heikin-ashi` draws smoothed
   * Heikin Ashi candles. Indicators always use the real closes.
   */
  variant?: 'candles' | 'heikin-ashi';
  /** `true` for 20 periods and 2 standard deviations. */
  bollinger?: boolean | BollingerOptions;
  movingAverages?: MovingAverageOptions[];
  /** `true` for a 14-period RSI pane under the price pane. */
  rsi?: boolean | RsiOptions;
  height?: number;
  risingColor?: string;
  fallingColor?: string;
  bandColor?: string;
  formatValue?: (value: number) => string;
  formatTime?: (value: number) => string;
  className?: string;
}

const DEFAULT_WIDTH = 640;
const DEFAULT_RSI_HEIGHT = 96;
const NO_AVERAGES: MovingAverageOptions[] = [];

function resolveBollinger(option: boolean | BollingerOptions | undefined) {
  if (!option) return null;
  const { period = 20, multiplier = 2 } = option === true ? {} : option;
  return { period, multiplier };
}

function resolveRsi(option: boolean | RsiOptions | undefined) {
  if (!option) return null;
  const { period = 14, height = DEFAULT_RSI_HEIGHT } = option === true ? {} : option;
  return { period, height };
}

function useChartWidth() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  return { containerRef, width };
}

function useChartGeometry({
  data,
  width,
  height,
  variant,
  bollinger,
  rsi: rsiOption,
  movingAverages = NO_AVERAGES,
}: Pick<CandlestickChartProps, 'data' | 'variant' | 'movingAverages'> & {
  width: number;
  height: number;
  bollinger: CandlestickChartProps['bollinger'];
  rsi: CandlestickChartProps['rsi'];
}) {
  const bollingerConfig = resolveBollinger(bollinger);
  const rsiConfig = resolveRsi(rsiOption);
  const bollingerPeriod = bollingerConfig?.period;
  const bollingerMultiplier = bollingerConfig?.multiplier;
  const rsiPeriod = rsiConfig?.period;
  const rsiHeight = rsiConfig?.height ?? 0;

  return useMemo(
    () =>
      createCandleChartGeometry({
        data,
        variant,
        bollingerPeriod,
        bollingerMultiplier,
        movingAverages,
        rsiPeriod,
        rsiHeight,
        width,
        height,
      }),
    [
      data,
      variant,
      bollingerPeriod,
      bollingerMultiplier,
      movingAverages,
      rsiPeriod,
      rsiHeight,
      width,
      height,
    ]
  );
}

function resolveAppearance({
  risingColor = chartColors.bid,
  fallingColor = chartColors.ask,
  bandColor = chartColors.band,
  formatValue = (value) => value.toLocaleString(),
  formatTime = (value) => new Date(value).toLocaleDateString(),
}: Pick<
  CandlestickChartProps,
  'risingColor' | 'fallingColor' | 'bandColor' | 'formatValue' | 'formatTime'
>) {
  return { risingColor, fallingColor, bandColor, formatValue, formatTime };
}

/**
 * An interactive OHLC chart: standard or Heikin Ashi candles, optional
 * Bollinger Bands and moving-average overlays, and an optional RSI pane.
 * Width tracks its container. Hover snaps a crosshair to the nearest candle
 * and shows its open, high, low and close.
 */
export function CandlestickChart({
  data,
  variant = 'candles',
  bollinger,
  movingAverages = NO_AVERAGES,
  rsi: rsiOption,
  height = 360,
  className,
  ...appearance
}: CandlestickChartProps) {
  const { containerRef, width } = useChartWidth();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const geometry = useChartGeometry({
    data,
    width,
    height,
    variant,
    bollinger,
    rsi: rsiOption,
    movingAverages,
  });
  const hover = useMemo(() => getCandleHover(geometry, hoverX), [geometry, hoverX]);

  function handleMove(event: MouseEvent<SVGSVGElement>) {
    setHoverX(event.clientX - event.currentTarget.getBoundingClientRect().left);
  }

  if (!geometry)
    return <div ref={containerRef} className={className} style={{ width: '100%', height }} />;

  return (
    <div ref={containerRef} className={className} style={{ width: '100%' }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        onMouseMove={handleMove}
        onMouseLeave={() => {
          setHoverX(null);
        }}
        style={{ display: 'block' }}
      >
        <CandleLayers {...{ geometry, hover, width, height }} {...resolveAppearance(appearance)} />
      </svg>
    </div>
  );
}
