import { useEffect, useState } from 'react';
import { pointAnchorId } from './readerData';

const READING_BAND = '-64px 0px -60% 0px';

/** The first rule point inside the top reading band of the viewport, once one has been there. */
export function useCurrentPoint(pointIds: readonly string[]): string | undefined {
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const idByElement = new Map<Element, string>();
    for (const pointId of pointIds) {
      const element = document.getElementById(pointAnchorId(pointId));
      if (element) idByElement.set(element, pointId);
    }
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pointId = idByElement.get(entry.target);
          if (pointId === undefined) continue;
          if (entry.isIntersecting) visible.add(pointId);
          else visible.delete(pointId);
        }
        const first = pointIds.find((pointId) => visible.has(pointId));
        if (first) setCurrent(first);
      },
      { rootMargin: READING_BAND },
    );
    for (const element of idByElement.keys()) observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [pointIds]);

  return current;
}
