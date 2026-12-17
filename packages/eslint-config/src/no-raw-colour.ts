import type { Rule } from 'eslint';

const HEX_DIGITS = '[0-9a-fA-F]';
const HEX_BODY = `(?:${HEX_DIGITS}{8}|${HEX_DIGITS}{6}|${HEX_DIGITS}{3,4})`;
const WHOLE_HEX = new RegExp(`^#${HEX_BODY}$`);
// Inside longer text, `#123` is more often an issue number than a colour, so a hex colour there
// needs a letter from a to f or six or eight digits.
const EMBEDDED_HEX = new RegExp(
  String.raw`(?:^|[\s(,:])#(?=${HEX_DIGITS}*[a-fA-F]|${HEX_DIGITS}{6}\b)${HEX_BODY}(?![\w-])`
);
const COLOUR_FUNCTION = /\b(?:rgba?|hsla?)\(/i;

/** Whether a string holds a colour written out by hand. */
export function hasRawColour(text: string): boolean {
  const trimmed = text.trim();
  return WHOLE_HEX.test(trimmed) || EMBEDDED_HEX.test(trimmed) || COLOUR_FUNCTION.test(trimmed);
}

export const noRawColour: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Colours come from theme roles or tokens, never a literal.' },
    schema: [],
    messages: {
      rawColour:
        'Use a theme colour role or a token from @cteic/tokens instead of {{text}}. A literal skips the dark theme and the contrast checks.',
    },
  },
  create(context) {
    function check(node: Rule.Node, text: string) {
      if (hasRawColour(text)) {
        context.report({ node, messageId: 'rawColour', data: { text: JSON.stringify(text) } });
      }
    }
    return {
      Literal(node) {
        if (typeof node.value === 'string') {
          check(node, node.value);
        }
      },
      TemplateElement(node) {
        check(node, node.value.cooked ?? node.value.raw);
      },
    };
  },
};
