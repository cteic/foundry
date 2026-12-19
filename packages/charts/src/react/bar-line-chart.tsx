import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';

import type { BucketSize, DailyCount } from '../core/daily-counts.js';
import {
  createBarLineGeometry,
  describeBar,
  describeSummary,
  formatCount,
  formatShortDate,
  barLineMargin as margin,
  type BarLineGeometry,
  type BarLineTarget,
  type BarLineWords,
} from './bar-line-chart-geometry.js';
import { Axes, Legend, Lines } from './bar-line-layers.js';
import { BarLineTable } from './bar-line-table.js';
import { ChartMessage, type ChartMessageProps } from './chart-message.js';
import { useChartWidth } from './use-chart-width.js';

/** The bar the reader chose: the days it covers and its count. */
export interface BarLineSelection {
  start: string;
  end: string;
  count: number;
}

export interface BarLineChartProps {
  /** Counts by calendar day, `YYYY-MM-DD`. A day left out counts as zero. */
  data: DailyCount[];
  /** Names the chart for screen readers, and captions its table. */
  ariaLabel: string;
  /** First day to draw. Default: the earliest date in `data`. */
  from?: string;
  /** Last day to draw. Default: the latest date in `data`. */
  to?: string;
  /** What one bar adds up. The line stays a mean per day. */
  bucket?: BucketSize;
  /** Days in the trailing mean. */
  windowDays?: number;
  /** A dashed line across the chart at one value, with a label. */
  target?: BarLineTarget;
  height?: number;
  barLabel?: string;
  /** Default: "7-day average", with the window you set. */
  lineLabel?: string;
  barColor?: string;
  lineColor?: string;
  /** `loading` and `error` show a message in place of the drawing. */
  status?: 'ready' | 'loading' | 'error';
  loadingMessage?: string;
  errorMessage?: string;
  /** Shown when there are no days to draw. */
  emptyMessage?: string;
  formatValue?: (value: number) => string;
  formatDate?: (date: string) => string;
  /** Called on a click or Enter. Null when the reader clears the choice. */
  onSelect?: (selection: BarLineSelection | null) => void;
  /** `visible` shows the table of bars under the chart. It is always there for screen readers. */
  table?: 'hidden' | 'visible';
  className?: string;
}

const BAR_OPACITY = { idle: 0.85, active: 1, other: 0.45 };
const svgStyle: CSSProperties = { display: 'block', overflow: 'visible' };
const barStyle: CSSProperties = { cursor: 'pointer' };
const readoutStyle: CSSProperties = { margin: '8px 0 0', fontVariantNumeric: 'tabular-nums' };

type Defaulted =
  | 'bucket'
  | 'windowDays'
  | 'height'
  | 'barLabel'
  | 'barColor'
  | 'lineColor'
  | 'status'
  | 'loadingMessage'
  | 'errorMessage'
  | 'emptyMessage'
  | 'formatValue'
  | 'formatDate'
  | 'table';

const DEFAULTS: Required<Pick<BarLineChartProps, Defaulted>> = {
  bucket: 'day',
  windowDays: 7,
  height: 320,
  barLabel: 'Count',
  barColor: '#3b8eea',
  lineColor: '#f0803c',
  status: 'ready',
  loadingMessage: 'Loading counts.',
  errorMessage: 'The counts could not be loaded.',
  emptyMessage: 'There are no days to show.',
  formatValue: formatCount,
  formatDate: formatShortDate,
  table: 'hidden',
};

interface BarHandlers {
  /** Start date of the bar under the pointer, or null when the pointer leaves. */
  onHover: (start: string | null) => void;
  /** Start date of the bar holding keyboard focus, or null when focus leaves. */
  onFocus: (start: string | null) => void;
  onChoose: (start: string) => void;
}

/** Move focus to the bar before or after this one. */
function focusNeighbour(bar: Element, key: string): void {
  const neighbour = key === 'ArrowRight' ? bar.nextElementSibling : bar.previousElementSibling;
  if (neighbour instanceof SVGElement) {
    neighbour.focus();
  }
}

function barHandlers(start: string, handlers: BarHandlers) {
  return {
    onMouseEnter: () => {
      handlers.onHover(start);
    },
    onMouseLeave: () => {
      handlers.onHover(null);
    },
    onFocus: () => {
      handlers.onFocus(start);
    },
    onBlur: () => {
      handlers.onFocus(null);
    },
    onClick: () => {
      handlers.onChoose(start);
    },
    onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handlers.onChoose(start);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        focusNeighbour(event.currentTarget, event.key);
      }
    },
  };
}

type Emphasis = keyof typeof BAR_OPACITY;

function emphasisOf(start: string, shown: string | null): Emphasis {
  if (shown === null) {
    return 'idle';
  }
  return shown === start ? 'active' : 'other';
}

interface BarsProps extends BarHandlers {
  geometry: BarLineGeometry;
  /** Start date of the bar under the pointer or holding focus. */
  active: string | null;
  selected: string | null;
  color: string;
  words: BarLineWords;
}

/**
 * Each bar is a button. One of them is in the Tab order, and the arrow keys
 * move along the rest, so a long series is one stop and not ninety.
 */
