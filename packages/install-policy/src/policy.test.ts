import { describe, expect, it } from 'vitest';

import { checkDependabot, checkLockfile, checkPackageManager, checkWorkspace } from './policy.ts';

const baseline = `packages:
  - packages/*

minimumReleaseAge: 4320
minimumReleaseAgeExclude:
  - '@cteic/*'
minimumReleaseAgeStrict: true
strictDepBuilds: true
blockExoticSubdeps: true
trustPolicy: no-downgrade

allowBuilds:
  # esbuild downloads its platform binary in postinstall
  esbuild: true
  core-js: false
`;

function settings(text: string): string[] {
  return checkWorkspace(text).map((finding) => finding.setting);
}

describe('checkWorkspace', () => {
  it('passes the baseline', () => {
    expect(checkWorkspace(baseline)).toEqual([]);
  });

  it('fails an empty workspace file on every required setting', () => {
    expect(settings('packages:\n  - .\n')).toEqual([
      'minimumReleaseAge',
      'minimumReleaseAgeStrict',
      'strictDepBuilds',
      'blockExoticSubdeps',
      'trustPolicy',
    ]);
  });

  it('fails a release age shorter than 3 days', () => {
    expect(settings(baseline.replace('4320', '1440'))).toEqual(['minimumReleaseAge']);
  });

  it('passes a release age longer than 3 days', () => {
    expect(checkWorkspace(baseline.replace('4320', '10080'))).toEqual([]);
  });

  it.each([
    ['minimumReleaseAgeStrict: true', 'minimumReleaseAgeStrict: false', 'minimumReleaseAgeStrict'],
    ['strictDepBuilds: true', 'strictDepBuilds: false', 'strictDepBuilds'],
    ['blockExoticSubdeps: true', 'blockExoticSubdeps: false', 'blockExoticSubdeps'],
    ['trustPolicy: no-downgrade', 'trustPolicy: off', 'trustPolicy'],
  ])('fails when %s is changed', (from, to, setting) => {
    expect(settings(baseline.replace(from, to))).toEqual([setting]);
  });

  it('fails dangerouslyAllowAllBuilds: true', () => {
    expect(settings(`${baseline}dangerouslyAllowAllBuilds: true\n`)).toEqual([
      'dangerouslyAllowAllBuilds',
    ]);
  });

  it('allows dangerouslyAllowAllBuilds: false', () => {
    expect(checkWorkspace(`${baseline}dangerouslyAllowAllBuilds: false\n`)).toEqual([]);
  });

  it.each(['onlyBuiltDependencies', 'neverBuiltDependencies', 'ignoredBuiltDependencies'])(
    'fails the removed setting %s',
    (setting) => {
      expect(settings(`${baseline}${setting}:\n  - esbuild\n`)).toEqual([setting]);
    }
  );

  it('fails an approved build with no reason', () => {
    const findings = checkWorkspace(`${baseline}  sharp: true\n`);
    expect(findings).toEqual([
      {
        setting: 'allowBuilds',
        message: '"sharp" may run install scripts. Add a comment on or above the entry saying why.',
      },
    ]);
  });

  it('accepts a reason as a trailing comment', () => {
    expect(checkWorkspace(`${baseline}  sharp: true # native image library\n`)).toEqual([]);
  });

  it('accepts a reason on the line above a later entry', () => {
    expect(checkWorkspace(`${baseline}  # native image library\n  sharp: true\n`)).toEqual([]);
  });

  it('needs no reason for a denied build', () => {
    expect(checkWorkspace(`${baseline}  bufferutil: false\n`)).toEqual([]);
  });

  it('fails a build approval that is not a boolean', () => {
    expect(settings(`${baseline}  sharp: yes please\n`)).toEqual(['allowBuilds']);
  });

  it('fails an allowBuilds list', () => {
    const text = baseline.replace(/allowBuilds:[\s\S]*$/, 'allowBuilds:\n  - esbuild\n');
    expect(settings(text)).toEqual(['allowBuilds']);
  });

  it('fails a third-party release-age exclusion with no reason', () => {
    const text = baseline.replace("  - '@cteic/*'\n", "  - '@cteic/*'\n  - left-pad\n");
    expect(settings(text)).toEqual(['minimumReleaseAgeExclude']);
  });

  it('accepts a third-party release-age exclusion with a reason', () => {
    const text = baseline.replace(
      "  - '@cteic/*'\n",
      "  - '@cteic/*'\n  - left-pad@1.3.1 # security fix CVE-0000-0000, reviewed\n"
    );
    expect(checkWorkspace(text)).toEqual([]);
  });

  it('fails a trust exclusion with no reason', () => {
    expect(settings(`${baseline}trustPolicyExclude:\n  - chokidar@4.0.3\n`)).toEqual([
      'trustPolicyExclude',
    ]);
  });

  it('accepts a trust exclusion with a reason', () => {
    const text = `${baseline}trustPolicyExclude:\n  # republished from a laptop after a CI outage\n  - chokidar@4.0.3\n`;
    expect(checkWorkspace(text)).toEqual([]);
  });

  it('fails trustPolicyIgnoreAfter with no reason', () => {
    expect(settings(`${baseline}trustPolicyIgnoreAfter: 525600\n`)).toEqual([
      'trustPolicyIgnoreAfter',
    ]);
  });

  it('reports a YAML syntax error', () => {
    expect(settings('allowBuilds: [\n')).toEqual(['pnpm-workspace.yaml']);
  });
});

