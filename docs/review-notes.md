# Review notes

Use this log to turn a confirmed review finding into a smaller chance of the same mistake. Record the cause once across a stack. A resolved thread, a bot-generated patch, or a passing check on another commit is not proof that the fix is ready.

For each entry, record the PR or thread, the failing behaviour and evidence, the fix commit and passing check, and the proposed prevention. Keep unverified suggestions labelled as candidates. Prefer a deterministic test or CI gate. Use the coding guide for decisions that need explanation and path-specific CodeRabbit instructions for checks that still need judgement.

## 3 December 2026

### Accessibility: separate automated and manual checks

[Foundry #72](https://github.com/cteic/foundry/pull/72) clarified focus contrast against adjacent colours, both dimensions of a target, and which checks exist versus which are planned. [Commit `279db66`](https://github.com/cteic/foundry/commit/279db66748785d1926b81669bfca4a1b53f9ac3f) closed four review threads, but its [author check failed](https://github.com/cteic/foundry/actions/runs/47094644511). This is a proposed doc fix, not a passed release check. Verify keyboard interaction and visible focus manually or in a browser test; an axe scan does not prove either. Keep the existing author check and follow the approved authoring workflow for bot suggestions.

### Go and WASM: build and load with one toolchain

[Foundry #57](https://github.com/cteic/foundry/pull/57) produced a Go 1.27.4 module and loaded a Go 1.26.11 runtime shim in [CI](https://github.com/cteic/foundry/actions/runs/46950680325). Build the binary and locate `wasm_exec.js` with the same resolved Go toolchain and working directory. Exercise a real module in CI. Each independently mergeable PR in a stack needs its own prerequisites; do not rely on a child PR to supply a file that a parent workflow runs.

### Packages and templates: test the way a consumer installs

[Foundry #47](https://github.com/cteic/foundry/pull/47) [failed the changeset gate](https://github.com/cteic/foundry/actions/runs/46949931280); a review also flagged a missing built export. Check the packed package in a clean consumer, including runtime and type imports, and require release intent where the repository policy requires it. For copied templates such as [#73](https://github.com/cteic/foundry/pull/73), a test using local tarballs is useful but does not prove that registry versions or reusable workflows are available to downstream users.

### CodeRabbit config: test exact marker names

Reproduced [Foundry #71’s marker finding](https://github.com/cteic/foundry/pull/71#discussion_r4783775473) at `220b24e`. A named `path_filters` region accepts `# END repo-specific path_filters2`, an anonymous end, and `# END repo-specificpath_filters`. A synthetic `reviews2` pair is read as `reviews`, so sync can move its override into that canonical region. [The later fix](https://github.com/cteic/foundry/commit/a51c806694cdb0f1b6228d1fb6b2eaa51f673733) rejected those malformed markers and kept the legacy anonymous pair. [CI passed](https://github.com/cteic/foundry/actions/runs/47129345237), but the [separate author gate failed](https://github.com/cteic/foundry/actions/runs/47129345723) on the earlier bot commit.

Prevention: require full marker names and matching opens and closes. Test the malformed cases in both drift checking and sync, keep a positive fixture for the genuine legacy anonymous pair, and round-trip repository overrides before rolling the shared configuration out.

### CodeRabbit rollout: preserve local settings on the first sync

A dry run of [Foundry #71](https://github.com/cteic/foundry/pull/71) at `220b24e` with [Tonnta's unmarked config](https://github.com/cteic/tonnta/blob/dev/.coderabbit.yaml) replaced it with the base. That dropped Tonnta's title opt-outs, local file filters and review instructions, pre-merge checks and guideline discovery settings. The same sync widened [Stackr's review scope](https://github.com/cteic/stackr/blob/dev/.coderabbit.yaml) from `[dev, main]` to all branches.

The fixed sync refused the same Tonnta input without changing its bytes and could generate a separate starter config. Before the first rollout, use Tonnta as a migration fixture: move the existing settings into their named regions, review the effective settings before and after the migration, run the drift check, then verify that another sync is byte-identical. Preserve Stackr's existing branch scope unless a wider scope is explicitly chosen. This is a rollout check, not an instruction to apply the config now.

### CodeRabbit audits: distinguish check status from review delivery

CodeRabbit's [rate-limit documentation](https://docs.coderabbit.ai/management/rate-limits#when-a-review-is-rate-limited) says the rate-limit check can pass even when no review ran. Record the delivered review and its commit alongside CI, or mark the current commit unreviewed. Do not request reviews in bulk to fill in missing evidence.

### Async UI: time the phase that can actually fail

In [Stackr #265](https://github.com/cteic/stackr/pull/265), a five-second adapter-selection deadline also ran while the selected wallet waited for the user's Phantom approval. [Fix `320d3a1`](https://github.com/cteic/stackr/commit/320d3a1cc30634d5f66ff78533bed52185877678) separates the two phases. The modal tests cover slow approval, adapter loss and a provider that never selects; they assert visible outcomes such as Disconnect rather than only checking whether a callback fired. [Code Checks passed](https://github.com/cteic/stackr/actions/runs/47099878256). Approval and cancellation with a real extension are still unverified.

### Compiler fixtures: scope timeouts to cold-start work

Foundry's consumer ESLint test exceeded five seconds on two separate branches, including this docs-only PR. [Foundry #80](https://github.com/cteic/foundry/pull/80) gave the three real compiler-fixture suites their own timeout. The [same 49 test files passed](https://github.com/cteic/foundry/actions/runs/47129861848); the other unit suites kept the default timeout. Avoid increasing timeouts for the entire suite when only one kind of fixture needs more startup time.

### Database changes: give stacked migrations distinct versions

[Stackr #271](https://github.com/cteic/stackr/pull/271) combined overlapping alert fixes. Apply both migrations in order against an isolated database and test what happens when an invalid legacy row competes for the only claim slot. The draft uses distinct migration versions, and a PostgreSQL 17.5 fixture showed that a malformed row could not displace a valid one. The local suite also checks that malformed subscriptions and endpoints are rejected individually, so they cannot stop valid work in the same batch. This is local evidence, not proof of production rollout.

### Transaction feeds: missing data is not zero

[Stackr #266](https://github.com/cteic/stackr/pull/266) caught a Bitcoin feed assigning a direction from incomplete data. A nonzero sum of known amounts can still hide a missing watched input or output. Check completeness separately from the total; when direction cannot be established, leave it unknown and show the amount as unavailable. Regression tests cover missing values with and without change, and normal sends with complete inputs. The local service, controller and UI rendering tests passed at `0ac2f05`; remote Code Checks were pending.

## Candidates for scoped review instructions

- Package manifests: check that built exports exist and that release intent is recorded.
- Reusable workflows: check that the pinned revision contains the named workflow and that inputs exist before validation.
- UI: check accessible names, keyboard states and visible focus in the affected paths.
- Generators: request evidence that the emitted output parses or compiles for each claimed target, including boundary fixtures.

Ask for the concrete behaviour or missing check. Do not add a blanket style rule when a narrower instruction or a regression test would do.
