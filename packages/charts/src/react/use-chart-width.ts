import { useEffect, useRef, useState } from 'react';

const DEFAULT_WIDTH = 640;

/** Track the width of a container, so a chart can render 1:1 with its pixels. */
export function useChartWidth() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  return { containerRef, width };
}
