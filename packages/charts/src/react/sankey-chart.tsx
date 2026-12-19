import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';

import {
  traceSankeyPath,
  type SankeyMark,
  type SankeyReading,
  type SankeyTrace,
} from '../core/sankey-marks.js';
import type { SankeyLinkInput, SankeyNodeInput } from '../core/sankey.js';
import {
  createSankeyChartGeometry,
  isSameSankeyMark,
  type SankeyChartGeometry,
} from './sankey-chart-geometry.js';
import { SankeyTable } from './sankey-table.js';
import { useChartWidth } from './use-chart-width.js';

/** What the reader chose: the mark and the numbers behind it. */
export interface SankeySelection {
  mark: SankeyMark;
  reading: SankeyReading;
}

export interface SankeyChartProps {
  nodes: SankeyNodeInput[];
  links: SankeyLinkInput[];
  /** Names the chart for screen readers, and captions its table. */
  ariaLabel: string;
  height?: number;
  /** `loading` and `error` show a message in place of the drawing. */
  status?: 'ready' | 'loading' | 'error';
  loadingMessage?: string;
  errorMessage?: string;
  /** Shown when no link has a value to draw. */
  emptyMessage?: string;
  formatValue?: (value: number) => string;
  /** Called on a click or Enter. Null when the reader clears the choice. */
  onSelect?: (selection: SankeySelection | null) => void;
  /** `visible` shows the table of flows under the chart. It is always there for screen readers. */
  table?: 'hidden' | 'visible';
  className?: string;
}

const LINK_OPACITY = { idle: 0.45, onPath: 0.75, offPath: 0.12 };
const NODE_OPACITY = { idle: 1, onPath: 1, offPath: 0.3 };
const HINT = 'Point at or focus a flow to read it. Press Enter to choose it.';
const svgStyle: CSSProperties = { display: 'block', overflow: 'visible' };
const labelStyle: CSSProperties = { pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' };
const readoutStyle: CSSProperties = { margin: '8px 0 0', fontVariantNumeric: 'tabular-nums' };
const markStyle: CSSProperties = { cursor: 'pointer' };

function defaultFormatValue(value: number): string {
  return value.toLocaleString('en-US');
}

type Emphasis = keyof typeof LINK_OPACITY;

function emphasisOf(isOnPath: boolean, hasPath: boolean): Emphasis {
  if (!hasPath) {
    return 'idle';
  }
  return isOnPath ? 'onPath' : 'offPath';
}

interface MarkHandlers {
  /** The mark under the pointer, or null when the pointer leaves. */
  onHover: (mark: SankeyMark | null) => void;
  /** The mark holding keyboard focus, or null when focus leaves. */
  onFocus: (mark: SankeyMark | null) => void;
  onChoose: (mark: SankeyMark) => void;
}

/** The attributes that make one shape a button: focus, pointer, click and Enter. */
function buttonProps(mark: SankeyMark, handlers: MarkHandlers) {
  return {
    role: 'button',
    tabIndex: 0,
    style: markStyle,
    onMouseEnter: () => {
      handlers.onHover(mark);
    },
    onMouseLeave: () => {
      handlers.onHover(null);
    },
    onFocus: () => {
      handlers.onFocus(mark);
    },
    onBlur: () => {
      handlers.onFocus(null);
    },
    onClick: () => {
      handlers.onChoose(mark);
    },
    onKeyDown: (event: KeyboardEvent<SVGElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handlers.onChoose(mark);
      }
    },
  };
}

interface LayerProps extends MarkHandlers {
  geometry: SankeyChartGeometry;
  trace: SankeyTrace;
  selected: SankeyMark | null;
}

function Nodes({ geometry, trace, selected, ...handlers }: LayerProps) {
  const hasPath = trace.nodeIds.size > 0;
  return geometry.nodes.map((node) => {
    const mark: SankeyMark = { kind: 'node', id: node.id };
    const isSelected = isSameSankeyMark(selected, mark);
    return (
      <rect
        key={node.id}
        data-node={node.id}
        x={node.x}
        y={node.y}
        width={node.width}
        height={Math.max(node.height, 1)}
        rx={2}
        fill={node.fill}
        opacity={NODE_OPACITY[emphasisOf(trace.nodeIds.has(node.id), hasPath)]}
        aria-label={node.reading.text}
        aria-pressed={isSelected}
        {...(isSelected ? { stroke: 'currentColor', strokeWidth: 1.5 } : {})}
        {...buttonProps(mark, handlers)}
      />
    );
  });
}

function Links({ geometry, trace, selected, ...handlers }: LayerProps) {
  const hasPath = trace.linkIds.size > 0 || trace.nodeIds.size > 0;
  return geometry.links.map((link) => {
    const mark: SankeyMark = { kind: 'link', id: link.id };
    const isSelected = isSameSankeyMark(selected, mark);
    return (
      <path
        key={link.id}
        data-link={link.id}
        d={link.path}
        fill={link.fill}
        opacity={LINK_OPACITY[emphasisOf(trace.linkIds.has(link.id), hasPath)]}
        // A hairline keeps a ribbon thinner than a pixel on the screen.
        stroke={isSelected ? 'currentColor' : link.fill}
        strokeWidth={isSelected ? 1.5 : 0.5}
        aria-label={link.reading.text}
        aria-pressed={isSelected}
        {...buttonProps(mark, handlers)}
      />
    );
  });
}

