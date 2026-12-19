import type { CSSProperties } from 'react';

export interface ChartMessageProps {
  status: 'loading' | 'error' | 'empty';
  text: string;
  /** The height the chart would take, so the page does not jump when it arrives. */
  height: number;
}

/** A message in place of a chart that is loading, failed or has nothing to draw. */
export function ChartMessage({ status, text, height }: ChartMessageProps) {
  const style: CSSProperties = { minHeight: height, display: 'grid', placeItems: 'center' };
  return (
    <div role={status === 'error' ? 'alert' : 'status'} data-status={status} style={style}>
      {text}
    </div>
  );
}
