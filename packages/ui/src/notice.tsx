import type { ComponentPropsWithRef, ReactNode } from 'react';

import { joinDefined } from './lib/join-defined.js';
import { noticeRole, noticeToneWord, type NoticeTone } from './lib/notice-role.js';

export type { NoticeTone } from './lib/notice-role.js';

export type NoticeHeadingLevel = 2 | 3 | 4 | 5 | 6;

const HEADING_TAGS: Record<NoticeHeadingLevel, 'h2' | 'h3' | 'h4' | 'h5' | 'h6'> = {
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
};

export interface NoticeProps extends Omit<ComponentPropsWithRef<'div'>, 'title' | 'role'> {
  tone?: NoticeTone | undefined;
  /** A short summary shown in bold before the message. */
  title?: string | undefined;
  /** Renders the title as a heading at this level. Without it, the title is a paragraph. */
  headingLevel?: NoticeHeadingLevel | undefined;
  /** Buttons or links that act on the message, such as Retry. */
  actions?: ReactNode;
  /** Hidden word read before the message. Defaults to Information, Success, Warning or Error. */
  toneLabel?: string | undefined;
  /** `false` renders a static notice with no live region role. */
  isLive?: boolean | undefined;
}

/**
 * A message block in one of four tones. A live notice is a `status` region, or an `alert` for the
 * `danger` tone, so a screen reader reads it when its text changes.
 */
export function Notice({
  tone = 'info',
  title,
  headingLevel,
  actions,
  toneLabel = noticeToneWord(tone),
  isLive = true,
  className,
  children,
  ...rest
}: NoticeProps) {
  const hasTitle = title !== undefined && title !== '';
  const toneWord = <ToneWord word={toneLabel} />;
  return (
    <div
      className={joinDefined(['cteic-notice', `cteic-notice--${tone}`, className])}
      role={noticeRole(tone, isLive)}
      {...rest}
    >
      <div className="cteic-notice__content">
        {hasTitle && (
          <NoticeTitle headingLevel={headingLevel}>
            {toneWord}
            {title}
          </NoticeTitle>
        )}
        {children !== undefined && (
          <div className="cteic-notice__body">
            {!hasTitle && toneWord}
            {children}
          </div>
        )}
      </div>
      {actions !== undefined && <div className="cteic-notice__actions">{actions}</div>}
    </div>
  );
}

interface ToneWordProps {
  word: string;
}

/** The space sits outside the hidden span, so every accessible name algorithm keeps it. */
function ToneWord({ word }: ToneWordProps) {
  return (
    <>
      <span className="cteic-visually-hidden">{`${word}:`}</span>{' '}
    </>
  );
}

interface NoticeTitleProps {
  headingLevel: NoticeHeadingLevel | undefined;
  children: ReactNode;
}

function NoticeTitle({ headingLevel, children }: NoticeTitleProps) {
  if (headingLevel === undefined) return <p className="cteic-notice__title">{children}</p>;
  const Tag = HEADING_TAGS[headingLevel];
  return <Tag className="cteic-notice__title">{children}</Tag>;
}
