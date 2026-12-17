import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import lint from '@commitlint/lint';
import load from '@commitlint/load';
import { ESLint } from 'eslint';
import { check, resolveConfig } from 'prettier';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const fixtureDir = fileURLToPath(new URL('.', import.meta.url));
const samplePath = join(fixtureDir, 'src/sample.ts');
const run = promisify(execFile);
const prettierCli = fileURLToPath(import.meta.resolve('prettier/bin/prettier.cjs'));
const sharedIgnore = 'node_modules/@cteic/prettier-config/prettierignore';

function withoutNodeBuiltins(load: string): string {
  return `
    import { builtinModules, registerHooks } from 'node:module';
    registerHooks({
      resolve(specifier, context, next) {
        const bare = specifier.replace(/^node:/, '');
        if (specifier.startsWith('node:') || builtinModules.includes(bare)) {
          throw new Error('needs Node built-in node:' + bare);
        }
        return next(specifier, context);
      },
    });
    ${load}
    console.log('loaded');
  `;
}

async function prettierCheck(cwd: string): Promise<{ code: number; output: string }> {
  const args = [
    prettierCli,
    '--check',
    '.',
    '--ignore-path',
    sharedIgnore,
    '--ignore-path',
    '.prettierignore',
  ];
  try {
    const { stdout, stderr } = await run(process.execPath, args, { cwd });
    return { code: 0, output: stdout + stderr };
  } catch (error) {
    if (error instanceof Error && 'code' in error && 'stdout' in error && 'stderr' in error) {
      const { code, stdout, stderr } = error;
      return {
        code: typeof code === 'number' ? code : 1,
        output:
          (typeof stdout === 'string' ? stdout : '') + (typeof stderr === 'string' ? stderr : ''),
      };
    }
    throw error;
  }
}

function bddgenCli(): string {
  return fileURLToPath(
    new URL('dist/cli/index.js', import.meta.resolve('playwright-bdd/package.json'))
  );
}

// Generates a fixture's tests with bddgen, then runs them through Playwright.
// The scenarios check where Playwright keeps screenshots, and need no browser.
async function generateAndRun(folder: string): Promise<string> {
  const playwrightCli = fileURLToPath(import.meta.resolve('@playwright/test/cli'));
  const options = { cwd: join(fixtureDir, folder), env: { ...process.env, CI: '' } };
  await run(process.execPath, [bddgenCli()], options);
  const { stdout } = await run(
    process.execPath,
    [playwrightCli, 'test', '--reporter=list'],
    options
  );
  return stdout;
}

