import { useMemo } from 'react';

import {
  BITCOIN_ERA_STARTS,
  PLANB_2019_MODEL,
  stockToFlowModelSeries,
  type StockToFlowModel,
} from '../core/stock-to-flow.js';
import type { DataPoint } from '../core/types.js';
import { chartColors } from '../utils/color.js';
import { SeriesChart, type ChartMarker, type ChartSeries } from './series-chart.js';

export interface StockToFlowSeriesOptions {
  model: StockToFlowModel;
  priceColor: string;
  modelColor: string;
}

/**
 * The two lines the chart draws: the price as given, and the model price at
 * each of the same timestamps, dashed.
 */
export function stockToFlowSeries(
  prices: DataPoint[],
  { model, priceColor, modelColor }: StockToFlowSeriesOptions
): ChartSeries[] {
  return [
    { key: 'price', label: 'Price', data: prices, color: priceColor },
    {
      key: 'model',
      label: 'Stock-to-flow model',
      data: stockToFlowModelSeries(
        prices.map((point) => point.x),
        model
      ),
      color: modelColor,
      dashed: true,
    },
  ];
}

export interface StockToFlowChartProps {
  /** BTC price in USD over time. `x` is a timestamp in ms. */
  prices: DataPoint[];
  /** The power-law fit to draw. Defaults to the 2019 fit. */
  model?: StockToFlowModel;
  priceColor?: string;
  modelColor?: string;
  /** Mark each halving with a vertical line. On by default. */
  showHalvings?: boolean;
  height?: number;
  formatValue?: (value: number) => string;
  formatTime?: (value: number) => string;
  className?: string;
}

// Index 0 is the genesis block, which is not a halving.
const HALVINGS: ChartMarker[] = BITCOIN_ERA_STARTS.slice(1).map((x) => ({ x, label: 'Halving' }));
const NO_MARKERS: ChartMarker[] = [];

/**
 * Bitcoin's price against the stock-to-flow model, on a log axis. The model
 * line is a historical curve fit drawn from the issuance schedule. It is not
 * a forecast.
 */
export function StockToFlowChart({
  prices,
  model = PLANB_2019_MODEL,
  priceColor = chartColors.line,
  modelColor = chartColors.band,
  showHalvings = true,
  ...rest
}: StockToFlowChartProps) {
  const series = useMemo(
    () => stockToFlowSeries(prices, { model, priceColor, modelColor }),
    [prices, model, priceColor, modelColor]
  );

  return (
    <SeriesChart
      series={series}
      scale="log"
      markers={showHalvings ? HALVINGS : NO_MARKERS}
      ariaLabel="Bitcoin price against the stock-to-flow model"
      {...rest}
    />
  );
}
