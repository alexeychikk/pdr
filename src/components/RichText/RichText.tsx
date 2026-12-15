import { Fragment, useMemo, type ReactNode } from 'react';
import { refHref } from '../../app/paths';
import { parseRichText, type RichTextInline } from '../../content/richText';
import { parseRef } from '../../content/schema/refs';
import { ContentLink } from '../ContentLink/ContentLink';
import { splitByTerms } from './glossaryMatcher';
import { CatalogRef, GlossaryTermRef } from './RefPopovers';
import styles from './RichText.module.css';
import { glossaryMatcher } from './termHighlights';

export interface RichTextProps {
  text: string;
  /**
   * Glossary term ids to underline in this text: the first occurrence of each becomes a definition
   * popover. Compute them for a whole block with `planTermHighlights`.
   */
  highlightTerms?: ReadonlySet<string>;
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
  const termsSeen = new Set<string>();
  const renderLines = (lines: RichTextInline[][]) =>
    lines.map((tokens, lineIndex) => (
      <Fragment key={lineIndex}>
        {lineIndex > 0 && <br />}
        {tokens.map((token, tokenIndex) => (
          <Fragment key={tokenIndex}>
            {renderInline(token, highlightTerms, termsSeen, plainRefs)}
          </Fragment>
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
  highlightTerms: ReadonlySet<string> | undefined,
  termsSeen: Set<string>,
  plainRefs: boolean,
): ReactNode {
  switch (token.type) {
    case 'strong':
      return <strong>{token.text}</strong>;
    case 'text':
      return highlightTerms?.size ? renderTerms(token.text, highlightTerms, termsSeen) : token.text;
    case 'ref': {
      const { kind, id } = parseRef(token.ref);
      if (!plainRefs && (kind === 'sign' || kind === 'mark')) {
        return <CatalogRef kind={kind} id={id} label={token.text} />;
      }
      if (!plainRefs && kind === 'term') {
        return <GlossaryTermRef termId={id} label={token.text} />;
      }
      return (
        <ContentLink to={refHref(token.ref)} className={styles.ref}>
          {token.text}
        </ContentLink>
      );
    }
  }
}

function renderTerms(text: string, only: ReadonlySet<string>, seen: Set<string>): ReactNode {
  return splitByTerms(text, glossaryMatcher(), seen, only).map((segment, index) =>
    segment.termId ? (
      <GlossaryTermRef key={index} termId={segment.termId} label={segment.text} />
    ) : (
      <Fragment key={index}>{segment.text}</Fragment>
    ),
  );
}
