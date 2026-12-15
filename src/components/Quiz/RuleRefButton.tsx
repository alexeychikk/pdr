import { useState } from 'react';
import { paths } from '../../app/paths';
import { loadSection } from '../../content/load';
import type { RulePoint } from '../../content/schema';
import { ButtonLink, Button } from '../Button/Button';
import { NewTabNote } from '../ContentLink/ContentLink';
import { useContentLinkProps } from '../ContentLink/linkTarget';
import { Modal } from '../Modal/Modal';
import { RichText } from '../RichText/RichText';
import { RuleImages, RuleNote } from '../RulePoint/RulePointParts';
import styles from './Quiz.module.css';

async function findPoint(pointId: string): Promise<RulePoint | undefined> {
  const section = await loadSection(Number(pointId.split('.')[0]));
  const points = section?.points ?? [];
  let id = pointId;
  for (;;) {
    const point = points.find((candidate) => candidate.id === id);
    if (point || !id.includes('.', id.indexOf('.') + 1)) return point;
    id = id.slice(0, id.lastIndexOf('.'));
  }
}

/**
 * «п. 10.3» link that opens the point text in a dialog, so a learner can read the rule without
 * leaving a lesson, test or exam; «Відкрити в правилах» goes to the reader.
 */
export function RuleRefButton({ pointId }: { pointId: string }) {
  const [open, setOpen] = useState(false);
  const [point, setPoint] = useState<RulePoint | null>();
  const linkProps = useContentLinkProps();
  return (
    <>
      <button
        type="button"
        className={styles.ruleRef}
        onClick={() => {
          setOpen(true);
          if (point === undefined) {
            void findPoint(pointId).then((found) => {
              setPoint(found ?? null);
            });
          }
        }}
      >
        п.&nbsp;{pointId}
      </button>
      {open && (
        <Modal
          title={`Пункт ${pointId}`}
          onClose={() => {
            setOpen(false);
          }}
          actions={
            <>
              <ButtonLink variant="secondary" to={paths.rulePoint(pointId)} {...linkProps}>
                Відкрити в правилах
                {linkProps.target && <NewTabNote />}
              </ButtonLink>
              <Button
                variant="primary"
                onClick={() => {
                  setOpen(false);
                }}
              >
                Закрити
              </Button>
            </>
          }
        >
          {point === undefined ? (
            <p>Завантаження…</p>
          ) : point === null ? (
            <p>Текст пункту не знайдено.</p>
          ) : (
            <div className={styles.pointText}>
              <RichText text={point.text} plainRefs />
              <RuleImages images={point.images} pointId={point.id} />
              {point.items && (
                <ul>
                  {point.items.map((item) => (
                    <li key={item.label}>
                      {item.label}) <RichText text={item.text} inline plainRefs />
                      <RuleImages images={item.images} pointId={point.id} />
                      {item.note && <RuleNote note={item.note} plainRefs />}
                    </li>
                  ))}
                </ul>
              )}
              {point.tail && <RichText text={point.tail} plainRefs />}
              {point.note && <RuleNote note={point.note} plainRefs />}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
