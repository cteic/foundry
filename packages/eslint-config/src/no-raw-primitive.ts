import type { Rule } from 'eslint';

/** Each Tamagui primitive that `@cteic/ui` replaces, and the `@cteic/ui` export to use. */
export const uiReplacements: Readonly<Record<string, string>> = {
  Button: 'Button',
  Card: 'Card',
  Checkbox: 'Checkbox',
  Input: 'Field',
  RadioGroup: 'RadioGroup',
  Select: 'SelectField',
  Switch: 'Switch',
  Tabs: 'Tabs',
  TextArea: 'TextAreaField',
  VisuallyHidden: 'VisuallyHidden',
};

function isTamaguiSource(source: unknown): boolean {
  return typeof source === 'string' && (source === 'tamagui' || source.startsWith('@tamagui/'));
}

function nameOf(node: { type: string; name?: string; value?: unknown }): string | undefined {
  if (node.type === 'Identifier') {
    return node.name;
  }
  return typeof node.value === 'string' ? node.value : undefined;
}

export const noRawPrimitive: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Use the @cteic/ui component, not the Tamagui primitive it wraps.' },
    schema: [],
    messages: {
      rawPrimitive:
        'Import {{replacement}} from @cteic/ui instead of {{name}} from {{source}}. It carries the theme roles, sizes and accessibility wiring.',
    },
  },
  create(context) {
    function check(node: Rule.Node, name: string | undefined, source: string) {
      const replacement = name === undefined ? undefined : uiReplacements[name];
      if (name !== undefined && replacement !== undefined) {
        context.report({ node, messageId: 'rawPrimitive', data: { replacement, name, source } });
      }
    }
    return {
      ImportSpecifier(node) {
        const parent = node.parent;
        if (parent.type === 'ImportDeclaration' && isTamaguiSource(parent.source.value)) {
          check(node, nameOf(node.imported), String(parent.source.value));
        }
      },
      ExportSpecifier(node) {
        const parent = node.parent;
        if (parent.type === 'ExportNamedDeclaration' && isTamaguiSource(parent.source?.value)) {
          check(node, nameOf(node.local), String(parent.source?.value));
        }
      },
    };
  },
};
