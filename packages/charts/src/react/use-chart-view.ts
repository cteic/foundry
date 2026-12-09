import { useState } from 'react';

import { fitView, panView, viewWindow, zoomView, type ChartView } from '../core/viewport.js';

export const ZOOM_STEP = 1.25;
export const KEY_PAN_CANDLES = 5;

export type ViewAction =
  { kind: 'zoom'; factor: number } | { kind: 'pan'; candles: number } | { kind: 'reset' };

const KEY_ACTIONS: Record<string, ViewAction> = {
  '+': { kind: 'zoom', factor: 1 / ZOOM_STEP },
  '=': { kind: 'zoom', factor: 1 / ZOOM_STEP },
  '-': { kind: 'zoom', factor: ZOOM_STEP },
  ArrowLeft: { kind: 'pan', candles: -KEY_PAN_CANDLES },
  ArrowRight: { kind: 'pan', candles: KEY_PAN_CANDLES },
  Home: { kind: 'reset' },
  '0': { kind: 'reset' },
};

export function viewActionForKey(key: string): ViewAction | null {
  return KEY_ACTIONS[key] ?? null;
}

export function wheelZoomFactor(deltaY: number): number {
  if (deltaY === 0) return 1;
  return deltaY > 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
}

export function useChartView(total: number, initialCount: number) {
  const initial: ChartView = { count: initialCount, offset: 0 };
  const [view, setView] = useState<ChartView>(initial);
  const [actionCount, setActionCount] = useState(0);

  function apply(action: ViewAction, anchor = 1) {
    setActionCount((count) => count + 1);
    if (action.kind === 'reset') setView(initial);
    else if (action.kind === 'zoom') {
      setView((current) => zoomView(current, { factor: action.factor, anchor, total }));
    } else setView((current) => panView(current, action.candles, total));
  }

  return {
    view: fitView(view, total),
    actionCount,
    window: viewWindow(view, total),
    apply,
    panFrom: (start: ChartView, candles: number) => {
      setView(panView(start, candles, total));
    },
  };
}
