import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icon/Icon';
import styles from './Popover.module.css';

const PANEL_WIDTH = 320;
const VIEWPORT_MARGIN = 8;

interface PopoverProps {
  /** Content of the inline trigger button. */
  trigger: ReactNode;
  triggerClassName?: string;
  /** Accessible name of the opened panel. */
  label: string;
  children: ReactNode;
}

/**
 * Inline trigger with a floating panel (bottom sheet below 768 px). Opens on click, Enter or
 * Space; closes on Escape, outside click or the close button and returns focus to the trigger.
 */
export function Popover({ trigger, triggerClassName, label, children }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const anchorTopRef = useRef(0);
  const panelId = useId();

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const toggle = () => {
    if (open) {
      close(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      anchorTopRef.current = rect.top;
      const width = Math.min(PANEL_WIDTH, window.innerWidth - 2 * VIEWPORT_MARGIN);
      const left = Math.max(
        VIEWPORT_MARGIN,
        Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN),
      );
      setPosition({ top: rect.bottom + VIEWPORT_MARGIN, left });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close(true);
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        close(false);
      }
    };
    const onScroll = () => {
      const anchorMoved = triggerRef.current?.getBoundingClientRect().top !== anchorTopRef.current;
      if (anchorMoved && window.matchMedia('(min-width: 768px)').matches) close(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [open, close]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
      >
        {trigger}
      </button>
      {open &&
        createPortal(
          <>
            <div className={styles.overlay} aria-hidden="true" />
            <div
              ref={panelRef}
              id={panelId}
              role="dialog"
              aria-label={label}
              tabIndex={-1}
              className={styles.panel}
              style={{
                ['--popover-top' as string]: `${String(position.top)}px`,
                ['--popover-left' as string]: `${String(position.left)}px`,
              }}
            >
              <span className={styles.handle} aria-hidden="true" />
              <button
                type="button"
                className={styles.close}
                aria-label="Закрити"
                onClick={() => {
                  close(true);
                }}
              >
                <Icon name="close" size={20} />
              </button>
              {children}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
