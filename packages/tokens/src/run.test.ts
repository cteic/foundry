import { expect, it, vi } from 'vitest';

import { run } from './run.ts';

function runWith(args: readonly string[]) {
  const stdout = vi.fn<(text: string) => void>();
  const stderr = vi.fn<(text: string) => void>();
  const exitCode = run(args, { stdout, stderr });
  return { exitCode, stdout, stderr };
}

it('prints every preset theme, with indigo light as the default', () => {
  const { exitCode, stdout } = runWith(['css']);
  const css = stdout.mock.calls[0]?.[0] ?? '';

  expect(exitCode).toBe(0);
  expect(css).toContain(':root {');
  expect(css.match(/\[data-cteic-theme='[a-z-]+'\] \{/g)).toHaveLength(8);
  expect(css.indexOf("'indigo-light'")).toBeLessThan(css.indexOf("'jade-light'"));
});

it.each([[[]], [['yaml']]])('prints the usage and fails for arguments %j', (args) => {
  const { exitCode, stdout, stderr } = runWith(args);

  expect(exitCode).toBe(1);
  expect(stdout).not.toHaveBeenCalled();
  expect(stderr).toHaveBeenCalledWith('Usage: cteic-tokens <css|json|swift|kotlin|rust|go>\n');
});
