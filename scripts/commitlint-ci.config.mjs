import process from 'node:process';

import { createCommitlintConfig } from '../packages/commitlint-config/dist/index.js';

// commit-check.yml passes the caller's allowed scopes in the environment.
const scopes = (process.env.COMMIT_SCOPES ?? '').split(/[\s,]+/).filter(Boolean);

export default createCommitlintConfig(scopes.length === 0 ? {} : { scopes });
