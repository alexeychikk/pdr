import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

/** Scrolls to the element named by the URL hash and returns its id while it is highlighted. */
export function useAnchorHighlight(ready: unknown, durationMs = 2000): string | undefined {
  const { hash } = useLocation();
  const [highlighted, setHighlighted] = useState<string>();

  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const element = document.getElementById(id);
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      element.scrollIntoView({ block: 'start' });
      setHighlighted(id);
      timer = setTimeout(() => {
        setHighlighted(undefined);
      }, durationMs);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [hash, ready, durationMs]);

  return highlighted;
}
