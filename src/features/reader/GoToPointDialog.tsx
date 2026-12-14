import { useId, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Modal } from '../../components/Modal/Modal';
import { resolvePointId } from './readerData';
import styles from './reader.module.css';

interface GoToPointDialogProps {
  sectionNumber: number;
  pointIds: readonly string[];
  onGo: (pointId: string) => void;
  onClose: () => void;
}

/** Asks for a point number of the current section and hands the resolved id to `onGo`. */
export function GoToPointDialog({ sectionNumber, pointIds, onGo, onClose }: GoToPointDialogProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const formId = useId();
  const inputId = useId();
  const errorId = useId();
  const first = pointIds[0];
  const last = pointIds.at(-1);

  return (
    <Modal
      title="Перейти до пункту"
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            Скасувати
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            Перейти
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className={styles.goToForm}
        onSubmit={(event) => {
          event.preventDefault();
          const pointId = resolvePointId(value, sectionNumber, pointIds);
          if (pointId) onGo(pointId);
          else setError(`У розділі ${String(sectionNumber)} немає пункту «${value.trim()}».`);
        }}
      >
        <label htmlFor={inputId}>Номер пункту</label>
        {first && last && (
          <p className={styles.meta}>
            Пункти розділу: {first}–{last}
          </p>
        )}
        <input
          id={inputId}
          className={styles.searchInput}
          value={value}
          inputMode="decimal"
          autoComplete="off"
          placeholder={first}
          aria-invalid={error !== undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setError(undefined);
          }}
        />
        {error && (
          <p id={errorId} className={styles.fieldError} role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
