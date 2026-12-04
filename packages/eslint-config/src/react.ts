import type { ESLint, Linter } from 'eslint';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import type { Config } from 'eslint/config';

export interface ReactOptions {
  files?: string[];
}

const defaultFiles = ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'];

const recommended = reactHooks.configs.flat['recommended-latest'];

// The plugin's published types reject its own `configs.flat` entry as an ESLint
// plugin, so register only the parts ESLint reads.
const plugin: ESLint.Plugin = { meta: reactHooks.meta, rules: reactHooks.rules };

// The plugin's types expose it only through its configs.
const a11yPlugin: ESLint.Plugin = jsxA11y.configs.strict.plugins['jsx-a11y-x'];

function asError(rules: Partial<Linter.RulesRecord> | undefined): Linter.RulesRecord {
  const promoted: Linter.RulesRecord = {};
  for (const [name, entry] of Object.entries(rules ?? {})) {
    if (entry === undefined) {
      continue;
    }
    promoted[name] = Array.isArray(entry) ? ['error', ...entry.slice(1)] : 'error';
  }
  return promoted;
}

function withoutOff(rules: Partial<Linter.RulesRecord>): Partial<Linter.RulesRecord> {
  return Object.fromEntries(
    Object.entries(rules).filter(([, entry]) => (Array.isArray(entry) ? entry[0] : entry) !== 'off')
  );
}

// Accessibility wins over the plugin's defaults: start from its strict set and
// switch on the rules it leaves off. docs/accessibility.md rules A11 and A18.
export const a11yRules: Linter.RulesRecord = asError({
  ...withoutOff(jsxA11y.configs.strict.rules),
  'jsx-a11y-x/control-has-associated-label': [
    'error',
    {
      ignoreElements: ['audio', 'canvas', 'embed', 'input', 'textarea', 'tr', 'video'],
      ignoreRoles: [
        'grid',
        'listbox',
        'menu',
        'menubar',
        'radiogroup',
        'row',
        'tablist',
        'toolbar',
        'tree',
        'treegrid',
      ],
      includeRoles: ['alert', 'dialog'],
    },
  ],
  'jsx-a11y-x/no-aria-hidden-on-focusable': 'error',
  'jsx-a11y-x/prefer-tag-over-role': 'error',
});

export const reactRules: Linter.RulesRecord = { ...asError(recommended.rules), ...a11yRules };

export function react(options: ReactOptions = {}): Config {
  return {
    files: options.files ?? defaultFiles,
    // typescript-eslint ignores ecmaFeatures for its own extensions, so this only turns on JSX in .js and .jsx files.
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { 'react-hooks': plugin, 'jsx-a11y-x': a11yPlugin },
    rules: reactRules,
  };
}
