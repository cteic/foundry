export type {
  DataPoint,
  ChartDimensions,
  ScaleConfig,
  LineConfig,
  AreaConfig,
  AxisConfig,
  DepthChartConfig,
  DepthOrder,
  Candle,
  IndicatorSeries,
  BollingerBands,
  MacdResult,
  DmiResult,
} from './types.js';

export {
  createLinearScale,
  createLogScale,
  computeLogDomain,
  logTicks,
  computeDomain,
  computeDomainFromPoints,
  niceNumber,
  niceTicks,
} from './scales.js';

export { moveTo, lineTo, cubicBezier, horizontalTo, verticalTo, closePath } from './paths.js';
export { linearLine, monotoneLine, generateLinePath } from './line.js';
export { generateAreaPath } from './area.js';
export { generateSparklinePath } from './sparkline.js';
export { generateBidPath, generateAskPath, generateDepthLinePath } from './depth-chart.js';
export { computeAxisTicks, type TickData } from './axis.js';
export { computeGridLines, type GridLineData } from './grid.js';
export { bisectNearest } from './tooltip-math.js';
export {
  toHeikinAshi,
  computeCandleGeometry,
  computeCandleWidth,
  visibleTailLength,
  type CandleGeometry,
  type CandleScales,
} from './candles.js';
export { candleSurface } from './candle-surface.js';
export {
  sma,
  ema,
  bollingerBands,
  rsi,
  macd,
  seriesToPoints,
  generateBandPath,
  type MacdOptions,
  type Band,
  type XYScales,
} from './indicators.js';
export {
  medianPrice,
  awesomeOscillator,
  acceleratorOscillator,
  dmi,
  type HighLow,
  type HighLowClose,
  type AwesomeOptions,
  type AcceleratorOptions,
} from './trend-indicators.js';
export {
  BITCOIN_ERA_STARTS,
  PLANB_2019_MODEL,
  bitcoinSupply,
  stockToFlow,
  stockToFlowModelPrice,
  stockToFlowModelSeries,
  type StockToFlow,
  type StockToFlowModel,
} from './stock-to-flow.js';
export {
  fitView,
  panView,
  viewWindow,
  zoomView,
  MIN_VISIBLE_CANDLES,
  type ChartView,
  type ViewWindow,
  type ZoomRequest,
} from './viewport.js';
