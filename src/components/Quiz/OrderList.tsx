import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { RichText } from '../RichText/RichText';
import { moveItem } from './grading';
import styles from './Quiz.module.css';

interface OrderItem {
  id: string;
  text: string;
}

interface OrderListProps {
  /** Items in the correct order. */
  items: readonly OrderItem[];
  /** Item ids in the learner's current order. */
  order: readonly string[];
  onChange: (order: string[]) => void;
  disabled: boolean;
  revealed: boolean;
  labelledBy: string;
}

/**
 * Reorderable list: drag by the handle (pointer or touch), pick up with Space on the handle and
 * move with ↑↓, or use the ▲▼ buttons. Moves are announced to screen readers.
 */
export function OrderList({
  items,
  order,
  onChange,
  disabled,
  revealed,
  labelledBy,
}: OrderListProps) {
  const [grabbed, setGrabbed] = useState<string>();
  const [dragging, setDragging] = useState<string>();
  const [announcement, setAnnouncement] = useState('');
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const handleRefs = useRef(new Map<string, HTMLButtonElement>());
  const byId = new Map(items.map((item) => [item.id, item]));
  const correctIndex = new Map(items.map((item, index) => [item.id, index]));
  const total = order.length;

  const move = (id: string, to: number, focusHandle = true) => {
    const from = order.indexOf(id);
    if (from === to || to < 0 || to >= total) return;
    onChange(moveItem(order, from, to));
    setAnnouncement(
      `${byId.get(id)?.text ?? ''}: перенесено на позицію ${String(to + 1)} з ${String(total)}`,
    );
    if (focusHandle) {
      requestAnimationFrame(() => handleRefs.current.get(id)?.focus());
    }
  };

  const onPointerMove = (event: ReactPointerEvent, id: string) => {
    if (dragging !== id) return;
    const from = order.indexOf(id);
    const target = order.findIndex((other) => {
      const rect = rowRefs.current.get(other)?.getBoundingClientRect();
      return rect !== undefined && event.clientY >= rect.top && event.clientY <= rect.bottom;
    });
    if (target >= 0 && target !== from) move(id, target, false);
  };

  return (
    <>
      <ol aria-labelledby={labelledBy} className={styles.orderList}>
        {order.map((id, index) => {
          const item = byId.get(id);
          if (!item) return null;
          const right = correctIndex.get(id) === index;
          const stateClass = revealed ? (right ? styles.correct : styles.wrong) : '';
          return (
            <li
              key={id}
              ref={(element) => {
                if (element) rowRefs.current.set(id, element);
                else rowRefs.current.delete(id);
              }}
              className={[
                styles.orderItem,
                stateClass,
                dragging === id || grabbed === id ? styles.orderItemLifted : '',
              ].join(' ')}
            >
              <button
                type="button"
                ref={(element) => {
                  if (element) handleRefs.current.set(id, element);
                  else handleRefs.current.delete(id);
                }}
                className={styles.orderHandle}
                disabled={disabled}
                aria-pressed={grabbed === id}
                aria-label={`${item.text}. Позиція ${String(index + 1)} з ${String(total)}. ${
                  grabbed === id
                    ? 'Узято: ↑↓ — перемістити, пробіл — покласти'
                    : 'Пробіл — узяти для перенесення'
                }`}
                onKeyDown={(event) => {
                  if (event.key === ' ' || event.key === 'Enter') {
                    event.preventDefault();
                    event.stopPropagation();
                    setGrabbed(grabbed === id ? undefined : id);
                  } else if (
                    grabbed === id &&
                    (event.key === 'ArrowUp' || event.key === 'ArrowDown')
                  ) {
                    event.preventDefault();
                    move(id, index + (event.key === 'ArrowUp' ? -1 : 1));
                  } else if (event.key === 'Escape' && grabbed === id) {
                    event.preventDefault();
                    event.stopPropagation();
                    setGrabbed(undefined);
                  }
                }}
                onBlur={() => {
                  if (grabbed === id) setGrabbed(undefined);
                }}
                onPointerDown={(event) => {
                  if (disabled) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDragging(id);
                }}
                onPointerMove={(event) => {
                  onPointerMove(event, id);
                }}
                onPointerUp={() => {
                  setDragging(undefined);
                }}
                onPointerCancel={() => {
                  setDragging(undefined);
                }}
              >
                <span aria-hidden="true">⋮⋮</span>
              </button>
              <span className={styles.orderText}>
                {revealed && (
                  <span className={styles.optionStatus}>
                    {right
                      ? '✓ На своєму місці'
                      : `✕ Має бути на позиції ${String((correctIndex.get(id) ?? 0) + 1)}`}
                  </span>
                )}
                <RichText text={item.text} inline plainRefs />
              </span>
              {!disabled && (
                <span className={styles.orderButtons}>
                  <button
                    type="button"
                    className={styles.orderMove}
                    aria-label={`Вище: ${item.text}`}
                    disabled={index === 0}
                    onClick={() => {
                      move(id, index - 1, false);
                    }}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className={styles.orderMove}
                    aria-label={`Нижче: ${item.text}`}
                    disabled={index === total - 1}
                    onClick={() => {
                      move(id, index + 1, false);
                    }}
                  >
                    ▼
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className={styles.visuallyHidden} aria-live="assertive">
        {announcement}
      </p>
    </>
  );
}
