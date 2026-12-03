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

Reproduced [Foundry #71’s marker finding](https://github.com/cteic/foundry/pull/71#discussion_r4783775473) at `220b24e`. A named `path_filters` region accepts `# END repo-specific path_filters2`, an anonymous end, and `# END repo-specificpath_filters`. A synthetic `reviews2` pair is read as `reviews`, so sync can move its override into that canonical region. Fix not yet verified.

Prevention: require full marker names and matching opens and closes. Test the malformed cases in both drift checking and sync, keep a positive fixture for the genuine legacy anonymous pair, and round-trip repository overrides before rolling the shared configuration out.

## Candidates for scoped review instructions

- Package manifests: check that built exports exist and that release intent is recorded.
- Reusable workflows: check that the pinned revision contains the named workflow and that inputs exist before validation.
- UI: check accessible names, keyboard states and visible focus in the affected paths.
- Generators: request evidence that the emitted output parses or compiles for each claimed target, including boundary fixtures.

Ask for the concrete behaviour or missing check. Do not add a blanket style rule when a narrower instruction or a regression test would do.
