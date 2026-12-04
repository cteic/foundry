import cteic from '@cteic/prettier-config';

export default {
  ...cteic,
  plugins: [...(cteic.plugins ?? []), 'prettier-plugin-astro'],
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
};
