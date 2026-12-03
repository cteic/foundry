export interface HiddenSuffixProps {
  text: string | undefined;
}

/**
 * Text added after a control's visible label for screen readers only, so many controls get
 * distinct names that still start with the visible words. The separating space sits outside the
 * hidden span: an accessible name algorithm that trims each element's text, as jsdom's does,
 * would drop a space placed inside it and produce "Copyaddress".
 */
export function HiddenSuffix({ text }: HiddenSuffixProps) {
  if (text === undefined || text === '') return null;
  return (
    <>
      {' '}
      <span className="cteic-visually-hidden">{text}</span>
    </>
  );
}
