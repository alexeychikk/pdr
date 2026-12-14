import { Link } from 'react-router';
import { refHref } from '../../app/paths';
import { parseRef, type Ref } from '../../content/schema/refs';
import styles from './RuleLinks.module.css';

/** Chips linking the rule points and sections among `refs` («п. 8.7», «розділ 8»). */
export function RuleLinks({ refs }: { refs: readonly Ref[] }) {
  const rules = refs.filter((ref) => ['p', 'sec'].includes(parseRef(ref).kind));
  if (rules.length === 0) return null;
  return (
    <p className={styles.chips}>
      {rules.map((ref) => {
        const { kind, id } = parseRef(ref);
        return (
          <Link key={ref} to={refHref(ref)} className={styles.chip}>
            {kind === 'sec' ? `розділ ${id}` : `п. ${id}`}
          </Link>
        );
      })}
    </p>
  );
}
