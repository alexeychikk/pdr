import { Fragment, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { refHref } from '../../app/paths';
import { glossary } from '../../content/load';
import { parseRichText, type RichTextInline } from '../../content/richText';
import { parseRef } from '../../content/schema';
import { createGlossaryMatcher, splitByTerms } from './glossaryMatcher';
import { CatalogRef, GlossaryTermRef } from './RefPopovers';
import styles from './RichText.module.css';

let sharedMatcher: ReturnType<typeof createGlossaryMatcher> | undefined;
function getMatcher() {
  sharedMatcher ??= createGlossaryMatcher(glossary.terms);
  return sharedMatcher;
}

export interface RichTextProps {
  text: string;
  /**
   * Glossary terms already highlighted in the surrounding block. When given, the first new
   * occurrence of each glossary term in plain text becomes a definition popover.
   */
  highlightTerms?: Set<string>;
  /** Render refs as plain links (no popovers), e.g. inside a popover. */
  plainRefs?: boolean;
  /** Render as inline content without paragraph wrappers. */
  inline?: boolean;
  className?: string;
}

/** Renders content rich text: paragraphs, `**bold**` and typed refs. */
export function RichText({
  text,
  highlightTerms,
  plainRefs = false,
  inline = false,
  className,
}: RichTextProps) {
  const paragraphs = useMemo(() => parseRichText(text), [text]);
  const renderLines = (lines: RichTextInline[][]) =>
    lines.map((tokens, lineIndex) => (
      <Fragment key={lineIndex}>
        {lineIndex > 0 && <br />}
        {tokens.map((token, tokenIndex) => (
          <Fragment key={tokenIndex}>{renderInline(token, highlightTerms, plainRefs)}</Fragment>
        ))}
      </Fragment>
    ));

  if (inline) {
    return (
      <span className={className}>
        {paragraphs.map((lines, index) => (
          <Fragment key={index}>
            {index > 0 && ' '}
            {renderLines(lines)}
          </Fragment>
        ))}
      </span>
    );
  }
  return (
    <div className={[styles.richText, className].filter(Boolean).join(' ')}>
      {paragraphs.map((lines, index) => (
        <p key={index}>{renderLines(lines)}</p>
      ))}
    </div>
  );
}

function renderInline(
  token: RichTextInline,
  highlightTerms: Set<string> | undefined,
  plainRefs: boolean,
): ReactNode {
  switch (token.type) {
    case 'strong':
      return <strong>{token.text}</strong>;
    case 'text':
      return highlightTerms ? renderTerms(token.text, highlightTerms) : token.text;
    case 'ref': {
      const { kind, id } = parseRef(token.ref);
      if (!plainRefs && (kind === 'sign' || kind === 'mark')) {
        return <CatalogRef kind={kind} id={id} label={token.text} />;
      }
      if (!plainRefs && kind === 'term') {
        return <GlossaryTermRef termId={id} label={token.text} />;
      }
      return (
        <Link to={refHref(token.ref)} className={styles.ref}>
          {token.text}
        </Link>
      );
    }
  }
}

function renderTerms(text: string, seen: Set<string>): ReactNode {
  return splitByTerms(text, getMatcher(), seen).map((segment, index) =>
    segment.termId ? (
      <GlossaryTermRef key={index} termId={segment.termId} label={segment.text} />
    ) : (
      <Fragment key={index}>{segment.text}</Fragment>
    ),
  );
}
