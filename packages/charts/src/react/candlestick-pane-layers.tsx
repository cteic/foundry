import { chartColors } from '../utils/color.js';
import {
  ADX_TREND_LEVEL,
  margin,
  type DmiPaneGeometry,
  type OscillatorPaneGeometry,
} from './candlestick-panes.js';

const LEGEND_FONT_SIZE = 10;
const LEGEND_INSET = 6;

interface PaneLevelsProps {
  levels: readonly number[];
  scale: (value: number) => number;
}

/**
 * Left-axis labels at chosen levels. Panes sit 12px apart, so labels at the
 * top and bottom of a pane would collide with the pane next to it.
 */
function PaneLevels({ levels, scale }: PaneLevelsProps) {
  return levels.map((level) => (
    <g key={level} transform={`translate(${String(margin.left)}, ${String(scale(level))})`}>
      <line x2={-6} stroke={chartColors.text} strokeWidth={1} />
      <text
        x={-10}
        textAnchor="end"
        dominantBaseline="central"
        fill={chartColors.text}
        fontSize={10}
        fontFamily="system-ui, sans-serif"
      >
        {level}
      </text>
    </g>
  ));
}

const ACCELERATOR_LEVELS = [0];
const DMI_LEVELS = [ADX_TREND_LEVEL, 50];

interface AcceleratorPaneProps {
  pane: OscillatorPaneGeometry;
  width: number;
  barWidth: number;
  risingColor: string;
  fallingColor: string;
}

/**
 * Accelerator Oscillator histogram. A bar takes the rising colour when it is
 * at or above the bar before it, and the falling colour when it is below.
 */
export function AcceleratorPane({
  pane,
  width,
  barWidth,
  risingColor,
  fallingColor,
}: AcceleratorPaneProps) {
  return (
    <g data-pane="accelerator">
      <line
        x1={margin.left}
        x2={width - margin.right}
        y1={pane.zeroY}
        y2={pane.zeroY}
        stroke={chartColors.grid}
      />
      {pane.bars.map((bar) => (
        <rect
          key={bar.time}
          x={bar.x - barWidth / 2}
          y={bar.y}
          width={barWidth}
          height={bar.height}
          fill={bar.rising ? risingColor : fallingColor}
        />
      ))}
      <PaneLevels levels={ACCELERATOR_LEVELS} scale={pane.scale} />
      <text
        x={margin.left + LEGEND_INSET}
        y={pane.top + LEGEND_FONT_SIZE}
        fill={chartColors.text}
        fontSize={LEGEND_FONT_SIZE}
        fontFamily="system-ui, sans-serif"
      >
        AC
      </text>
    </g>
  );
}

interface DmiPaneProps {
  pane: DmiPaneGeometry;
  width: number;
  plusDiColor: string;
  minusDiColor: string;
  adxColor: string;
}

/** +DI, -DI and ADX lines, with a dashed guide at the ADX trend level. */
export function DmiPane({ pane, width, plusDiColor, minusDiColor, adxColor }: DmiPaneProps) {
  return (
    <g data-pane="dmi">
      <line
        data-level={ADX_TREND_LEVEL}
        x1={margin.left}
        x2={width - margin.right}
        y1={pane.trendY}
        y2={pane.trendY}
        stroke={chartColors.grid}
        strokeDasharray="4,4"
      />
      <path d={pane.plusDiPath} fill="none" stroke={plusDiColor} strokeWidth={1.5} />
      <path d={pane.minusDiPath} fill="none" stroke={minusDiColor} strokeWidth={1.5} />
      <path d={pane.adxPath} fill="none" stroke={adxColor} strokeWidth={1.5} />
      <PaneLevels levels={DMI_LEVELS} scale={pane.scale} />
      <text
        x={margin.left + LEGEND_INSET}
        y={pane.top + LEGEND_FONT_SIZE}
        fontSize={LEGEND_FONT_SIZE}
      >
        <tspan fill={plusDiColor}>+DI</tspan>
        <tspan fill={minusDiColor} dx={LEGEND_INSET}>
          -DI
        </tspan>
        <tspan fill={adxColor} dx={LEGEND_INSET}>
          ADX
        </tspan>
      </text>
    </g>
  );
}
