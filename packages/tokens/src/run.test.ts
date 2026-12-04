import { expect, it } from 'vitest';

import { run } from './run.ts';

function runWith(args: readonly string[]) {
  let stdout = '';
  let stderr = '';
  const exitCode = run(args, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { exitCode, stdout, stderr };
}

it('prints every preset theme, with indigo light as the default', () => {
  const { exitCode, stdout: css, stderr } = runWith(['css']);

  expect(stderr).toBe('');

  expect(exitCode).toBe(0);
  expect(css).toContain(':root {');
  expect(css.match(/\[data-cteic-theme='[a-z-]+'\] \{/g)).toHaveLength(8);
  expect(css.indexOf("'indigo-light'")).toBeLessThan(css.indexOf("'jade-light'"));
});

it.each([[[]], [['yaml']]])('prints the usage and fails for arguments %j', (args) => {
  const { exitCode, stdout, stderr } = runWith(args);

  expect(exitCode).toBe(1);
  expect(stdout).toBe('');
  expect(stderr).toBe('Usage: cteic-tokens <css|json|swift|kotlin|rust|go>\n');
});
