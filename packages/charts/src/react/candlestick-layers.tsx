import type { CSSProperties } from 'react';

import { chartColors } from '../utils/color.js';
import { Axis } from './axis.js';
import {
  createPriceAxes,
  getTooltipPosition,
  margin,
  type CandleChartGeometry,
  type getCandleHover,
} from './candlestick-geometry.js';
import { AcceleratorPane, DmiPane } from './candlestick-pane-layers.js';
import { Crosshair } from './crosshair.js';
import { Grid } from './grid.js';
import { ChartTooltip } from './tooltip.js';

type Formatter = (value: number) => string;
type Hover = NonNullable<ReturnType<typeof getCandleHover>>;

const tooltipBodyStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2 };
const tooltipTimeStyle: CSSProperties = { opacity: 0.6, fontSize: 11 };
const tooltipCloseStyle: CSSProperties = { fontWeight: 600 };

interface BandsProps {
  bands: NonNullable<CandleChartGeometry['bands']>;
  bandColor: string;
}

function Bands({ bands, bandColor }: BandsProps) {
  return (
    <g>
      {bands.fill && <path d={bands.fill} fill={bandColor} fillOpacity={0.08} />}
      <path d={bands.upper} fill="none" stroke={bandColor} strokeWidth={1} />
      <path d={bands.middle} fill="none" stroke={bandColor} strokeWidth={1} strokeDasharray="4,3" />
      <path d={bands.lower} fill="none" stroke={bandColor} strokeWidth={1} />
    </g>
  );
}

interface CandlesProps {
  bodies: CandleChartGeometry['bodies'];
  risingColor: string;
  fallingColor: string;
}

function Candles({ bodies, risingColor, fallingColor }: CandlesProps) {
  return (
    <g>
      {bodies.map((body) => {
        const color = body.rising ? risingColor : fallingColor;
        return (
          <g key={body.candle.time}>
            <line
              x1={body.x}
              x2={body.x}
              y1={body.wickTop}
              y2={body.wickBottom}
              stroke={color}
              strokeWidth={1}
            />
            <rect
              x={body.bodyX}
              y={body.bodyY}
              width={body.bodyWidth}
              height={body.bodyHeight}
              fill={color}
            />
          </g>
        );
      })}
    </g>
  );
}

interface RsiPaneProps {
  pane: NonNullable<CandleChartGeometry['rsi']>;
  width: number;
}

function RsiPane({ pane, width }: RsiPaneProps) {
  return (
    <g data-pane="rsi">
      {[30, 70].map((level) => (
        <line
          key={level}
          x1={margin.left}
          x2={width - margin.right}
          y1={pane.scale(level)}
          y2={pane.scale(level)}
          stroke={chartColors.grid}
          strokeDasharray="4,4"
        />
      ))}
      <path d={pane.path} fill="none" stroke={chartColors.oscillator} strokeWidth={1.5} />
      <Axis
        domain={[0, 100]}
        scale={pane.scale}
        orientation="left"
        position={margin.left}
        length={pane.bottom - pane.top}
        tickCount={3}
      />
    </g>
  );
}

interface HoverLayerProps {
  hover: Hover;
  geometry: CandleChartGeometry;
  width: number;
  height: number;
  formatTime: Formatter;
  formatValue: Formatter;
}

const TOOLTIP_BASE_HEIGHT = 112;
const TOOLTIP_LINE_HEIGHT = 18;

function formatReading(value: number | null, digits: number): string {
  return value === null ? 'n/a' : value.toFixed(digits);
}

/** One tooltip line per visible indicator, in pane order. */
function indicatorLines(hover: Hover): string[] {
  const lines: string[] = [];
  if (hover.rsi !== null) lines.push(`RSI ${hover.rsi.toFixed(1)}`);
  if (hover.accelerator !== null) {
    lines.push(`AC ${Number(hover.accelerator.toPrecision(3)).toString()}`);
  }
  if (hover.dmi) {
    lines.push(
      `+DI ${formatReading(hover.dmi.plusDi, 1)}  -DI ${formatReading(hover.dmi.minusDi, 1)}`,
      `ADX ${formatReading(hover.dmi.adx, 1)}`
    );
  }
  return lines;
}

