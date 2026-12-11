import process from 'node:process';

import { createCommitlintConfig } from '../packages/commitlint-config/dist/index.js';

// commit-check.yml passes the caller's allowed scopes in the environment.
const scopes = (process.env.COMMIT_SCOPES ?? '').split(/[\s,]+/).filter(Boolean);
const config = createCommitlintConfig(scopes.length === 0 ? {} : { scopes });

// Release tooling ignores the length of body lines, and wrapping them would
// break links, so a long line does not fail the check.
export default {
  ...config,
  // Git writes merge messages, so commits keep commitlint's default ignores. A
  // person writes the PR title, and a squash merge makes it a commit.
  defaultIgnores: process.env.COMMIT_TITLE !== 'true',
  rules: {
    ...config.rules,
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
  },
};
