import { useEffect, useState } from 'react';
import { catalogText, loadCatalogTexts } from './load';
import type { CatalogText, Ref } from './schema';

/** Texts of a sign or marking; loads the catalog texts on first use (`undefined` until then). */
export function useCatalogText(ref: Ref): CatalogText | undefined {
  const [, setLoaded] = useState(false);
  const text = catalogText(ref);
  useEffect(() => {
    if (text) return;
    let active = true;
    void loadCatalogTexts().then(() => {
      if (active) setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [text]);
  return text;
}
