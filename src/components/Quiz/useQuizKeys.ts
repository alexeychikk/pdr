import { useEffect, useRef } from 'react';

export interface QuizKeyHandlers {
  /** Enter: the primary action of the dock («Перевірити», «Далі»). */
  onPrimary?: () => void;
  /** Digits 1–9 (0-based index). */
  onNumber?: (index: number) => void;
  /** Escape: leave the session. */
  onEscape?: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) &&
    !(target instanceof HTMLInputElement && ['radio', 'checkbox'].includes(target.type))
  );
}

function isNativeActivator(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && ['BUTTON', 'A', 'SUMMARY'].includes(target.tagName);
}

/**
 * Keyboard shortcuts of learning sessions: Enter, 1–9, Y/N (= 1/2) and Escape. Ignored while
 * typing, inside an open dialog, or when the focused control handles the key itself.
 */
export function useQuizKeys(handlers: QuizKeyHandlers) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const { onPrimary, onNumber, onEscape } = ref.current;
      if (event.key === 'Enter') {
        if (isNativeActivator(event.target) || !onPrimary) return;
        event.preventDefault();
        onPrimary();
      } else if (event.key === 'Escape' && onEscape) {
        event.preventDefault();
        onEscape();
      } else if (onNumber && /^[1-9]$/.test(event.key)) {
        event.preventDefault();
        onNumber(Number(event.key) - 1);
      } else if (onNumber && (event.key === 'y' || event.key === 'n')) {
        event.preventDefault();
        onNumber(event.key === 'y' ? 0 : 1);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);
}