interface LabelsProps {
  geometry: SankeyChartGeometry;
  formatValue: (value: number) => string;
}

function Labels({ geometry, formatValue }: LabelsProps) {
  return geometry.labels.map((label) => (
    <text
      key={label.nodeId}
      x={label.x}
      y={label.y}
      dominantBaseline="middle"
      fill="currentColor"
      fontSize={13}
      fontFamily="system-ui, sans-serif"
      style={labelStyle}
      aria-hidden="true"
    >
      {label.text}
      <tspan dx={6} opacity={0.6}>
        {formatValue(label.count)}
      </tspan>
    </text>
  ));
}

export interface SankeyChartViewProps extends MarkHandlers {
  geometry: SankeyChartGeometry;
  /** The mark under the pointer or holding focus. */
  active: SankeyMark | null;
  selected: SankeyMark | null;
  width: number;
  height: number;
  ariaLabel: string;
  formatValue: (value: number) => string;
}

function readingOf(geometry: SankeyChartGeometry, mark: SankeyMark | null): string | null {
  if (mark === null) {
    return null;
  }
  const marks = mark.kind === 'node' ? geometry.nodes : geometry.links;
  return marks.find((candidate) => candidate.id === mark.id)?.reading.text ?? null;
}

/** The drawing alone: no effects and no state, so it renders on the server too. */
export function SankeyChartView({
  geometry,
  active,
  selected,
  width,
  height,
  ariaLabel,
  formatValue,
  ...handlers
}: SankeyChartViewProps) {
  const shown = active ?? selected;
  const trace = traceSankeyPath(geometry.layout, shown);
  const layer = { geometry, trace, selected, ...handlers };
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
        <Links {...layer} />
        <Nodes {...layer} />
        <Labels geometry={geometry} formatValue={formatValue} />
      </svg>
      <p aria-live="polite" style={readoutStyle}>
        {readingOf(geometry, shown) ?? HINT}
      </p>
    </>
  );
}

interface MessageProps {
  status: 'loading' | 'error' | 'empty';
  text: string;
  height: number;
}

function Message({ status, text, height }: MessageProps) {
  const style: CSSProperties = { minHeight: height, display: 'grid', placeItems: 'center' };
  return (
    <div role={status === 'error' ? 'alert' : 'status'} data-status={status} style={style}>
      {text}
    </div>
  );
}

/**
 * A Sankey diagram: weighted flows between nodes in columns. Use it where a
 * total splits and the parts split again: energy from source to use, visitors
 * through a checkout, a budget through departments.
 *
 * Every node and ribbon is a button. Pointing at one or focusing it lights the
 * whole route through it and reads out its count, what it is a share of, and
 * the percentage. A click or Enter chooses it. The same flows are in a table
 * for screen readers. Nothing animates.
 */
export function SankeyChart({
  nodes,
  links,
  ariaLabel,
  height = 420,
  status = 'ready',
  loadingMessage = 'Loading flows.',
  errorMessage = 'The flows could not be loaded.',
  emptyMessage = 'There are no flows to show.',
  formatValue = defaultFormatValue,
  onSelect,
  table = 'hidden',
  className,
}: SankeyChartProps) {
  const { containerRef, width } = useChartWidth();
  const [hovered, setHovered] = useState<SankeyMark | null>(null);
  const [focused, setFocused] = useState<SankeyMark | null>(null);
  const [selected, setSelected] = useState<SankeyMark | null>(null);
  const geometry = useMemo(
    () =>
      status === 'ready'
        ? createSankeyChartGeometry({ nodes, links, width, height, formatValue })
        : null,
    [nodes, links, width, height, formatValue, status]
  );

  function choose(mark: SankeyMark) {
    const next = isSameSankeyMark(selected, mark) ? null : mark;
    setSelected(next);
    if (onSelect === undefined || geometry === null) {
      return;
    }
    const marks = mark.kind === 'node' ? geometry.nodes : geometry.links;
    const reading = marks.find((candidate) => candidate.id === mark.id)?.reading;
    onSelect(next === null || reading === undefined ? null : { mark: next, reading });
  }

  return (
    <div ref={containerRef} className={className} style={{ width: '100%', position: 'relative' }}>
      <SankeyBody
        {...{ geometry, status, height, width, selected, ariaLabel, formatValue, table }}
        active={hovered ?? focused}
        messages={{ loading: loadingMessage, error: errorMessage, empty: emptyMessage }}
        onHover={setHovered}
        onFocus={setFocused}
        onChoose={choose}
      />
    </div>
  );
}

interface SankeyBodyProps extends Omit<SankeyChartViewProps, 'geometry'> {
  geometry: SankeyChartGeometry | null;
  status: NonNullable<SankeyChartProps['status']>;
  table: NonNullable<SankeyChartProps['table']>;
  messages: Record<MessageProps['status'], string>;
}

function SankeyBody({ geometry, status, table, messages, ...view }: SankeyBodyProps) {
  if (status !== 'ready') {
    return <Message status={status} text={messages[status]} height={view.height} />;
  }
  if (geometry === null) {
    return <Message status="empty" text={messages.empty} height={view.height} />;
  }
  return (
    <>
      <SankeyChartView geometry={geometry} {...view} />
      <SankeyTable
        geometry={geometry}
        caption={view.ariaLabel}
        formatValue={view.formatValue}
        display={table}
      />
    </>
  );
}
