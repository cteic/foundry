import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import type { ChartView } from '../core/viewport.js';
import { tradingMargin, type TradingGeometry } from './trading-chart-geometry.js';
import { tradingHover, type Pointer } from './trading-chart-readings.js';
import { viewActionForKey, wheelZoomFactor, type useChartView } from './use-chart-view.js';

interface DragStart {
  x: number;
  view: ChartView;
}

interface InteractionModel {
  chartView: ReturnType<typeof useChartView>;
  geometry: TradingGeometry | null;
  height: number;
}

export function wheelAnchor(clientX: number, rect: { left: number; width: number }): number {
  const plotWidth = rect.width - tradingMargin.left - tradingMargin.right;
  return plotWidth > 0 ? (clientX - rect.left - tradingMargin.left) / plotWidth : 1;
}

function useWheelZoom(target: HTMLDivElement | null, chartView: InteractionModel['chartView']) {
  const latest = useRef(chartView);
  latest.current = chartView;
  useEffect(() => {
    if (!target) return undefined;
    const element = target;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const anchor = wheelAnchor(event.clientX, element.getBoundingClientRect());
      latest.current.apply({ kind: 'zoom', factor: wheelZoomFactor(event.deltaY) }, anchor);
    }
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', onWheel);
    };
  }, [target]);
}

export function useTradingInteraction({ chartView, geometry, height }: InteractionModel) {
  const [pointer, setPointer] = useState<Pointer | null>(null);
  const [dragging, setDragging] = useState<DragStart | null>(null);
  const [wheelTarget, setWheelTarget] = useState<HTMLDivElement | null>(null);
  useWheelZoom(wheelTarget, chartView);

  function localPoint(event: PointerEvent<SVGSVGElement>): Pointer {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  return {
    hover: geometry ? tradingHover(geometry, pointer, height) : null,
    dragging: dragging !== null,
    setWheelTarget,
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      const action = viewActionForKey(event.key);
      if (!action) return;
      event.preventDefault();
      chartView.apply(action);
    },
    svgHandlers: {
      onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging({ x: localPoint(event).x, view: chartView.view });
      },
      onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
        const point = localPoint(event);
        if (dragging && geometry) {
          chartView.panFrom(dragging.view, -(point.x - dragging.x) / geometry.slotWidth);
        }
        setPointer(point);
      },
      onPointerUp: () => {
        setDragging(null);
      },
      onPointerLeave: () => {
        setDragging(null);
        setPointer(null);
      },
      onDoubleClick: () => {
        chartView.apply({ kind: 'reset' });
      },
    },
  };
}

export type TradingInteraction = ReturnType<typeof useTradingInteraction>;
