import { useEffect, useMemo, useRef, useState } from 'react';

import type { Candle } from '../core/types.js';
import { CandlestickChartView } from './candlestick-chart-view.js';
import { createCandleChartGeometry, getCandleHover } from './candlestick-geometry.js';
import { resolveAppearance, resolveStudies } from './candlestick-options.js';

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

export interface AcceleratorPaneOptions {
  fastPeriod?: number;
  slowPeriod?: number;
  signalPeriod?: number;
  /** Height of the pane in px. */
  height?: number;
}

export interface DmiOptions {
  period?: number;
  /** Height of the pane in px. */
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
  /**
   * `true` for an Accelerator Oscillator pane with 5, 34 and 5 periods.
   * A bar takes `risingColor` when it is at or above the bar before it.
   */
  accelerator?: boolean | AcceleratorPaneOptions;
  /** `true` for a 14-period pane with the +DI, -DI and ADX lines. */
  dmi?: boolean | DmiOptions;
  /** Total height in px, indicator panes included. */
  height?: number;
  risingColor?: string;
  fallingColor?: string;
  bandColor?: string;
  /** Defaults to `risingColor`. */
  plusDiColor?: string;
  /** Defaults to `fallingColor`. */
  minusDiColor?: string;
  adxColor?: string;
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

function useChartGeometry(props: CandlestickChartProps, width: number, height: number) {
  const { data, variant, movingAverages = NO_AVERAGES } = props;
  const studies = resolveStudies(props);
  // `studies` is a new object on every render, so the memo keys on its contents.
  const studiesKey = JSON.stringify(studies);

  return useMemo(
    () => createCandleChartGeometry({ data, variant, movingAverages, ...studies, width, height }),
    [data, variant, movingAverages, studiesKey, width, height]
  );
}

/**
 * An interactive OHLC chart: standard or Heikin Ashi candles, optional
 * Bollinger Bands and moving-average overlays, and optional RSI,
 * Accelerator Oscillator and DMI panes stacked under the price.
 * Width tracks its container. Hover snaps a crosshair to the nearest candle
 * and shows its open, high, low and close, plus each visible indicator.
 */
export function CandlestickChart(props: CandlestickChartProps) {
  const { height = 360, className, ...appearance } = props;
  const { containerRef, width } = useChartWidth();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const geometry = useChartGeometry(props, width, height);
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
