import { useState } from 'react';

/** Test stand-in for `virtual:pwa-register/react`, which only exists in Vite builds. */
export function useRegisterSW() {
  const offlineReady = useState(false);
  const needRefresh = useState(false);
  return { offlineReady, needRefresh, updateServiceWorker: () => Promise.resolve() };
}
