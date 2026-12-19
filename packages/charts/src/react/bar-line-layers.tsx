import {
  barLineMargin as margin,
  type BarLineGeometry,
  type BarLineTarget,
  type BarLineWords,
} from './bar-line-chart-geometry.js';

const FONT = 'system-ui, sans-serif';

/** The first and last date labels lean inwards, so neither runs off the drawing. */
function anchorOf(index: number, count: number): 'start' | 'middle' | 'end' {
  if (count > 1 && index === count - 1) {
    return 'end';
  }
  return index === 0 && count > 1 ? 'start' : 'middle';
}

interface AxesProps {
  geometry: BarLineGeometry;
  width: number;
  words: BarLineWords;
}

export function Axes({ geometry, width, words }: AxesProps) {
  return (
    <g fill="currentColor" fontSize={11} fontFamily={FONT} aria-hidden="true">
      {geometry.yTicks.map((tick) => (
        <g key={tick.value}>
          <line
            x1={margin.left}
            x2={width - margin.right}
            y1={tick.position}
            y2={tick.position}
            stroke="currentColor"
            opacity={tick.value === 0 ? 0.5 : 0.12}
          />
          <text
            x={margin.left - 8}
            y={tick.position}
            textAnchor="end"
            dominantBaseline="central"
            opacity={0.7}
          >
            {words.formatValue(tick.value)}
          </text>
        </g>
      ))}
      {geometry.xTicks.map((tick, index) => (
        <text
          key={tick.date}
          x={tick.position}
          y={geometry.baseline + 18}
          textAnchor={anchorOf(index, geometry.xTicks.length)}
          opacity={0.7}
        >
          {words.formatDate(tick.date)}
        </text>
      ))}
    </g>
  );
}

export interface LinesProps {
  geometry: BarLineGeometry;
  width: number;
  color: string;
  target: BarLineTarget | undefined;
}

export function Lines({ geometry, width, color, target }: LinesProps) {
  const stroke = { fill: 'none', stroke: color, strokeWidth: 2, strokeLinejoin: 'round' } as const;
  return (
    <g pointerEvents="none" aria-hidden="true">
      {geometry.targetY !== null && target !== undefined ? (
        <g data-target={target.label}>
          <line
            x1={margin.left}
            x2={width - margin.right}
            y1={geometry.targetY}
            y2={geometry.targetY}
            stroke="currentColor"
            strokeDasharray="6,4"
            opacity={0.7}
          />
          <text
            x={width - margin.right}
            y={geometry.targetY - 5}
            textAnchor="end"
            fill="currentColor"
            fontSize={11}
            fontFamily={FONT}
          >
            {target.label}
          </text>
        </g>
      ) : null}
      <path data-line="partial" d={geometry.partialLinePath} {...stroke} strokeDasharray="3,4" />
      <path data-line="full" d={geometry.linePath} {...stroke} />
    </g>
  );
}

export interface LegendProps {
  barLabel: string;
  barColor: string;
  lineColor: string;
  words: BarLineWords;
}

export function Legend({ barLabel, barColor, lineColor, words }: LegendProps) {
  const y = 10;
  const lineX = margin.left + 24 + barLabel.length * 7;
  return (
    <g fill="currentColor" fontSize={12} fontFamily={FONT} aria-hidden="true">
      <rect x={margin.left} y={y - 5} width={10} height={10} rx={2} fill={barColor} />
      <text x={margin.left + 16} y={y} dominantBaseline="central">
        {barLabel}
      </text>
      <line x1={lineX} x2={lineX + 16} y1={y} y2={y} stroke={lineColor} strokeWidth={2} />
      <text x={lineX + 22} y={y} dominantBaseline="central">
        {words.lineLabel}
      </text>
    </g>
  );
}
