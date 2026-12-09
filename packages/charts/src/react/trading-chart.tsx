import { useMemo, type CSSProperties, type ReactNode } from 'react';

import type { Candle } from '../core/types.js';
import { chartColors } from '../utils/color.js';
import { createTradingGeometry, tradingMargin } from './trading-chart-geometry.js';
import { useTradingInteraction, type TradingInteraction } from './trading-chart-interaction.js';
import {
  resolveTradingColors,
  resolveTradingFormat,
  type TradingColorOptions,
  type TradingFormatOptions,
} from './trading-chart-options.js';
import {
  ALL_TRADING_STUDIES,
  computeTradingStudies,
  type CandleVariant,
  type TradingStudySelection,
} from './trading-chart-studies.js';
import { TradingChartView } from './trading-chart-view.js';
import { useChartView, ZOOM_STEP, type ViewAction } from './use-chart-view.js';
import { useChartWidth } from './use-chart-width.js';

export interface TradingChartProps extends TradingFormatOptions, TradingColorOptions {
  data: Candle[];
  variant?: CandleVariant;
  studies?: Partial<TradingStudySelection>;
  title?: string;
  height?: number;
  paneHeight?: number;
  initialVisibleCount?: number;
  className?: string;
}

const zoomControlsStyle: CSSProperties = {
  position: 'absolute',
  left: `calc(50% - ${String(tradingMargin.right / 2)}px)`,
  transform: 'translateX(-50%)',
  display: 'flex',
  gap: 4,
};

const frameStyle: CSSProperties = { width: '100%', position: 'relative' };

const buttonStyle: CSSProperties = {
  width: 26,
  height: 22,
  border: `1px solid ${chartColors.grid}`,
  borderRadius: 4,
  background: chartColors.tooltipBg,
  color: 'white',
  cursor: 'pointer',
  fontSize: 13,
  lineHeight: '18px',
};

const ZOOM_BUTTONS: { label: string; text: string; action: ViewAction }[] = [
  { label: 'Zoom out', text: '−', action: { kind: 'zoom', factor: ZOOM_STEP } },
  { label: 'Zoom in', text: '+', action: { kind: 'zoom', factor: 1 / ZOOM_STEP } },
  { label: 'Back to latest', text: '⟲', action: { kind: 'reset' } },
];

interface ZoomControlsProps {
  apply: (action: ViewAction) => void;
  top: number;
}

const ZOOM_CONTROLS_HEIGHT = 30;

function ZoomControls({ apply, top }: ZoomControlsProps) {
  return (
    <div role="group" aria-label="Zoom" style={{ ...zoomControlsStyle, top }}>
      {ZOOM_BUTTONS.map(({ label, text, action }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          style={buttonStyle}
          onClick={() => {
            apply(action);
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function useTradingModel(props: TradingChartProps, width: number) {
  const { data, height = 560, initialVisibleCount = 120, variant = 'candles' } = props;
  const chartView = useChartView(data.length, initialVisibleCount);
  const studies = useMemo(
    () =>
      computeTradingStudies(data, {
        variant,
        studies: { ...ALL_TRADING_STUDIES, ...props.studies },
      }),
    [data, variant, props.studies]
  );
  const format = resolveTradingFormat(props);
  const geometry = createTradingGeometry({
    studies,
    window: chartView.window,
    width,
    height,
    formatValue: format.formatValue,
    formatTime: format.formatTime,
    ...(props.paneHeight === undefined ? {} : { paneHeight: props.paneHeight }),
  });
  return { chartView, studies, format, geometry, height };
}

interface TradingChartFrameProps {
  frameRef: (node: HTMLDivElement | null) => void;
  title: string;
  height: number;
  className: string | undefined;
  onKeyDown: TradingInteraction['onKeyDown'];
  children: ReactNode;
}

function TradingChartFrame({
  frameRef,
  title,
  height,
  className,
  onKeyDown,
  children,
}: TradingChartFrameProps) {
  return (
    <div
      ref={frameRef}
      role="group"
      className={className}
      tabIndex={0}
      aria-label={`${title} chart. Plus and minus zoom, arrow keys scroll, Home returns to the latest candle.`}
      onKeyDown={onKeyDown}
      style={{ ...frameStyle, height }}
    >
      {children}
    </div>
  );
}

export function TradingChart(props: TradingChartProps) {
  const { containerRef, width } = useChartWidth();
  const model = useTradingModel(props, width);
  const interaction: TradingInteraction = useTradingInteraction(model);
  const title = props.title ?? 'Price';

  return (
    <TradingChartFrame
      frameRef={(node) => {
        containerRef.current = node;
        interaction.setWheelTarget(node);
      }}
      title={title}
      height={model.height}
      className={props.className}
      onKeyDown={interaction.onKeyDown}
    >
      {model.geometry && (
        <TradingChartView
          {...{ width, title, interaction }}
          geometry={model.geometry}
          studies={model.studies}
          format={model.format}
          colors={resolveTradingColors(props)}
          height={model.height}
        />
      )}
      <ZoomControls
        apply={model.chartView.apply}
        top={(model.geometry?.priceBottom ?? ZOOM_CONTROLS_HEIGHT) - ZOOM_CONTROLS_HEIGHT}
      />
    </TradingChartFrame>
  );
}
