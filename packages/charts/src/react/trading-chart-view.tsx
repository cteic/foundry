import { useId } from 'react';

import type { TradingGeometry } from './trading-chart-geometry.js';
import type { TradingInteraction } from './trading-chart-interaction.js';
import {
  TradingAwesome,
  TradingAxes,
  TradingBands,
  TradingCandles,
  TradingGrid,
  TradingRsi,
  TradingVolume,
  type TradingColors,
} from './trading-chart-layers.js';
import {
  LastPriceLine,
  legendClipLayout,
  PaneLegends,
  PriceLegend,
  TradingCrosshair,
} from './trading-chart-overlays.js';
import { tradingLegend, type TradingHover } from './trading-chart-readings.js';
import type { TradingStudies } from './trading-chart-studies.js';

type Formatter = (value: number) => string;

export interface TradingChartViewProps {
  geometry: TradingGeometry;
  studies: TradingStudies;
  interaction: Pick<TradingInteraction, 'hover' | 'dragging'> & {
    svgHandlers: Partial<TradingInteraction['svgHandlers']>;
  };
  format: { formatValue: Formatter; formatCrosshairTime: Formatter; formatVolume: Formatter };
  colors: TradingColors;
  title: string;
  width: number;
  height: number;
}

export function crosshairLabels(
  hover: TradingHover,
  { studies, format }: Pick<TradingChartViewProps, 'studies' | 'format'>
) {
  return {
    price: hover.price === null ? null : format.formatValue(hover.price),
    time: format.formatCrosshairTime(studies.times[hover.index] ?? 0),
  };
}

export function TradingChartView(props: TradingChartViewProps) {
  const { geometry, studies, interaction, format, colors, title, width, height } = props;
  const { hover } = interaction;
  const legend = tradingLegend(studies, hover?.index ?? studies.times.length - 1, format);
  const legendClipId = useId();
  const legendClip = legendClipLayout(width, height);

  return (
    <svg
      role="img"
      aria-label={`${title} candles with indicators`}
      width={width}
      height={height}
      style={{
        display: 'block',
        touchAction: 'none',
        userSelect: 'none',
        cursor: interaction.dragging ? 'grabbing' : 'crosshair',
      }}
      {...interaction.svgHandlers}
    >
      <defs>
        <clipPath id={legendClipId}>
          <rect
            x={legendClip.x}
            y={legendClip.y}
            width={legendClip.width}
            height={legendClip.height}
          />
        </clipPath>
      </defs>
      <TradingGrid {...{ geometry, width, height }} />
      <TradingBands {...{ geometry, colors }} />
      <TradingCandles {...{ geometry, colors }} />
      <TradingVolume {...{ geometry, colors }} />
      <TradingAwesome {...{ geometry, colors }} />
      <TradingRsi {...{ geometry, width, colors }} />
      <TradingAxes {...{ geometry, width, height }} />
      <LastPriceLine {...{ geometry, width, colors }} />
      <PriceLegend {...{ legend, title, colors, width }} clipPathId={legendClipId} />
      <PaneLegends {...{ geometry, legend, colors }} clipPathId={legendClipId} />
      {hover && (
        <TradingCrosshair
          {...{ hover, width, height }}
          labels={crosshairLabels(hover, { studies, format })}
        />
      )}
    </svg>
  );
}
