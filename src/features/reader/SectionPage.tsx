import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Link,
  useLoaderData,
  useLocation,
  useNavigate,
  type LoaderFunctionArgs,
} from 'react-router';
import { paths } from '../../app/paths';
import { Button } from '../../components/Button/Button';
import { ExternalLink } from '../../components/ContentLink/ContentLink';
import { Icon } from '../../components/Icon/Icon';
import { RichText } from '../../components/RichText/RichText';
import { course, loadSection, sectionNumbers } from '../../content/load';
import { useProgress, useProgressStore } from '../../progress/store';
import { loadSectionSummaries, loadSectionTopicTests, pointAnchorId } from './readerData';
import styles from './reader.module.css';
import { GoToPointDialog } from './GoToPointDialog';
import { ReaderMenu } from './ReaderMenu';
import { setLastReadPoint, useReaderTextSize } from './readerPreferences';
import { RulePointView } from './RulePointView';
import { useAnchorHighlight } from '../../components/AnchorHighlight/useAnchorHighlight';
import { useCurrentPoint } from './useCurrentPoint';

export async function loader({ params }: LoaderFunctionArgs) {
  const number = Number(params.section);
  const section = Number.isInteger(number) ? await loadSection(number) : undefined;
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router renders thrown responses as 404
  if (!section) throw new Response('Not found', { status: 404 });
  const [summaries, topicTests] = await Promise.all([
    loadSectionSummaries(),
    loadSectionTopicTests(number),
  ]);
  const index = sectionNumbers.indexOf(number);
  const neighbour = (offset: number) =>
    summaries.find((summary) => summary.number === sectionNumbers[index + offset]);
  return { section, topicTests, previous: neighbour(-1), next: neighbour(1) };
}

export function SectionPage() {
  const { section, topicTests, previous, next } = useLoaderData<typeof loader>();
  const highlighted = useAnchorHighlight(section);
  const read = useProgress(
    (progress) => progress.readSections[String(section.number)] !== undefined,
  );
  const setSectionRead = useProgressStore((state) => state.setSectionRead);
  const modules = course.modules.filter((module) =>
    module.covers.sections.includes(section.number),
  );
  const textSize = useReaderTextSize();
  const pointIds = useMemo(() => section.points.map((point) => point.id), [section]);
  const currentPoint = useCurrentPoint(pointIds);
  const [goToOpen, setGoToOpen] = useState(false);
  const navigate = useNavigate();
  const { hash } = useLocation();

  useEffect(() => {
    if (currentPoint) setLastReadPoint(currentPoint);
  }, [currentPoint]);

  const closeGoTo = useCallback(() => {
    setGoToOpen(false);
  }, []);

  const goToPoint = (pointId: string) => {
    setGoToOpen(false);
    const anchor = pointAnchorId(pointId);
    if (decodeURIComponent(hash.slice(1)) === anchor) {
      document.getElementById(anchor)?.scrollIntoView({ block: 'start' });
    } else {
      void navigate(paths.rulePoint(pointId), { preventScrollReset: true });
    }
  };

  return (
    <div className={styles.sectionLayout}>
      <article className={styles.sectionPage} data-text-size={textSize}>
        <header className={styles.sectionHeader}>
          <div className={styles.sectionHeaderBar}>
            <Link to={paths.rules()} className={styles.back}>
              <Icon name="back" size={20} /> Зміст правил
            </Link>
            <ReaderMenu
              onGoToPoint={() => {
                setGoToOpen(true);
              }}
            />
          </div>
          <p className={styles.overline}>
            Розділ {section.number}
            {read && <span className={styles.readBadge}> · Прочитано ✓</span>}
          </p>
          <h1>
            {section.number}. {section.title}
          </h1>
          {modules.length > 0 && (
            <p className={styles.meta}>
              Уроки за розділом:{' '}
              {modules.map((module, index) => (
                <span key={module.id}>
                  {index > 0 && ', '}
                  <Link to={paths.module(module.id)}>{module.title}</Link>
                </span>
              ))}
            </p>
          )}
          {section.kind === 'signs' && (
            <p className={styles.meta}>
              Зображення й описи всіх знаків — у <Link to={paths.signs()}>каталозі знаків</Link>.
            </p>
          )}
          {section.kind === 'markings' && (
            <p className={styles.meta}>
              Зображення всіх ліній — у <Link to={paths.markings()}>каталозі розмітки</Link>.
            </p>
          )}
        </header>
        {section.intro.map((paragraph, index) => (
          <RichText key={index} text={paragraph} className={styles.intro} />
        ))}
        {section.points.map((point) => (
          <RulePointView
            key={point.id}
            point={point}
            highlighted={highlighted === pointAnchorId(point.id)}
          />
        ))}
        <footer className={styles.sectionFooter}>
          <Button
            variant={read ? 'secondary' : 'primary'}
            aria-pressed={read}
            onClick={() => {
              setSectionRead(section.number, !read);
            }}
          >
            {read ? 'Прочитано ✓ — зняти позначку' : 'Позначити розділ прочитаним'}
          </Button>
          <p className={styles.meta}>
            Джерело: <ExternalLink href={section.sourceUrl}>pdr.infotech.gov.ua</ExternalLink>
          </p>
          {topicTests.map((test) => (
            <Link
              key={test.moduleId}
              to={paths.moduleTest(test.moduleId)}
              className={styles.selfCheck}
            >
              {topicTests.length === 1
                ? 'Перевірте себе: тест за темою'
                : `Перевірте себе: тест «${test.title}»`}
              <span aria-hidden="true"> ▸</span>
            </Link>
          ))}
          <nav className={styles.pager} aria-label="Сусідні розділи">
            {previous ? (
              <Link to={paths.section(previous.number)} className={styles.pagerLink}>
                <Icon name="chevronLeft" size={20} />
                <span>
                  {previous.number}. {previous.title}
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                to={paths.section(next.number)}
                className={`${styles.pagerLink} ${styles.pagerNext}`}
              >
                <span>
                  {next.number}. {next.title}
                </span>
                <Icon name="chevronRight" size={20} />
              </Link>
            )}
          </nav>
        </footer>
      </article>
      <nav className={styles.pointToc} aria-label="Пункти розділу">
        <p className={styles.pointTocTitle}>Зміст розділу</p>
        <ol>
          {section.points.map((point) => (
            <li key={point.id}>
              <Link
                to={paths.rulePoint(point.id)}
                preventScrollReset
                aria-current={point.id === currentPoint ? 'location' : undefined}
              >
                {point.id}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      {goToOpen && (
        <GoToPointDialog
          sectionNumber={section.number}
          pointIds={pointIds}
          onGo={goToPoint}
          onClose={closeGoTo}
        />
      )}
    </div>
  );
}

export { SectionPage as Component };
