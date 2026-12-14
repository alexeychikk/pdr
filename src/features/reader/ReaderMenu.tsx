import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../../components/Icon/Icon';
import {
  setReaderTextSize,
  stepTextSize,
  TEXT_SIZES,
  type TextSize,
  useReaderTextSize,
} from './readerPreferences';
import styles from './reader.module.css';

const MIN_SIZE = TEXT_SIZES[0];
const MAX_SIZE = TEXT_SIZES[TEXT_SIZES.length - 1];

function SizeButton({
  size,
  direction,
  label,
  children,
}: {
  size: TextSize;
  direction: 1 | -1;
  label: string;
  children: string;
}) {
  const atLimit = size === (direction === 1 ? MAX_SIZE : MIN_SIZE);
  return (
    <button
      type="button"
      className={styles.sizeButton}
      aria-label={label}
      aria-disabled={atLimit}
      onClick={() => {
        if (!atLimit) setReaderTextSize(stepTextSize(size, direction));
      }}
    >
      {children}
    </button>
  );
}

/** The `⋯` menu in the section header: reader text size and «go to point». */
export function ReaderMenu({ onGoToPoint }: { onGoToPoint: () => void }) {
  const [open, setOpen] = useState(false);
  const size = useReaderTextSize();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const sizeLabelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={styles.readerMenu}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.pointAction}
        aria-label="Параметри читання"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <Icon name="more" />
      </button>
      {open && (
        <div
          id={panelId}
          className={styles.readerMenuPanel}
          role="group"
          aria-label="Параметри читання"
        >
          <div className={styles.readerMenuRow} role="group" aria-labelledby={sizeLabelId}>
            <span id={sizeLabelId}>Розмір тексту</span>
            <span className={styles.sizeControls}>
              <SizeButton size={size} direction={-1} label="Зменшити текст">
                A−
              </SizeButton>
              <output className={styles.sizeValue} aria-live="polite">
                {size} px
              </output>
              <SizeButton size={size} direction={1} label="Збільшити текст">
                A+
              </SizeButton>
            </span>
          </div>
          <button
            type="button"
            className={styles.readerMenuItem}
            onClick={() => {
              setOpen(false);
              onGoToPoint();
            }}
          >
            Перейти до пункту…
          </button>
        </div>
      )}
    </div>
  );
}
