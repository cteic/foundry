import type { CSSProperties } from 'react';

import { formatShare } from '../core/sankey-marks.js';
import type { SankeyChartGeometry } from './sankey-chart-geometry.js';

export interface SankeyTableProps {
  geometry: SankeyChartGeometry;
  /** Names the table for screen readers. */
  caption: string;
  formatValue: (value: number) => string;
  /** `hidden` keeps the table for screen readers and takes it off the screen. */
  display?: 'hidden' | 'visible';
}

/** Off the screen, still read aloud. */
const hiddenStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
};

/** The same flows as the drawing, one row per ribbon, for anyone who cannot use the drawing. */
export function SankeyTable({
  geometry,
  caption,
  formatValue,
  display = 'hidden',
}: SankeyTableProps) {
  const labels = new Map(geometry.nodes.map((node) => [node.id, node.label]));
  return (
    <table {...(display === 'hidden' ? { style: hiddenStyle } : {})}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">From</th>
          <th scope="col">To</th>
          <th scope="col">Count</th>
          <th scope="col">Share of source</th>
        </tr>
      </thead>
      <tbody>
        {geometry.links.map((link) => (
          <tr key={link.id}>
            <th scope="row">{labels.get(link.source) ?? link.source}</th>
            <td>{labels.get(link.target) ?? link.target}</td>
            <td>{formatValue(link.value)}</td>
            <td>{formatShare(link.reading.share)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
