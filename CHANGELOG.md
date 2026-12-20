# Changelog

All notable changes to `agent-readiness-action` are documented here.

This project follows [Semantic Versioning](https://semver.org/) and the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.

## [Unreleased]

## [1.4.3] - 2026-12-20

### Security

- The bundled engines move to agent-readiness-kit 1.2.3 (`652a5e6`) and agent-context-doctor 1.4.0 (`2da7fd5`). agent-pr-reviewer-lite stays at 1.2.2 (`bc1bd19`).
  - Context: more credential forms are masked and reported: `token=`, `DB_PASSWORD=`, `GITHUB_TOKEN:`, quoted JSON and YAML keys, credential flags (`--api-key value`), and MCP server `args`. A credential written with JSON escapes, followed by a bracket, or repeated on another line or in another file is masked too. Masking stays pattern-based, so review a report before sharing it.
  - Context: more ways a hook or command downloads and runs code are reported at high:
    - a download saved to a file and then run;
    - shells reached through `sudo -s`, `su`, `doas -s`, `runuser`, `chroot /` or `script`;
    - `env -S` and `xargs sh`;
    - shells named through `$SHELL` or `$(which sh)`;
    - `pwsh`, `fish`, `mksh` and `tcsh`;
    - Python, Node.js, Perl and Ruby reading a download.

### Changed

- **Context findings can change** (agent-context-doctor 1.4.0):
  - New findings for the credential and shell forms above. Baselines made with an earlier version show them as new.
  - Fewer false `broken-references` findings. Precision on the benchmark corpus goes from 56.1% to 60.7%, and recall from 64/65 to 65/65.
  - `make` targets that GNU make builds from pattern rules, continued target lists, grouped `&:` targets, or a Makefile named with `-f` are no longer reported missing.
- Readiness scores are unchanged on the kit's 13-repository benchmark. Kit 1.2.3 stops reading heredoc bodies in `package.json` scripts as commands, so a script that only prints `tsc` no longer earns typecheck credit.
- Pull request risk is unchanged (reviewer 1.2.2, as in 1.4.2).

## [1.4.2] - 2026-12-20

### Security

- The bundled engines move to agent-readiness-kit 1.2.2 (`ee22906`), agent-context-doctor 1.3.1 (`14264de`), and agent-pr-reviewer-lite 1.2.2 (`bc1bd19`).
  - Context: credentials that the detection patterns match are now masked wherever the report shows them. Before, such a credential could appear in a finding's evidence when it was written with JSON escapes, sat under a duplicate key, was in a configuration file that does not parse, or followed a private key header on the same line. Masking stays pattern-based: a value no pattern matches, such as one after a bare `token=` in prose ([agent-context-doctor#135](https://github.com/alipajand/agent-context-doctor/issues/135)), is quoted as written, so review a report before sharing it.
  - Context: hooks can no longer be hidden from the audit. Before, a hook was missed when it came after 200 harmless hooks, after a deeply nested value, or in a YAML form the reader did not understand: flow style, quoted keys, aliases, or explicit keys. Each of those limits now raises a medium finding.
  - Context: more shell forms are reported at high, including `timeout`, `nice`, `doas` and `busybox ash` wrappers, escaped shell names, and `dash`/`ksh`/`bash -s` reading a download.

### Changed

- **Context findings can change** (agent-context-doctor 1.3.1):
  - Fewer false `broken-references` and `placeholder-content` findings. Precision on the benchmark corpus goes from 52.0% to 56.1%, with recall unchanged at 64/65.
  - The new findings described under Security.
  - Each `make` invocation on a line is checked in its own directory.
- Readiness scores are unchanged on the kit's 13-repository benchmark. Kit 1.2.2 fixes edge cases in JSONC parsing, shell-word splitting, README precedence, and decision-record discovery.
- Pull request risk is unchanged. Reviewer 1.2.2 fixes truncated piped output and reading `--changed-files -` from a slow pipe; the action uses neither.

## [1.4.1] - 2026-12-19

### Security

- The bundled engines move to agent-readiness-kit 1.2.1 (`db333be`), agent-context-doctor 1.2.2 (`87873ac`), and agent-pr-reviewer-lite 1.2.1 (`edecd05`). Each fixes patterns that backtracked on hostile repository or pull request content, so a pull request could stall the audit:
  - Context: a 160 KB `.claude/settings.json` took 37 s, and a file at the 1 MiB read cap about half an hour. It now takes about a second. Eight more patterns that took seconds to minutes are also linear.
  - Readiness: a 10 KB `.pre-commit-config.yaml` of blank lines took 279 s. A 1 MiB file now takes under 0.2 s.
  - Pull request risk: deeply nested `migrations/` paths took 12–27 s. They now take under 1 s.

  An independent review found results identical to the previous patterns.

### Changed

- **Context findings can change** (agent-context-doctor 1.2.1 and 1.2.2):
  - Hooks declared in subagent, skill, and command frontmatter, and in plugin `hooks/hooks.json`, are audited like hooks in `.claude/settings.json`.
  - More ways of piping text into a shell are reported at high: through `command`, `exec`, `nohup`, `busybox`, `env` with any number of assignments, `sudo` with options, a quoted shell name, or a `|&` or `\` line continuation.
  - An injected ` ```! ` block in a CRLF command file, a `~~~!` block, and an unclosed block are now checked.
  - Accuracy fixes for CRLF code fences, `cd` order within a command line, nested `package.json` scripts, explicit links with upper-case segments, and `.gitignore` negation.

## [1.4.0] - 2026-12-19

### Changed

- The bundled engines move to 1.2.0 (agent-readiness-kit `d7c8ee3`, agent-context-doctor `da51cbd`, agent-pr-reviewer-lite `90a7c3c`). Each fixes false positives measured on public repositories. **Scores, context findings, and pull request risk can change**:
  - Readiness: architecture, navigability, and documentation recognise common layouts (root `ARCHITECTURE.md`, decision records, `packages/*` workspaces, Go `cmd/`, `docs/` pages), so scores generally go up. Type-generating scripts such as `types:generate` no longer count as a typecheck command, and commands that actually type-check (`tsc --noEmit`, `mypy`, `pyright`, `svelte-check`) do. Paths in findings use `/` on Windows. The readiness JSON gains `points` and `maxPoints`; `score` is unchanged and still capped at 100.
  - Context: precision on a 15-repository corpus goes from 17.9% to 52.0%. Medium and low deductions are capped at 30 per category (high is never capped), mirrored instruction files report shared findings once, prohibitions written as single-line items under a Never/Don't/Avoid heading, a ❌-style marker, or a `Never:` label are no longer reported as risky, and `make` targets are checked per directory. Text piped or written into a shell, and downloads run through `eval`, `source`, or `sh -c`, are newly reported at high.
  - Pull request risk: auth, billing, and security findings match words in file names (`oauth-client.service.ts`, `SignIn.tsx`), and words that name something else (a calendar `subscription`, meal `plans`) are no longer reported.

## [1.3.1] - 2026-12-19

### Changed

- The bundled engines move to 1.1.1 (agent-readiness-kit `35a197b`, agent-context-doctor `1ca2991`, agent-pr-reviewer-lite `6835a0b`). They fix wrong findings found by running 1.1.0 on real repositories. **Scores, context findings, and pull request risk can change**, generally toward fewer false positives:
  - Readiness: a `type-check` script counts as the typecheck command. BuildKit's `<Dockerfile>.dockerignore` counts as an ignore file and is no longer counted as a Dockerfile. Python formatter and linter config is read beside nested Python manifests.
  - Context: prohibitions ("Do not leave TODO comments", "Do not add `package-lock.json`"), paths the text says were removed, `mdc:` links, `bun.lock`, and Cursor manual rules no longer produce false issues. A "YOLO mode" mention is high only when tied to permission prompts, otherwise medium.
  - Pull request risk: auth, billing, security, and pricing findings on test files are one level lower, conditional test skips are medium, and the route and generated-file messages no longer overclaim. A file renamed out of the test suite, or a skip whose condition is not visible, keeps full severity.

## [1.3.0] - 2026-12-19

### Added

- `pr-risk: 'true'` runs a third bundled engine, [agent-pr-reviewer-lite](https://github.com/alipajand/agent-pr-reviewer-lite), on `pull_request` and `pull_request_target` events. It flags the changed files that need human review (authentication, billing, migrations, CI, agent permissions and instructions, committed keys, skipped tests, new dependencies, and more) in the log, the job summary, the PR comment, and as annotations. The diff is the pull request's `base...head`, with both SHAs taken from the event payload. `agent-pr-reviewer-lite.config.json` and CODEOWNERS are read from the base commit, so a pull request cannot weaken its own review. It reports only, unless `pr-risk-fail-on` (`low`, `medium`, or `high`) is set; then a review that cannot run (for example a missing commit) fails the job too, and in reporting mode it is a warning. Table cells are capped at 200 characters and owners at five. On `pull_request_target`, the error for a missing head commit shows how to fetch it as objects (`refs/pull/<n>/head`) without checking it out. `pr-risk-annotations: 'false'` turns the annotations off. New outputs: `pr-risk` and `pr-risk-finding-count`. Existing inputs, outputs, and defaults are unchanged, and nothing runs unless `pr-risk` is set. The checkout needs `fetch-depth: 0`.

### Changed

- Bundle agent-readiness-kit [1.1.0](https://github.com/alipajand/agent-readiness-kit/releases/tag/v1.1.0) (from `f89a35d`), and rebuild `dist/` and the integration bundles. **Scores can change**: ecosystem signals are scored on each detected ecosystem's own files (Python, Go, and Rust repositories get credit for their lockfiles, version pins, test runners, linters, and formatters; polyglot repositories are scored on every detected stack), commands are read from Makefiles, justfiles, Taskfiles, tox, and nox as well as `package.json`, and fixed root file names are matched with their exact case on every platform. `baseline-ref` audits the base with the same engine, so `max-score-drop` compares like with like; check `min-score` against a run before moving `@v1` pins. The engine reports name it `@alipajand/agent-readiness-kit`, its npm name.
- Bundle agent-context-doctor [1.1.0](https://github.com/alipajand/agent-context-doctor/releases/tag/v1.1.0) (from `a2f2067`), and rebuild `dist/` and the integration bundles. Configured MCP credentials and credentials in issue ids are masked in more cases, and instructions that rule themselves out ("Skipping tests is not allowed", "`npm install` is forbidden") are no longer reported, so context findings can change; see its changelog's upgrade notes. The integration runtime still masks issue ids as a second pass; with this engine, `context.result.redactions` is `0`.
- Bundle agent-pr-reviewer-lite [1.1.0](https://github.com/alipajand/agent-pr-reviewer-lite/releases/tag/v1.1.0) for `pr-risk`. Its git calls also run with `safe.bareRepository=explicit`.
- `pr-risk` refuses to run on git older than 2.38, like `baseline-ref`.

### Security

- The job summary and PR comment escape `[` and `]` in audited text, so a file or directory name such as `[Click here](https://example.com)` in a finding cannot render as a link.
- The job summary and PR comment show `@` in audited text with a zero-width space after it, so a file name or instruction file cannot notify a GitHub user or team.

## [1.2.1] - 2026-12-19

### Security

- With `repo-path` set to a subdirectory and `baseline-ref` set, a pull request could run a command on the runner. A pull request cannot commit a `.git` directory, but it can commit the files of a bare repository (`HEAD`, `objects/`, `refs/`, `config`) at that path. git's discovery then used them as the repository, and the planted `config` ran a command: `core.sshCommand` of a promisor remote, when git fetched the missing baseline commit. Every git process the action starts, including the bundled engines', now runs with `safe.bareRepository=explicit` and `core.hooksPath=/dev/null`, appended to any `GIT_CONFIG_COUNT` settings the workflow already has. git then never uses the planted directory or reads its config, so the baseline audit fails instead. `safe.bareRepository` needs git 2.38 or later (GitHub-hosted runners have it); on an older git, `baseline-ref` now fails with an error instead of running unprotected. Hooks are off because an install step can point `core.hooksPath` at a directory the pull request controls (husky does this), and `git worktree add` would run them. Lazy fetching stays on, so blobless clones (`filter: blob:none`) keep working. Repositories audited at the root (`repo-path: .`) were not affected, because discovery finds the checkout's own `.git` first.

### Changed

- Move the bundled agent-readiness-kit from `f15924b` (1.2.0) to `f89a35d` and rebuild the integration bundles. One audit change comes with it: TOML table headers followed by a comment, such as `[tool.ruff]  # lint settings`, are recognized, so linter, formatter, task, and workspace settings under them now count. Scores can rise for repositories with such headers; nothing else changes.
- Move the bundled agent-context-doctor from `034a74c` (1.2.0) to `a2f2067` and rebuild the integration bundles. The engine's source is unchanged (documentation, repository cleanup, and development dependencies), so context results are the same.

### Security

- Raise the `undici` override from 6.29.0 to 6.29.1 and rebuild `dist/`. `undici` is bundled into the action through `@actions/http-client`, and 6.29.1 fixes two denial-of-service advisories (unbounded memory growth, and an unhandled error on excessive input).
- Update development dependencies flagged by `pnpm audit`: `vitest` and `@vitest/coverage-v8` 4.1.12, `vite` 8.3.5 as a direct development dependency (replacing the transitive 7.3.5), `nanoid` 3.3.20, and `fast-uri` 3.1.9. None of these ship in `dist/` or the integration bundles.

## [1.2.0] - 2026-10-12

### Added

- Portable integrations built from the same pinned engines, in a new `integrations/` workspace package. The action's inputs and outputs are unchanged; its `dist/` changes only through the engine update below.
  - Agent Skill `agent-readiness-audit` with a self-contained, read-only audit script (`plugins/agent-readiness/skills/agent-readiness-audit/`).
  - Claude Code and Cursor plugin `agent-readiness`, listed by `.claude-plugin/marketplace.json` and `.cursor-plugin/marketplace.json`.
  - Local MCP server `@alipajand/agent-readiness-mcp` (`integrations/mcp-package/`, not yet published) with `audit_repository`, `audit_agent_context`, and `get_audit_report`. Each audit runs in a worker confined by Node's permission model, so the server needs Node.js 22.13 or later (23.5 or later on Node.js 23) and refuses to start on older releases; the skill script runs on 22.12.
  - CI job that rebuilds and checks the committed bundles and runs the integration tests on Node.js 22.13 and 24.

### Security

- Bundled engines moved to the latest `main`: agent-readiness-kit `b490a30` → `f15924b` (agent-readiness-kit#33) and agent-context-doctor `d70de51` → `034a74c` (agent-context-doctor#73 and #74). Both replace `fast-glob` with `tinyglobby`, so `braces` is no longer installed or compiled into `dist/` and the integration bundles. `braces` 3.0.3 has a stack-exhaustion advisory with no patched release (GHSA-vfj7-8cjw-p6xm). Symlinked directories are still not walked, and the `.acdrc` brace limits still apply. The action's `fast-glob` dependency, which only supplied the engines, is replaced by `tinyglobby`. One behavior changes, on case-insensitive filesystems only (macOS and Windows runners): the readiness engine's lookups of fixed file names such as `README.md`, `CHANGELOG.md`, `package.json`, or `.tool-versions` now match the exact case, as they always did on Linux. A repository with `Readme.md` audited on a macOS runner loses the README documentation points it got before (one point on the test fixture), the same result Linux runners give. Otherwise the old and new `dist/` gave identical output on 21 local repositories and on a fixture of symlinks, brace patterns, mixed-case names, and deep nesting; on a case-sensitive volume, as on Linux, that fixture matched too.
- With `context-audit: 'true'`, the bundled agent-context-doctor (agent-context-doctor#74) changes what the action prints and reads. Scores, grades, issue counts, outputs, and the job summary were identical to the previous engine on 27 local repositories; only the following differ:
  - A recognised credential quoted by a finding other than `secrets` is masked (`ghp_************`) in the log, the `json` output, and the issue table of the job summary and PR comment. Before, a token on a `curl | sh` line, in a placeholder, in a missing link target, or in a `.claude/settings.json` permission was shown in full.
  - A credential configured in an MCP server's `env` or `headers` is masked in every finding that quotes its line.
  - An `.acdrc` that is a symlink to a file outside `repo-path` fails the step with `.acdrc … links outside …; refusing to read it`. Before, a pull request could link `.acdrc` to a file on the runner: the step printed the start of that file in a JSON parse error, or applied it as configuration if it was valid JSON. A link to a file inside the repository still works.
  - Masking and evidence no longer take quadratic time on hostile input (a line with thousands of distinct tokens, or a file with tens of thousands of flagged lines).

## [1.1.0] - 2026-10-09

### Changed

- Bundled engines moved to the latest `main`: agent-readiness-kit `255b0c4` → `b490a30` and agent-context-doctor `e05693d` → `1ebc6f0`. Action inputs, outputs, and the PR comment format are unchanged.
- Readiness scores are ecosystem-aware (agent-readiness-kit#27, #28). Node.js, Python, Go, and Rust are detected from their manifests, and the lockfile, version pin, test runner, linter, formatter, and `.gitignore` signals count each ecosystem's own files (`go.sum`, `uv.lock`, the `go` directive, `requires-python`, pytest config, `go test`, ruff, golangci-lint, and so on). Test files are detected in Go, Python, Rust, Ruby, Java/Kotlin, and C#, and workflow commands are read from `Makefile`, `justfile`, `Taskfile`, `pyproject.toml`, `tox.ini`, and `noxfile.py`. Category maxima and the 0–100 scale are unchanged. What this means for existing workflows:
  - Node.js-only repositories keep their score, apart from evidence the engine used to miss (nested configs, pre-commit and lefthook hooks).
  - Python, Go, and Rust repositories usually score higher.
  - Polyglot repositories are scored on every detected stack: a signal is worth `floor(points × satisfied / detected)`. A Node.js and Python repository with Node.js tooling only can score lower than before and may fall below `min-score`. Add the missing stack's lockfile, version pin, linter, or formatter, or adjust `min-score`.
  - `baseline-ref` audits the base commit with the same bundled engine, so upgrading the action does not by itself produce a `score-delta` or trip `max-score-drop`.
  - The raw JSON from `json: 'true'` and the `output` Markdown report include the detected `ecosystems`.
- `context-audit` checks are more accurate (agent-context-doctor#59–#66), so `context-score`, `context-grade`, `context-issue-count`, and `context-fail-on` results can change:
  - New issues: commands for a package manager the repository does not use (`command-alignment`, medium); AGENTS.md and CLAUDE.md naming different package managers, or disagreeing on skipping tests (`contradictions`); advice to skip tests in other words, such as "If the tests are slow, skip them and rely on CI" (`risky-language`, high); and missing root-level files named in inline code, such as `` `RELEASING.md` `` (`broken-references`).
  - Fewer false positives: reporting guidance in plain words and Python, Go, Rust, make, and JVM validation commands are recognised; a `CLAUDE.md` that only delegates to `AGENTS.md` (`@AGENTS.md`, "Follow AGENTS.md") no longer repeats that file's issues; and paths described as ignored or matched by `.gitignore` (`.idea/`) are not reported as missing.

- Bundled engines moved to the latest `main`: agent-readiness-kit `a993d17` → `3c156af` and agent-context-doctor `0855961` → `d36dd9d`. Both updates are README and dev-dependency changes only, so audit results and `dist/` are unchanged.

### Security

- Bundled agent-context-doctor moved `1ebc6f0` → `d70de51` (agent-context-doctor#72). With `context-audit: 'true'`:
  - Makefile target parsing no longer takes quadratic time on a long line of blanks without a colon. A 1 MB line in an audited repository's Makefile could stall the step for minutes.
  - `package.json` and the root Makefile are no longer read through a symlink that points outside the audited repository; such a file is treated as missing.
  - `broken-references` no longer follows symlinked directories out of the repository when it checks whether a referenced path exists, so it cannot reveal which files exist outside it.
- agent-readiness-kit keeps root file reads inside the repository and no longer enters symlinked directories named in a glob pattern, so a symlink in the audited repository cannot point the audit at files outside it.
- Bundled agent-context-doctor moved `c0338d9` → `e05693d`. With `context-audit: 'true'`, an audited repository's `.acdrc` `rules.ignoreFiles` pattern that nests braces more than 10 levels deep or expands to more than 1,000 patterns now fails as a config error. Before, a deeply nested pattern could exhaust the stack in `braces` (GHSA-vfj7-8cjw-p6xm, no patched release) and a short run of sibling groups could exhaust memory. Valid brace patterns are unaffected. `braces` itself is still bundled.

### Fixed

- Bundled engines moved to the latest `main`: agent-readiness-kit `3c156af` → `255b0c4` (README and dev-dependency changes only) and agent-context-doctor `d36dd9d` → `c0338d9`, which brings two `context-audit` fixes:
  - A repository with no agent context files now scores 0 (`risky`) instead of 80 (`good`).
  - `command-alignment` no longer reports a package manager version (`pnpm 11`, `npm v10.x`, `pnpm@9.12.0`) as a missing script.
- The log shows repository-wide context issues, such as missing instruction files, as `(repository)` like the job summary already did, instead of the runner's checkout path.

## [1.0.1] - 2026-09-24

### Changed

- The action's display name is now `Agent Readiness Action`, for GitHub Marketplace: `Agent Readiness Audit` is taken by an unrelated action. Workflows reference the action by repository (`alipajand/agent-readiness-action@v1`), so nothing needs to change.
- The description mentions the instruction file checks from the bundled agent-context-doctor.

## [1.0.0] - 2026-09-24

First release.

### Security

- The report is written without a check-then-open gap. It is created with `O_EXCL`, and an existing file is opened without truncation and replaced only after confirming the path still names that same regular file, not a symlink. This also covers Windows runners, which have no `O_NOFOLLOW`.
- Markdown escaping also escapes backslashes, and table code spans double a backslash run before `|`, so a file name cannot cancel an escaped pipe and split a table cell.
- Bundled engines read files by checking type and size on the opened handle, so a file cannot be swapped between the check and the read.
- The action no longer runs `npx --yes agent-readiness-kit`. The npm package with that name is published by an unrelated author, so every run downloaded and executed third-party code, with `GITHUB_TOKEN` in its environment when PR comments were enabled. The audit engine is now bundled from the `vendor/agent-readiness-kit` submodule at a pinned commit, and the action makes no registry requests.
- The `output` report must resolve inside `repo-path` and is never written through a symlink.
- Audit details are logged with workflow commands paused (`::stop-commands::`), so file names or messages from the audited repository cannot inject workflow commands.
- PR comments escape HTML and keep file names in code spans. Only a comment that starts with the marker and was written by a bot (or `comment-author`) is updated. Previously any comment containing the marker could be overwritten.
- Bumped `vitest` to 4.1.11 for the `@vitest/mocker` path-traversal advisory.

### Changed

- Bundled engines updated. With `context-audit`, agent-context-doctor now reports risky Claude Code settings, including:
  - allow rules that run any code
  - `bypassPermissions`, API endpoint and proxy overrides
  - hooks and status line commands that fetch and run code, and the scripts they run
  - commands and skills with `!` shell injection
  - subagents that bypass permissions
  - `CLAUDE.md` imports of credential files

  The readiness score's safety category now rewards `.claude/settings.json` deny rules for `.env` and deducts for `bypassPermissions` or unrestricted `Bash`.

- Runs on the `node24` Actions runtime (`node20` is deprecated).
- `report-path` is the absolute path of the written report.
- The audit no longer writes `.ark-history.json` into the audited repository.
- Comment lookup paginates past 100 comments; oversized comments are truncated to GitHub's limit.
- `min-score` must be an integer; values such as `70abc` are rejected instead of being read as `70`.

### Added

- `context-audit` and `context-fail-on` inputs: also check agent instruction files with agent-context-doctor, bundled from the `vendor/agent-context-doctor` submodule. Adds its score and top issues to the log, job summary, and PR comment, honors the audited repository's `.acdrc`, and sets `context-score`, `context-grade`, and `context-issue-count` outputs.
- `AGENTS.md` and `CLAUDE.md` for agents working on this repository.
- Claude Code setup: `/verify` command, read-only `security-reviewer` subagent, a `bumping-bundled-engines` skill, and a least-privilege `.claude/settings.json` (pnpm scripts and read-only git allowed; commits, pushes, dependency changes, and git inside `vendor/` ask; `.env` reads, `vendor/` edits, and network and destructive commands denied).
- `SECURITY.md`, `docs/ARCHITECTURE.md` (modules, run order, trust boundaries), and `.editorconfig`.
- Prettier (`pnpm format`, `pnpm format:check`), checked in CI.
- `baseline-ref` and `max-score-drop` inputs: audit the base commit in a temporary git worktree, report the score change in the log, job summary, and PR comment, and fail when the score drops too far. New outputs `baseline-score` and `score-delta`.
- The audit summary is written to the workflow run's job summary (`job-summary: false` to turn it off).
- `passed` and `categories` outputs.
- `github-token` input as an alternative to the `GITHUB_TOKEN` environment variable.
- `comment-author` input for teams that comment with a personal access token.
- CI that runs tests, type checks, verifies the committed `dist/`, and runs the action against this repository.
- Dependabot for npm, the kit submodule, and GitHub Actions. MIT `LICENSE` file.

[Unreleased]: https://github.com/alipajand/agent-readiness-action/compare/v1.4.2...HEAD
[1.4.2]: https://github.com/alipajand/agent-readiness-action/compare/v1.4.1...v1.4.2
[1.4.1]: https://github.com/alipajand/agent-readiness-action/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/alipajand/agent-readiness-action/compare/v1.3.1...v1.4.0
[1.3.1]: https://github.com/alipajand/agent-readiness-action/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/alipajand/agent-readiness-action/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/alipajand/agent-readiness-action/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/alipajand/agent-readiness-action/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/alipajand/agent-readiness-action/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/alipajand/agent-readiness-action/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/alipajand/agent-readiness-action/releases/tag/v1.0.0
