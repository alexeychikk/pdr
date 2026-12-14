import { useEffect } from 'react';
import { showToast } from '../../components/Toast/toastStore';
import { useProgressStore } from '../../progress/store';

/** Tells the learner once when stored progress was unreadable and had to be set aside. */
export function ProgressNotices() {
  const corruptBackupKey = useProgressStore((state) => state.corruptBackupKey);
  const dismiss = useProgressStore((state) => state.dismissCorruptNotice);
  useEffect(() => {
    if (!corruptBackupKey) return;
    showToast('Не вдалося прочитати збережений прогрес — почато заново, стару копію збережено.', {
      persistent: true,
    });
    dismiss();
  }, [corruptBackupKey, dismiss]);
  return null;
}
