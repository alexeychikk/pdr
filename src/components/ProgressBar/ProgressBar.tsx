import styles from './ProgressBar.module.css';

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={label}
    >
      <div
        className={`${styles.fill} ${clamped === 100 ? styles.done : ''}`}
        style={{ width: `${String(clamped)}%` }}
      />
    </div>
  );
}
