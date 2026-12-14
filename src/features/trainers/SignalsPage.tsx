import type { ReactNode } from 'react';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { RichText } from '../../components/RichText/RichText';
import { mediaUrl, regulator } from '../../content/load';
import { useAnchorHighlight } from '../../components/AnchorHighlight/useAnchorHighlight';
import { lightCategories, VERDICT_LABEL, verdictOf } from './signals';
import { RuleLinks } from './TrainerParts';
import styles from './trainers.module.css';

export function SignalEntry({
  anchor,
  name,
  image,
  status,
  meaning,
  children,
  highlighted,
}: {
  highlighted: boolean;
  anchor: string;
  name: string;
  image: string;
  status?: string;
  meaning: string;
  children?: ReactNode;
}) {
  const url = mediaUrl(image);
  return (
    <li id={anchor} className={styles.signalEntry} data-highlighted={highlighted}>
      {url && <img src={url} alt="" className={styles.signalThumb} loading="lazy" />}
      <div>
        <h3 className={styles.signalName}>{name}</h3>
        {status && <p className={styles.meta}>{status}</p>}
        <RichText text={meaning} />
        {children}
      </div>
    </li>
  );
}

/** Reference of every traffic-light and regulator signal (section 8), with links to the trainers. */
export function SignalsPage() {
  const highlighted = useAnchorHighlight(true);
  return (
    <section className={styles.page}>
      <h1>Світлофор і регулювальник</h1>
      <div className={styles.actions}>
        <ButtonLink variant="primary" to={paths.trainer('traffic-light')}>
          Тренажер світлофора
        </ButtonLink>
        <ButtonLink variant="secondary" to={paths.trainer('regulator')}>
          Тренажер регулювальника
        </ButtonLink>
      </div>
      <h2>Сигнали світлофора</h2>
      {lightCategories().map((category) => (
        <section key={category.id} aria-label={category.label}>
          <h3 className={styles.overline}>{category.label}</h3>
          <ul className={styles.signalList}>
            {category.signals.map((signal) => (
              <SignalEntry
                key={signal.id}
                anchor={`light-${signal.id}`}
                highlighted={highlighted === `light-${signal.id}`}
                name={signal.name}
                image={signal.image}
                status={VERDICT_LABEL[verdictOf(signal)]}
                meaning={signal.meaning}
              >
                <RuleLinks refs={signal.rules} />
              </SignalEntry>
            ))}
          </ul>
        </section>
      ))}
      <h2>Сигнали регулювальника</h2>
      <ul className={styles.signalList}>
        {regulator.signals.map((signal) => (
          <SignalEntry
            key={signal.id}
            anchor={`reg-${signal.id}`}
            highlighted={highlighted === `reg-${signal.id}`}
            name={signal.name}
            image={signal.image}
            meaning={signal.meaning}
          >
            <RuleLinks refs={signal.rules} />
          </SignalEntry>
        ))}
      </ul>
    </section>
  );
}

export { SignalsPage as Component };
