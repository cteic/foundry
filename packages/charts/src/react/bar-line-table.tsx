import {
  describeBarMean,
  type BarLineGeometry,
  type BarLineWords,
} from './bar-line-chart-geometry.js';
import { visuallyHiddenStyle } from './visually-hidden.js';

export interface BarLineTableProps {
  geometry: BarLineGeometry;
  /** Names the table for screen readers. */
  caption: string;
  words: BarLineWords;
  /** `hidden` keeps the table for screen readers and takes it off the screen. */
  display?: 'hidden' | 'visible';
}

/** The same bars as the drawing, one row each, for anyone who cannot use the drawing. */
export function BarLineTable({ geometry, caption, words, display = 'hidden' }: BarLineTableProps) {
  return (
    <table {...(display === 'hidden' ? { style: visuallyHiddenStyle } : {})}>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">From</th>
          <th scope="col">To</th>
          <th scope="col">Count</th>
          <th scope="col">{words.lineLabel}</th>
        </tr>
      </thead>
      <tbody>
        {geometry.bars.map((bar) => (
          <tr key={bar.start}>
            <th scope="row">{words.formatDate(bar.start)}</th>
            <td>{words.formatDate(bar.end)}</td>
            <td>{words.formatValue(bar.count)}</td>
            <td>{describeBarMean(bar.mean)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
