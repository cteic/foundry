import type { CSSProperties, MouseEvent } from 'react';

import type { CandleChartGeometry, getCandleHover } from './candlestick-geometry.js';
import { CandleLayers } from './candlestick-layers.js';
import { createViewBox, type Appearance } from './candlestick-options.js';

const svgStyle: CSSProperties = { display: 'block' };

export interface CandlestickChartViewProps {
  geometry: CandleChartGeometry | null;
  hover: ReturnType<typeof getCandleHover>;
  width: number;
  height: number;
  appearance: Appearance;
  onHoverXChange: (x: number | null) => void;
}

export function CandlestickChartView({
  geometry,
  hover,
  width,
  height,
  appearance,
  onHoverXChange,
}: CandlestickChartViewProps) {
  if (!geometry) return null;

  function handleMove(event: MouseEvent<SVGSVGElement>) {
    onHoverXChange(event.clientX - event.currentTarget.getBoundingClientRect().left);
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={createViewBox(width, height)}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        onHoverXChange(null);
      }}
      style={svgStyle}
    >
      <CandleLayers {...{ geometry, hover, width, height }} {...appearance} />
    </svg>
  );
}