function Bars({ geometry, active, selected, color, words, ...handlers }: BarsProps) {
  const shown = active ?? selected;
  const tabStop = shown ?? geometry.bars[0]?.start;
  const top = margin.top;
  return (
    <g>
      {geometry.bars.map((bar) => {
        const isSelected = selected === bar.start;
        const isShown = shown === bar.start;
        return (
          <g
            key={bar.start}
            data-bar={bar.start}
            role="button"
            tabIndex={bar.start === tabStop ? 0 : -1}
            aria-label={describeBar(bar, words)}
            aria-pressed={isSelected}
            style={barStyle}
            {...barHandlers(bar.start, handlers)}
          >
            <rect
              x={bar.slotX}
              y={top}
              width={bar.slotWidth}
              height={geometry.baseline - top}
              fill="currentColor"
              opacity={isShown ? 0.08 : 0}
            />
            <rect
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              fill={color}
              opacity={BAR_OPACITY[emphasisOf(bar.start, shown)]}
              {...(isSelected ? { stroke: 'currentColor', strokeWidth: 1.5 } : {})}
            />
          </g>
        );
      })}
    </g>
  );
}

export interface BarLineChartViewProps extends BarHandlers {
  geometry: BarLineGeometry;
  active: string | null;
  selected: string | null;
  width: number;
  height: number;
  ariaLabel: string;
  barLabel: string;
  barColor: string;
  lineColor: string;
  target: BarLineTarget | undefined;
  words: BarLineWords;
}

/** The drawing alone: no effects and no state, so it renders on the server too. */
export function BarLineChartView({
  geometry,
  active,
  selected,
  width,
  height,
  ariaLabel,
  barLabel,
  barColor,
  lineColor,
  target,
  words,
  ...handlers
}: BarLineChartViewProps) {
  const shown = active ?? selected;
  const bar = geometry.bars.find((candidate) => candidate.start === shown);
  return (
    <>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        role="group"
        aria-label={ariaLabel}
        style={svgStyle}
      >
        <Axes geometry={geometry} width={width} words={words} />
        <Bars {...{ geometry, active, selected, words }} color={barColor} {...handlers} />
        <Lines geometry={geometry} width={width} color={lineColor} target={target} />
        <Legend {...{ barLabel, barColor, lineColor, words }} />
      </svg>
      <p aria-live="polite" style={readoutStyle}>
        {bar === undefined ? describeSummary(geometry.summary, words) : describeBar(bar, words)}
      </p>
    </>
  );
}

/**
 * Bars for a count per day, week or month, with a line for its trailing mean
 * per day. Both share one axis that starts at zero. Use it for anything
 * counted by date: orders, deploys, support tickets, kilometres run.
 *
 * Each bar is a button. Tab reaches the chart, the arrow keys move along the
 * bars, and Enter chooses one. Under the chart, a line of text reads out the
 * bar in focus, or the total, peak, mean and active days of the whole series.
 * The same bars are in a table for screen readers. Nothing animates.
 */
export function BarLineChart(props: BarLineChartProps) {
  const options = { ...DEFAULTS, ...props };
  const { status, table, ariaLabel, barLabel, barColor, lineColor } = options;
  const { data, from, to, bucket, windowDays, target, height, formatValue, formatDate } = options;
  const { containerRef, width } = useChartWidth();
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const geometry = useMemo(
    () =>
      status === 'ready'
        ? createBarLineGeometry({ data, from, to, bucket, windowDays, target, width, height })
        : null,
    [data, from, to, bucket, windowDays, target, width, height, status]
  );
  const lineLabel = options.lineLabel ?? `${String(windowDays)}-day average`;
  const words: BarLineWords = { formatValue, formatDate, lineLabel };

  function choose(start: string) {
    const next = selected === start ? null : start;
    setSelected(next);
    const bar = geometry?.bars.find((candidate) => candidate.start === next);
    options.onSelect?.(
      bar === undefined ? null : { start: bar.start, end: bar.end, count: bar.count }
    );
  }

  return (
    <div
      ref={containerRef}
      className={options.className}
      style={{ width: '100%', position: 'relative' }}
    >
      <BarLineBody
        {...{ geometry, selected, width, height, words, target, status, table }}
        {...{ ariaLabel, barLabel, barColor, lineColor }}
        active={hovered ?? focused}
        messages={{
          loading: options.loadingMessage,
          error: options.errorMessage,
          empty: options.emptyMessage,
        }}
        onHover={setHovered}
        onFocus={setFocused}
        onChoose={choose}
      />
    </div>
  );
}

interface BarLineBodyProps extends Omit<BarLineChartViewProps, 'geometry'> {
  geometry: BarLineGeometry | null;
  status: NonNullable<BarLineChartProps['status']>;
  table: NonNullable<BarLineChartProps['table']>;
  messages: Record<ChartMessageProps['status'], string>;
}

function BarLineBody({ geometry, status, table, messages, ...view }: BarLineBodyProps) {
  if (status !== 'ready') {
    return <ChartMessage status={status} text={messages[status]} height={view.height} />;
  }
  if (geometry === null) {
    return <ChartMessage status="empty" text={messages.empty} height={view.height} />;
  }
  return (
    <>
      <BarLineChartView geometry={geometry} {...view} />
      <BarLineTable
        geometry={geometry}
        caption={view.ariaLabel}
        words={view.words}
        display={table}
      />
    </>
  );
}
