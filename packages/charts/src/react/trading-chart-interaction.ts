import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import type { ChartView } from '../core/viewport.js';
import { tradingMargin, type TradingGeometry } from './trading-chart-geometry.js';
import { tradingHover, type Pointer } from './trading-chart-readings.js';
import { viewActionForKey, wheelZoomFactor, type useChartView } from './use-chart-view.js';

interface DragStart {
  x: number;
  view: ChartView;
  actionCount: number;
  pointerId: number;
}

export function dragStep(
  drag: DragStart,
  current: Pick<DragStart, 'x' | 'view' | 'actionCount'> & { slotWidth: number }
) {
  if (current.actionCount !== drag.actionCount) {
    return {
      restart: { ...drag, x: current.x, view: current.view, actionCount: current.actionCount },
      candles: 0,
    };
  }
  if (current.slotWidth <= 0) return { restart: null, candles: 0 };
  return { restart: null, candles: -(current.x - drag.x) / current.slotWidth };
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

interface DragContext {
  dragging: DragStart;
  setDragging: (drag: DragStart) => void;
  chartView: InteractionModel['chartView'];
  slotWidth: number;
}

function continueDrag({ dragging, setDragging, chartView, slotWidth }: DragContext, x: number) {
  const { view, actionCount } = chartView;
  const step = dragStep(dragging, { x, view, actionCount, slotWidth });
  if (step.restart) setDragging(step.restart);
  else chartView.panFrom(dragging.view, step.candles);
}

function useWheelZoom(target: HTMLDivElement | null, chartView: InteractionModel['chartView']) {
  const latest = useRef(chartView);
  useEffect(() => {
    latest.current = chartView;
  });
  useEffect(() => {
    if (!target) return undefined;
    const element = target;
    function onWheel(event: WheelEvent) {
      if (event.deltaY === 0) return;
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

function localPoint(event: PointerEvent<SVGSVGElement>): Pointer {
  const rect = event.currentTarget.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

export function useTradingInteraction({ chartView, geometry, height }: InteractionModel) {
  const [pointer, setPointer] = useState<Pointer | null>(null);
  const [dragging, setDragging] = useState<DragStart | null>(null);
  const [wheelTarget, setWheelTarget] = useState<HTMLDivElement | null>(null);
  useWheelZoom(wheelTarget, chartView);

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
        if (dragging) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging({
          x: localPoint(event).x,
          view: chartView.view,
          actionCount: chartView.actionCount,
          pointerId: event.pointerId,
        });
      },
      onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
        const point = localPoint(event);
        if (dragging && geometry && event.pointerId === dragging.pointerId) {
          continueDrag(
            { dragging, setDragging, chartView, slotWidth: geometry.slotWidth },
            point.x
          );
        }
        setPointer(point);
      },
      onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
        if (event.pointerId === dragging?.pointerId) setDragging(null);
      },
      onPointerLeave: (event: PointerEvent<SVGSVGElement>) => {
        if (event.pointerId === dragging?.pointerId) setDragging(null);
        setPointer(null);
      },
      onDoubleClick: () => {
        chartView.apply({ kind: 'reset' });
      },
    },
  };
}

export type TradingInteraction = ReturnType<typeof useTradingInteraction>;
