import { useEffect } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './Toaster.module.css';
import { TOAST_DURATION_MS, useToastStore } from './toastStore';

export function Toaster() {
  const toast = useToastStore((state) => state.toast);
  const dismiss = useToastStore((state) => state.dismiss);

  useEffect(() => {
    if (!toast || toast.persistent) return;
    const timer = setTimeout(() => {
      dismiss(toast.id);
    }, TOAST_DURATION_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast, dismiss]);

  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toast && (
        <div
          className={`${styles.toast} ${toast.action || toast.persistent ? styles.interactive : ''}`}
          key={toast.id}
        >
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                toast.action?.onAction();
                dismiss(toast.id);
              }}
            >
              {toast.action.label}
            </button>
          )}
          {toast.persistent && (
            <button
              type="button"
              className={styles.action}
              aria-label="Закрити повідомлення"
              onClick={() => {
                dismiss(toast.id);
              }}
            >
              <Icon name="close" size={20} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