describe('allowBuilds', () => {
  it('passes a key with only comments under it', () => {
    const text = baseline.replace(/allowBuilds:[\s\S]*$/, 'allowBuilds:\n  # none yet\n');
    expect(checkWorkspace(text)).toEqual([]);
  });

  it('fails a string', () => {
    expect(settings(baseline.replace(/allowBuilds:[\s\S]*$/, 'allowBuilds: esbuild\n'))).toEqual([
      'allowBuilds',
    ]);
  });
});

describe('checkPackageManager', () => {
  it('passes pnpm 11', () => {
    expect(checkPackageManager({ packageManager: 'pnpm@11.5.2' })).toEqual([]);
  });

  it('passes a pin with an integrity hash', () => {
    expect(checkPackageManager({ packageManager: 'pnpm@11.5.2+sha512.abc' })).toEqual([]);
  });

  it.each([
    [{ packageManager: 'pnpm@10.18.0' }],
    [{ packageManager: 'npm@11.0.0' }],
    [{}],
    ['not an object'],
  ])('fails %j', (manifest) => {
    expect(checkPackageManager(manifest).map((finding) => finding.setting)).toEqual([
      'packageManager',
    ]);
  });
});

describe('checkLockfile', () => {
  it('passes a single-document lockfile', () => {
    expect(checkLockfile("lockfileVersion: '9.0'\n\nimporters: {}\n")).toEqual([]);
  });

  it('passes a lockfile that opens with one document marker', () => {
    expect(checkLockfile("---\nlockfileVersion: '9.0'\n")).toEqual([]);
  });

  it('ignores comments before the first document marker', () => {
    expect(checkLockfile("# Generated by pnpm\n---\nlockfileVersion: '9.0'\n")).toEqual([]);
  });

  it('counts a second document opened by a marker with a trailing comment', () => {
    const text = "lockfileVersion: '9.0'\n--- # extra document\nimporters: {}\n";
    expect(checkLockfile(text)[0]?.message).toContain('holds 2 YAML documents');
  });

  it('fails the two-document lockfile pnpm 12 writes when it pins itself', () => {
    const text =
      "---\nlockfileVersion: '9.0'\nimporters:\n  .:\n    packageManagerDependencies: {}\n---\nlockfileVersion: '9.0'\n";
    const findings = checkLockfile(text);
    expect(findings.map((finding) => finding.setting)).toEqual(['pnpm-lock.yaml']);
    expect(findings[0]?.message).toContain('pmOnFail: ignore');
    expect(findings[0]?.message).toContain(
      'delete every document except the one with lockfileVersion'
    );
  });
});

const dependabot = `version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 3
      exclude:
        - '@cteic/*'
  - package-ecosystem: github-actions
    directories:
      - /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7
`;

describe('checkDependabot', () => {
  it('passes a 3-day or longer cooldown on every update', () => {
    expect(checkDependabot(dependabot)).toEqual([]);
  });

  it('fails a missing file', () => {
    const findings = checkDependabot(undefined);
    expect(findings.map((finding) => finding.setting)).toEqual(['.github/dependabot.yml']);
    expect(findings[0]?.message).toContain('missing');
  });

  it('names each update with no cooldown or a short one', () => {
    const text = dependabot
      .replace('default-days: 3', 'default-days: 1')
      .replace('    cooldown:\n      default-days: 7\n', '');
    const messages = checkDependabot(text).map((finding) => finding.message);
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain(
      'npm "/" must set cooldown.default-days to a whole number from 3 to 90 days'
    );
    expect(messages[1]).toContain(
      'github-actions ["/"] must set cooldown.default-days to a whole number from 3 to 90 days'
    );
  });

  it('accepts configured overrides at both cooldown limits', () => {
    const text = dependabot.replace(
      'default-days: 3',
      'default-days: 90\n      semver-major-days: 90\n      semver-minor-days: 3\n      semver-patch-days: 3'
    );
    expect(checkDependabot(text)).toEqual([]);
  });

  it.each(['default-days', 'semver-major-days', 'semver-minor-days', 'semver-patch-days'])(
    'rejects out-of-range, fractional and nonnumeric %s values',
    (key) => {
      for (const value of ['2', '91', '3.5', '"3"', 'null', '.nan']) {
        const cooldown =
          key === 'default-days' ? `${key}: ${value}` : `default-days: 3\n      ${key}: ${value}`;
        const findings = checkDependabot(dependabot.replace('default-days: 3', cooldown));
        expect(findings).toHaveLength(1);
        expect(findings[0]?.message).toContain(`cooldown.${key}`);
      }
    }
  );

  it('returns a finding for an alias with no anchor', () => {
    const findings = checkDependabot('version: 2\nupdates: *missing\n');
    expect(findings.map((finding) => finding.setting)).toEqual(['.github/dependabot.yml']);
    expect(findings[0]?.message).toContain('Unresolved alias');
  });

  it.each([['version: 2\n'], ['version: 2\nupdates: []\n'], ['updates: [\n']])(
    'fails %j',
    (text) => {
      expect(checkDependabot(text)).not.toEqual([]);
    }
  );
});
