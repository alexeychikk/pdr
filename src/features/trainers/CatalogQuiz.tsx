import { useCallback } from 'react';
import { Link } from 'react-router';
import { RichText } from '../../components/RichText/RichText';
import { mediaUrl } from '../../content/load';
import type { Ref } from '../../content/schema';
import { useCatalogText } from '../../content/useCatalogText';
import { useProgressStore } from '../../progress/store';
import {
  buildCatalogQuestion,
  catalogEntries,
  catalogGroups,
  pickTargets,
  reviewPriority,
  type CatalogEntry,
  type CatalogKind,
  type CatalogQuizMode,
} from './catalogQuiz';
import { CATALOG_NOUN } from './catalogTrainers';
import { ROUNDS_PER_SESSION, useDrillSession } from './drillSession';
import { ChoiceList, FeedbackPanel, QuizFrame, QuizSummary } from './quiz';
import styles from './trainers.module.css';

const MODE_TITLE: Record<CatalogKind, Record<CatalogQuizMode, string>> = {
  sign: { meaning: 'Що означає знак', find: 'Знайдіть знак', group: 'Група знака' },
  mark: { meaning: 'Що означає розмітка', find: 'Знайдіть розмітку', group: 'Вид розмітки' },
};

function entryLabel(entry: CatalogEntry): string {
  return `${entry.id} «${entry.name}»`;
}

function EntryText({ entryRef }: { entryRef: Ref }) {
  const text = useCatalogText(entryRef);
  return text ? <RichText text={text.explanation ?? text.description} /> : null;
}

export function CatalogQuiz({
  kind,
  mode,
  group: requestedGroup,
}: {
  kind: CatalogKind;
  mode: CatalogQuizMode;
  group?: string | undefined;
}) {
  const group = catalogGroups(kind).some((item) => item.id === requestedGroup)
    ? requestedGroup
    : undefined;
  const createRounds = useCallback(() => {
    const pool = catalogEntries(kind);
    const groups = catalogGroups(kind);
    const scope = group ? pool.filter((entry) => entry.group === group) : pool;
    const priority = reviewPriority(useProgressStore.getState().progress.srs, new Date());
    return pickTargets(scope, ROUNDS_PER_SESSION, (entry) => priority(entry.ref)).map((target) =>
      buildCatalogQuestion(mode, target, pool, groups),
    );
  }, [kind, mode, group]);
  const session = useDrillSession(createRounds);
  const noun = CATALOG_NOUN[kind];
  const groupTitle = group
    ? catalogGroups(kind).find((item) => item.id === group)?.title
    : undefined;
  const title = `${MODE_TITLE[kind][mode]}${groupTitle ? ` · ${groupTitle}` : ''}`;
  const backTo = noun.list(group);

  if (session.finished || !session.round) {
    return (
      <QuizSummary
        correct={session.correctCount}
        total={session.total}
        onRestart={session.restart}
        backTo={backTo}
        backLabel={`До розділу «${noun.title}»`}
      />
    );
  }

  const question = session.round;
  const { target } = question;
  const image = mediaUrl(target.image);
  const checked = session.result !== undefined;
  const correctOption = question.options.find((option) => option.id === question.correct);
  const isImageGrid = mode === 'find';

  return (
    <QuizFrame title={title} backTo={backTo} index={session.index} total={session.total}>
      {!isImageGrid && image && (
        <img src={image} alt={`${noun.one} для впізнавання`} className={styles.quizImage} />
      )}
      <p className={styles.prompt}>
        {mode === 'meaning' &&
          (kind === 'sign' ? 'Що означає цей знак?' : 'Що означає ця розмітка?')}
        {mode === 'find' && `Знайдіть: «${target.name}»`}
        {mode === 'group' &&
          (kind === 'sign' ? 'До якої групи належить знак?' : 'Яка це розмітка?')}
      </p>
      <ChoiceList
        key={session.index}
        legend="Варіанти відповіді"
        columns={isImageGrid ? 3 : 1}
        correct={question.correct}
        checked={checked}
        onCheck={(id) => {
          session.answer(target.ref, id === question.correct);
        }}
        options={question.options.map((option, position) => {
          if (!isImageGrid || !option.entry)
            return { id: option.id, label: option.label, text: option.label };
          const url = mediaUrl(option.entry.image);
          return {
            id: option.id,
            text: option.label,
            label: (
              <span className={styles.imageOption}>
                {url && <img src={url} alt={`Варіант ${String(position + 1)}`} />}
                {checked && <span className={styles.tileName}>{entryLabel(option.entry)}</span>}
              </span>
            ),
          };
        })}
      />
      {checked && (
        <FeedbackPanel
          correct={session.result === true}
          correctAnswer={mode === 'group' ? correctOption?.label : entryLabel(target)}
          onNext={session.next}
        >
          <div className={styles.explanation}>
            <p className={styles.answerTitle}>{entryLabel(target)}</p>
            <EntryText entryRef={target.ref} />
            <Link to={noun.detail(target.id)} className={styles.textLink}>
              Детальніше
            </Link>
          </div>
        </FeedbackPanel>
      )}
    </QuizFrame>
  );
}
