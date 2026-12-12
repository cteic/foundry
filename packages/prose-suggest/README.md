# @cteic/prose-suggest

Asks Claude for a plainer rewrite of each sentence that the `prose` rule in [`@cteic/pr-clean`](../pr-clean/README.md#prose-rule) flags on a branch. It prints suggestions and never edits a file.

```text
docs/setup.md:12
  filler: "just" is filler. Delete it
  long-sentence: 31 words. Split it to 25 or fewer
  - You just need to run the install script once, and after that the hooks are set up for every clone, so nobody has to remember it later.
  + Run the install script once. It sets up the hooks for every clone.
```

`pr-clean --prose` is the gate: it is free, and the same input always gives the same result. This tool is the helper you run by hand. It costs money on each run, and the model can return a different rewrite each time, so no workflow should depend on it.

## Install

```sh
pnpm add --save-dev @cteic/prose-suggest
```

Needs Node 24 or later, git, and Anthropic API credentials. Sign in with `ant auth login`, or set `ANTHROPIC_API_KEY`.

## Usage

```sh
pnpm exec prose-suggest --base origin/dev
pnpm exec prose-suggest --base origin/dev --pr-body-file body.md
pnpm exec prose-suggest --dry-run   # print the prompt, send nothing
```

It reads the same text as `pr-clean --prose`: the changed sentences of `.md` and `.mdx` files, commit message bodies and the PR body. It sends each flagged sentence, the Markdown lines it sits on and the problems found in it, in one request. Those lines can hold inline code, link targets and the text next to the sentence. Comments, code blocks and HTML blocks are left out.

## Data

The flagged sentences and their source lines go to the Anthropic API. Do not run it on a branch whose docs hold secrets or text that must not leave the machine. Run `--dry-run` first to see exactly what it would send.

## Options

| Option                     | Default           | What it does                       |
| -------------------------- | ----------------- | ---------------------------------- |
| `--base <ref>`             | `origin/HEAD`     | Ref to compare with                |
| `--pr-body-file <path>`    | none              | Also read the PR body in this file |
| `--prose-files <glob>`     | `*.md`, `*.mdx`   | Files to read. Repeatable          |
| `--max-sentence-words <n>` | `25`              | Longest sentence allowed           |
| `--model <id>`             | `claude-opus-5-5` | Claude model to ask                |
| `--dry-run`                | off               | Print the prompt and send nothing  |
| `--help`                   |                   | Print the help                     |

The request turns on the API's server-side fallback, so a declined request runs again on a fallback model.

## Exit codes

| Code | Meaning                                    |
| ---- | ------------------------------------------ |
| `0`  | Suggestions printed, or nothing to suggest |
| `2`  | Usage error, git error or API error        |