function HoverLayer({ hover, geometry, width, height, formatTime, formatValue }: HoverLayerProps) {
  const tooltip = getTooltipPosition(hover.body.x, width);
  const lines = indicatorLines(hover);
  return (
    <>
      <Crosshair
        x={hover.body.x}
        y={geometry.scaleY(hover.body.candle.close)}
        visible
        width={width}
        height={height}
        margin={margin}
      />
      <ChartTooltip
        x={tooltip.x}
        y={tooltip.y}
        visible
        width={140}
        height={TOOLTIP_BASE_HEIGHT + TOOLTIP_LINE_HEIGHT * lines.length}
      >
        <div style={tooltipBodyStyle}>
          <span style={tooltipTimeStyle}>{formatTime(hover.body.candle.time)}</span>
          <span>O {formatValue(hover.body.candle.open)}</span>
          <span>H {formatValue(hover.body.candle.high)}</span>
          <span>L {formatValue(hover.body.candle.low)}</span>
          <span style={tooltipCloseStyle}>C {formatValue(hover.body.candle.close)}</span>
          {lines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      </ChartTooltip>
    </>
  );
}

interface MovingAverageLayersProps {
  overlays: CandleChartGeometry['overlays'];
}

function MovingAverageLayers({ overlays }: MovingAverageLayersProps) {
  return overlays.map((overlay) => (
    <path key={overlay.key} d={overlay.path} fill="none" stroke={overlay.color} strokeWidth={1.5} />
  ));
}

interface CandleLayersProps extends Omit<HoverLayerProps, 'hover'> {
  hover: Hover | null;
  bandColor: string;
  risingColor: string;
  fallingColor: string;
  plusDiColor: string;
  minusDiColor: string;
  adxColor: string;
}

type IndicatorPanesProps = Pick<
  CandleLayersProps,
  | 'geometry'
  | 'width'
  | 'risingColor'
  | 'fallingColor'
  | 'plusDiColor'
  | 'minusDiColor'
  | 'adxColor'
>;

function IndicatorPanes({ geometry, width, ...colors }: IndicatorPanesProps) {
  return (
    <>
      {geometry.rsi && <RsiPane pane={geometry.rsi} width={width} />}
      {geometry.accelerator && (
        <AcceleratorPane
          pane={geometry.accelerator}
          width={width}
          barWidth={geometry.bodyWidth}
          risingColor={colors.risingColor}
          fallingColor={colors.fallingColor}
        />
      )}
      {geometry.dmi && (
        <DmiPane
          pane={geometry.dmi}
          width={width}
          plusDiColor={colors.plusDiColor}
          minusDiColor={colors.minusDiColor}
          adxColor={colors.adxColor}
        />
      )}
    </>
  );
}

export function CandleLayers({
  geometry,
  hover,
  width,
  height,
  formatTime,
  formatValue,
  bandColor,
  ...colors
}: CandleLayersProps) {
  const priceAxes = createPriceAxes(geometry, height, { formatTime, formatValue });
  return (
    <>
      <Grid
        xTicks={priceAxes.xTicks}
        yTicks={priceAxes.yTicks}
        width={width}
        height={height}
        margin={priceAxes.margin}
      />
      {geometry.bands && <Bands bands={geometry.bands} bandColor={bandColor} />}
      <Candles
        bodies={geometry.bodies}
        risingColor={colors.risingColor}
        fallingColor={colors.fallingColor}
      />
      <MovingAverageLayers overlays={geometry.overlays} />
      <Axis
        domain={geometry.yDomain}
        scale={geometry.scaleY}
        orientation="left"
        position={margin.left}
        length={geometry.priceBottom - margin.top}
        tickCount={5}
        formatTick={formatValue}
      />

      <IndicatorPanes geometry={geometry} width={width} {...colors} />
      <Axis
        domain={geometry.xDomain}
        scale={geometry.scaleX}
        orientation="bottom"
        position={height - margin.bottom}
        length={width - margin.left - margin.right}
        tickCount={6}
        formatTick={formatTime}
      />

      {hover && <HoverLayer {...{ hover, geometry, width, height, formatTime, formatValue }} />}
    </>
  );
}
