import type { ReactNode } from 'react';
import { Icon } from '../Icon/Icon';
import { ProgressBar } from '../ProgressBar/ProgressBar';
import styles from './Quiz.module.css';

/** Header of a focus-mode session: exit, progress and a context slot (counter or timer). */
export function FocusHeader({
  title,
  progress,
  progressLabel,
  onExit,
  exitLabel = 'Вийти',
  children,
}: {
  title: string;
  /** 0..100 */
  progress: number;
  progressLabel: string;
  onExit: () => void;
  exitLabel?: string;
  children?: ReactNode;
}) {
  return (
    <header className={styles.focusHeader}>
      <button type="button" className={styles.iconButton} aria-label={exitLabel} onClick={onExit}>
        <Icon name="close" />
      </button>
      <div className={styles.focusProgress}>
        <h1 className={styles.focusTitle}>{title}</h1>
        <ProgressBar value={progress} label={progressLabel} />
      </div>
      <div className={styles.focusContext}>{children}</div>
    </header>
  );
}
