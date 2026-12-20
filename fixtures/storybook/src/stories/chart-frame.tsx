import { useTheme } from '@tamagui/core';
import type { ReactNode } from 'react';

export interface ChartFrameProps {
  children: ReactNode;
  /** The widest the chart may grow, in pixels. */
  maxWidth?: number;
}

/** Gives a chart the theme's text colour, which its labels and readout inherit. */
export function ChartFrame({ children, maxWidth = 880 }: ChartFrameProps) {
  const theme = useTheme();
  return (
    <div style={{ color: theme.text.get(), fontFamily: 'system-ui, sans-serif', maxWidth }}>
      {children}
    </div>
  );
}
