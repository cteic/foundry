import { useEffect, useMemo, useRef, useState } from 'react';

import type { Candle } from '../core/types.js';
import { CandlestickChartView } from './candlestick-chart-view.js';
import { createCandleChartGeometry, getCandleHover } from './candlestick-geometry.js';
import { resolveAppearance, resolveBollinger, resolveRsi } from './candlestick-options.js';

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
const NO_AVERAGES: MovingAverageOptions[] = [];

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

  return (
    <div ref={containerRef} className={className} style={{ width: '100%', height }}>
      <CandlestickChartView
        geometry={geometry}
        hover={hover}
        width={width}
        height={height}
        appearance={resolveAppearance(appearance)}
        onHoverXChange={setHoverX}
      />
    </div>
  );
}
