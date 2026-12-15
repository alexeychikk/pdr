import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../Icon/Icon';
import styles from './ContentLink.module.css';
import { NEW_TAB_PROPS, useNewTabLinks } from './linkTarget';

/** Visible new-tab icon plus «(відкривається в новій вкладці)» for screen readers. */
export function NewTabNote() {
  return (
    <>
      {' '}
      <span className={styles.icon}>
        <Icon name="external" size={14} />
      </span>
      <span className={styles.visuallyHidden}>(відкривається в новій вкладці)</span>
    </>
  );
}

/**
 * In-app link from content (rule points, signs, markings, terms). Opens in a new tab on
 * focus-mode screens, so a lesson, test or exam stays where it was.
 */
export function ContentLink({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  const newTab = useNewTabLinks();
  return (
    <Link to={to} className={className} {...(newTab ? NEW_TAB_PROPS : {})}>
      {children}
      {newTab && <NewTabNote />}
    </Link>
  );
}

/** Link to another site: always a new tab. */
export function ExternalLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} className={className} {...NEW_TAB_PROPS}>
      {children}
      <NewTabNote />
    </a>
  );
}
