import { clamp } from '../utils/clamp.js';

export interface ChartView {
  count: number;
  offset: number;
}

export interface ViewWindow {
  start: number;
  end: number;
}

export const MIN_VISIBLE_CANDLES = 10;

export function fitView({ count, offset }: ChartView, total: number): ChartView {
  if (total <= 0) return { count: 0, offset: 0 };
  const visible = clamp(Math.round(count), Math.min(MIN_VISIBLE_CANDLES, total), total);
  return { count: visible, offset: clamp(Math.round(offset), 0, total - visible) };
}

export function viewWindow(view: ChartView, total: number): ViewWindow {
  const fitted = fitView(view, total);
  const end = total - fitted.offset;
  return { start: end - fitted.count, end };
}

export interface ZoomRequest {
  factor: number;
  anchor: number;
  total: number;
}

export function zoomView(view: ChartView, { factor, anchor, total }: ZoomRequest): ChartView {
  const current = fitView(view, total);
  const anchorRatio = clamp(anchor, 0, 1);
  const count = clamp(current.count * factor, Math.min(MIN_VISIBLE_CANDLES, total), total);
  const end = total - current.offset;
  const pivot = end - current.count + anchorRatio * current.count;
  const newEnd = pivot - anchorRatio * count + count;
  return fitView({ count, offset: total - newEnd }, total);
}

export function panView(view: ChartView, candles: number, total: number): ChartView {
  const current = fitView(view, total);
  return fitView({ count: current.count, offset: current.offset - candles }, total);
}