describe('minimal consumer', () => {
  it('@cteic/tsconfig: compiles with the strict base', () => {
    const configPath = join(fixtureDir, 'tsconfig.json');
    const read = ts.readConfigFile(configPath, (path) => ts.sys.readFile(path));
    const raw: unknown = read.config;
    expect(read.error).toBeUndefined();
    const parsed = ts.parseJsonConfigFileContent(raw, ts.sys, fixtureDir);
    const program = ts.createProgram(parsed.fileNames, parsed.options);

    expect(parsed.errors).toEqual([]);
    expect(parsed.options).toMatchObject({
      strict: true,
      exactOptionalPropertyTypes: true,
      noUncheckedIndexedAccess: true,
      noImplicitOverride: true,
      verbatimModuleSyntax: true,
    });
    expect(ts.getPreEmitDiagnostics(program).map((diagnostic) => diagnostic.messageText)).toEqual(
      []
    );
  });

  it('@cteic/eslint-config: passes clean code and fails an enum', async () => {
    const eslint = new ESLint({ cwd: fixtureDir });
    const [clean] = await eslint.lintFiles([samplePath]);
    const [dirty] = await eslint.lintText('export enum Status {\n  Open,\n}\n', {
      filePath: samplePath,
    });

    expect(clean?.messages).toEqual([]);
    expect(dirty?.messages.map((message) => message.ruleId)).toEqual(['no-restricted-syntax']);
  });

  it('@cteic/prettier-config: resolves and accepts formatted code', async () => {
    const options = await resolveConfig(samplePath);
    const source = await readFile(samplePath, 'utf8');

    expect(options).toMatchObject({ singleQuote: true, printWidth: 100 });
    expect(await check(source, { ...options, filepath: samplePath })).toBe(true);
  });

  it('@cteic/prettier-config: ships prettierignore at the documented node_modules path', async () => {
    const contents = await readFile(join(fixtureDir, sharedIgnore), 'utf8');

    expect(contents).toContain('pnpm-lock.yaml');
    expect(contents).toContain('package-lock.json');
    expect(contents).toContain('yarn.lock');
  });

  it('@cteic/prettier-config: --ignore-path keeps the formatter off generator-owned files', async () => {
    const repo = await mkdtemp(join(tmpdir(), 'cteic-lockfile-ignore-'));
    await mkdir(join(repo, 'node_modules/@cteic/prettier-config'), { recursive: true });
    await writeFile(
      join(repo, sharedIgnore),
      await readFile(join(fixtureDir, sharedIgnore), 'utf8')
    );
    // pnpm's native inline form. Prettier would expand it and flip the quotes.
    await writeFile(
      join(repo, 'pnpm-lock.yaml'),
      "lockfileVersion: '9.0'\n\npackages:\n\n  left-pad@1.3.0:\n    resolution: {integrity: sha512-XI5MPzVNApjAyhQzphX8BkmKsKUxD4LdyK24iZeQGinBN9yTQT3bFlCBy/aVx2HrNcqQGsdot8ghrjyrvMCoEg==}\n"
    );
    await writeFile(join(repo, 'yarn.lock'), '{"a":    1}\n');
    await writeFile(join(repo, 'generated.json'), '{"b":    2}\n');
    await mkdir(join(repo, '.agents/skills'), { recursive: true });
    await writeFile(join(repo, '.agents/skills/messy.json'), '{"c":    3}\n');
    await writeFile(join(repo, '.prettierignore'), 'generated.json\n');
    await writeFile(join(repo, 'clean.ts'), 'const a = 1;\n');

    const ignored = await prettierCheck(repo);

    expect(ignored.output).not.toContain('pnpm-lock.yaml');
    expect(ignored.output).not.toContain('.agents');
    expect(ignored.code).toBe(0);

    // The same invocation must still fail on a file nobody ignored.
    await writeFile(join(repo, 'messy.ts'), 'const b   =    2\n');
    const caught = await prettierCheck(repo);

    expect(caught.code).not.toBe(0);
    expect(caught.output).toContain('messy.ts');
    expect(caught.output).not.toContain('pnpm-lock.yaml');
  });

  it('@cteic/vitest-config: loads with the coverage floor', async () => {
    const { default: config } = await import('./vitest.config.js');

    expect(config.test?.coverage).toMatchObject({
      provider: 'v8',
      thresholds: { statements: 50, branches: 80, functions: 65, lines: 50 },
    });
  });

  it('@cteic/playwright-config: lists the consumer suite', async () => {
    const cli = fileURLToPath(import.meta.resolve('@playwright/test/cli'));
    const { stdout } = await run(process.execPath, [cli, 'test', '--list'], {
      cwd: fixtureDir,
      env: { ...process.env, CI: '' },
    });

    expect(stdout).toContain('consumer smoke');
  });

  it('@cteic/playwright-config/bdd: runs a suite from the default feature folder', async () => {
    const stdout = await generateAndRun('bdd');

    expect(stdout).toContain('Two plus two');
    expect(stdout).toContain('1 passed');
  });

  it('@cteic/playwright-config/bdd: runs a suite from custom feature and output folders', async () => {
    const stdout = await generateAndRun('bdd-custom');

    expect(stdout).toContain('Three plus one');
    expect(stdout).toContain('1 passed');
  });

  it('@cteic/playwright-config/bdd: fails generation when a step has no definition', async () => {
    const options = { cwd: join(fixtureDir, 'bdd-missing-step'), env: { ...process.env, CI: '' } };

    const failure: unknown = await run(process.execPath, [bddgenCli()], options).then(
      () => null,
      (error: unknown) => error
    );
    const stderr =
      failure instanceof Error && 'stderr' in failure && typeof failure.stderr === 'string'
        ? failure.stderr
        : '';

    expect(stderr).toContain('Missing step definitions: 1');
  });

  it('@cteic/maestro-config: the installed CLI passes a flow that names its feature', async () => {
    const cli = fileURLToPath(
      new URL('dist/cli.js', import.meta.resolve('@cteic/maestro-config/package.json'))
    );
    const { stdout } = await run(process.execPath, [cli], { cwd: fixtureDir });

    expect(stdout).toBe('maestro-check: 1 of 1 flows pass.\n');
  });

  it('@cteic/charts: core draws paths without React, react exports components', async () => {
    const core = await import('@cteic/charts/core');
    const react = await import('@cteic/charts/react');
    const identity = (value: number) => value;
    const points = [
      { x: 0, y: 0 },
      { x: 10, y: 20 },
    ];

    expect(core.generateLinePath(points, identity, identity)).toBe('M0,0L10,20');
    expect(typeof react.PriceChart).toBe('function');
    expect(typeof react.Sparkline).toBe('function');
  });

  it('@cteic/go-wasm: both entry points load and export the loader', async () => {
    const loader = await import('@cteic/go-wasm');
    const node = await import('@cteic/go-wasm/node');

    expect(typeof loader.loadGoWasm).toBe('function');
    expect(new loader.GoCallError('parse_error', 'x')).toBeInstanceOf(loader.GoWasmError);
    expect(typeof node.loadWasmExec).toBe('function');
  });

  it('@cteic/mcp-kit: every entry point loads and the core needs no Node API', async () => {
    const kit = await import('@cteic/mcp-kit');
    const node = await import('@cteic/mcp-kit/node');
    const testing = await import('@cteic/mcp-kit/testing');

    expect(kit.summary`Read ${3} items.`.text).toBe('Read 3 items.');
    expect(kit.sanitiseUntrusted('a\u202Eb', 'memo').text).toBe('a[U+202E]b');
    expect(typeof node.openFileJournal).toBe('function');
    expect(typeof testing.connectInMemory).toBe('function');
  });

  it('@cteic/mcp-kit: the core loads in a runtime that has no Node built-in modules', async () => {
    const { stdout } = await run(
      process.execPath,
      ['--input-type=module', '-e', withoutNodeBuiltins("await import('@cteic/mcp-kit');")],
      { cwd: fixtureDir }
    );

    expect(stdout).toBe('loaded\n');
  });

  it('@cteic/mcp-kit: the check above fails for an entry point that needs Node', async () => {
    const outcome = await run(
      process.execPath,
      ['--input-type=module', '-e', withoutNodeBuiltins("await import('@cteic/mcp-kit/node');")],
      { cwd: fixtureDir }
    ).catch((error: unknown) => error);

    expect(outcome).toBeInstanceOf(Error);
    expect(String(outcome)).toMatch(/needs Node built-in node:fs/);
  });

  it('@cteic/ui: exports components and resolves the stylesheet', async () => {
    const ui = await import('@cteic/ui');
    const stylesheet = await readFile(
      fileURLToPath(import.meta.resolve('@cteic/ui/styles.css')),
      'utf8'
    );

    expect(typeof ui.Button).toBe('function');
    expect(typeof ui.CopyButton).toBe('function');
    expect(
      ui.truncateMiddle('0x71c7656ec7ab88b098defb751b7401b5f6d8976f', { head: 6, tail: 4 })
    ).toBe('0x71c7\u2026976f');
    expect(stylesheet).toContain('--cteic-color-primary');
  });

  it('@cteic/ui: ships a components stylesheet with no colour of its own', async () => {
    const components = await readFile(
      fileURLToPath(import.meta.resolve('@cteic/ui/components.css')),
      'utf8'
    );

    expect(components).toContain('var(--cteic-color-primary)');
    expect(components).not.toMatch(/--cteic-color-[a-z-]+:/);
  });

  it('@cteic/ui: every optional prop takes an explicit undefined under the strict React preset', () => {
    const reactDir = join(fixtureDir, 'react');
    const read = ts.readConfigFile(join(reactDir, 'tsconfig.json'), (path) =>
      ts.sys.readFile(path)
    );
    const raw: unknown = read.config;
    const parsed = ts.parseJsonConfigFileContent(raw, ts.sys, reactDir);
    const program = ts.createProgram(parsed.fileNames, parsed.options);

    expect(parsed.options.exactOptionalPropertyTypes).toBe(true);
    expect(parsed.fileNames.map((file) => file.slice(reactDir.length + 1))).toContain(
      'ui-props.tsx'
    );
    expect(
      ts
        .getPreEmitDiagnostics(program)
        .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    ).toEqual([]);
  });

  it('@cteic/posthog: every entry point loads without either SDK installed', async () => {
    const core = await import('@cteic/posthog');
    const web = await import('@cteic/posthog/web');
    const native = await import('@cteic/posthog/react-native');

    expect(core.sanitizePath('/rivals/12345?tab=h2h')).toBe('/rivals/:id');
    expect(web.webOptions({ api_host: core.posthogHosts.eu })).toMatchObject({
      autocapture: false,
    });
    expect(native.nativeOptions({ host: core.posthogHosts.us })).toMatchObject({
      enableSessionReplay: false,
    });
  });

  it('@cteic/commitlint-config: enforces the consumer scopes', async () => {
    const loaded = await load({}, { cwd: fixtureDir });
    const parserOpts = loaded.parserPreset?.parserOpts;
    const options = {
      plugins: loaded.plugins,
      ...(typeof parserOpts === 'object' && parserOpts !== null ? { parserOpts } : {}),
    };
    const good = await lint('feat(web): add the landing page', loaded.rules, options);
    const bad = await lint('feat(api): add the landing page', loaded.rules, options);
    const credited = await lint(
      'feat(web): add the landing page\n\nGenerated by a coding tool',
      loaded.rules,
      options
    );

    expect(good.valid).toBe(true);
    expect(bad.errors.map((error) => error.name)).toEqual(['scope-enum']);
    expect(credited.errors.map((error) => error.name)).toEqual(['no-tool-credit']);
  });
});
