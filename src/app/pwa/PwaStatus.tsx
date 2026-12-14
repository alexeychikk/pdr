import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { showToast } from '../../components/Toast/toastStore';
import styles from './PwaStatus.module.css';

const OFFLINE_BANNER_MS = 4000;

/** Shows a short banner when the connection drops and a toast when it is back. */
function useOfflineBanner(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onOffline = () => {
      setVisible(true);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setVisible(false);
      }, OFFLINE_BANNER_MS);
    };
    const onOnline = () => {
      clearTimeout(timer);
      setVisible(false);
      showToast('Знову онлайн');
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);
  return visible;
}

/** Service-worker lifecycle (offline ready, update available) and the offline banner. */
export function PwaStatus() {
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const showOffline = useOfflineBanner();

  useEffect(() => {
    if (offlineReady) showToast('Застосунок доступний без інтернету');
  }, [offlineReady]);

  useEffect(() => {
    if (!needRefresh) return;
    showToast('Доступна нова версія', {
      persistent: true,
      action: {
        label: 'Оновити',
        onAction: () => {
          void updateServiceWorker(true);
        },
      },
    });
  }, [needRefresh, updateServiceWorker]);

  if (!showOffline) return null;
  return (
    <p className={styles.offline} role="status">
      Офлайн — усе збережене працює
    </p>
  );
}
