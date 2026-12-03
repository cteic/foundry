import { computeAxisTicks } from '../core/axis.js';
import { chartColors } from '../utils/color.js';
import { Axis } from './axis.js';
import { margin, type CandleChartGeometry, type getCandleHover } from './candlestick-geometry.js';
import { Crosshair } from './crosshair.js';
import { Grid } from './grid.js';
import { ChartTooltip } from './tooltip.js';

type Formatter = (value: number) => string;
type Hover = NonNullable<ReturnType<typeof getCandleHover>>;

function Bands({
  bands,
  bandColor,
}: {
  bands: NonNullable<CandleChartGeometry['bands']>;
  bandColor: string;
}) {
  return (
    <g>
      {bands.fill && <path d={bands.fill} fill={bandColor} fillOpacity={0.08} />}
      <path d={bands.upper} fill="none" stroke={bandColor} strokeWidth={1} />
      <path d={bands.middle} fill="none" stroke={bandColor} strokeWidth={1} strokeDasharray="4,3" />
      <path d={bands.lower} fill="none" stroke={bandColor} strokeWidth={1} />
    </g>
  );
}

function Candles({
  bodies,
  risingColor,
  fallingColor,
}: Pick<CandleChartGeometry, 'bodies'> & { risingColor: string; fallingColor: string }) {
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

function RsiPane({
  pane,
  width,
}: {
  pane: NonNullable<CandleChartGeometry['rsi']>;
  width: number;
}) {
  return (
    <g>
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

function HoverLayer({ hover, geometry, width, height, formatTime, formatValue }: HoverLayerProps) {
  const tooltipX = Math.min(hover.body.x + 8, width - margin.right - 148);
  const tooltipY = margin.top + 20;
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
        x={tooltipX}
        y={tooltipY}
        visible
        width={140}
        height={hover.rsi === null ? 112 : 130}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ opacity: 0.6, fontSize: 11 }}>{formatTime(hover.body.candle.time)}</span>
          <span>O {formatValue(hover.body.candle.open)}</span>
          <span>H {formatValue(hover.body.candle.high)}</span>
          <span>L {formatValue(hover.body.candle.low)}</span>
          <span style={{ fontWeight: 600 }}>C {formatValue(hover.body.candle.close)}</span>
          {hover.rsi !== null && <span>RSI {hover.rsi.toFixed(1)}</span>}
        </div>
      </ChartTooltip>
    </>
  );
}

function MovingAverageLayers({ overlays }: Pick<CandleChartGeometry, 'overlays'>) {
  return overlays.map((overlay) => (
    <path key={overlay.key} d={overlay.path} fill="none" stroke={overlay.color} strokeWidth={1.5} />
  ));
}

interface CandleLayersProps extends Omit<HoverLayerProps, 'hover'> {
  hover: Hover | null;
  bandColor: string;
  risingColor: string;
  fallingColor: string;
}

export function CandleLayers(props: CandleLayersProps) {
  const {
    geometry,
    hover,
    width,
    height,
    formatTime,
    formatValue,
    bandColor,
    risingColor,
    fallingColor,
  } = props;
  const priceMargin = { ...margin, bottom: height - geometry.priceBottom };
  const xTicks = computeAxisTicks(geometry.xDomain, geometry.scaleX, 6, formatTime);
  const yTicks = computeAxisTicks(geometry.yDomain, geometry.scaleY, 5, formatValue);
  return (
    <>
      <Grid xTicks={xTicks} yTicks={yTicks} width={width} height={height} margin={priceMargin} />
      {geometry.bands && <Bands bands={geometry.bands} bandColor={bandColor} />}
      <Candles bodies={geometry.bodies} risingColor={risingColor} fallingColor={fallingColor} />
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

      {geometry.rsi && <RsiPane pane={geometry.rsi} width={width} />}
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
