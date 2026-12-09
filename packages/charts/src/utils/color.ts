/**
 * Default chart colors: Kraken-inspired palette.
 */
export const chartColors = {
  bid: '#00b275',
  ask: '#e53935',
  bidFill: 'rgba(0, 178, 117, 0.15)',
  askFill: 'rgba(229, 57, 53, 0.15)',
  line: '#627EEA',
  areaFill: 'rgba(98, 126, 234, 0.1)',
  grid: 'rgba(255, 255, 255, 0.06)',
  crosshair: 'rgba(255, 255, 255, 0.3)',
  text: 'rgba(255, 255, 255, 0.5)',
  tooltipBg: 'rgba(13, 13, 13, 0.95)',
  band: '#f5a623',
  movingAverage: ['#f5a623', '#ab47bc', '#26c6da'],
  oscillator: '#ab47bc',
  trendStrength: '#26c6da',
  series: ['#627EEA', '#f5a623', '#26c6da', '#ab47bc'],
} as const;
