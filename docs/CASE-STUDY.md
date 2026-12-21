# Case study: one release cycle of the agent readiness tools

This is a record of one release cycle (December 2026) of the action and its three engines: what was
found, what changed, and how each change was checked before users got it. Every claim links to a
pull request, release, or run. Results are from the maintainer's own repositories. No other project
has adopted the tools yet, so none is claimed.

## What the tools are for

The action runs three deterministic engines on a pull request: a readiness score
(agent-readiness-kit), a check of the instruction files agents follow (agent-context-doctor), and,
since v1.3.0, a list of changed files that need a human reviewer (agent-pr-reviewer-lite). They point
a reviewer at what to look at. They do not decide whether a change is safe.

## 1. A security fix found by auditing our own code

An audit of the action before this cycle's feature work found that the baseline comparison could be
steered by the pull request it was checking. The action audits the base commit in a temporary git
worktree. A pull request could add a bare git repository to a subdirectory. git's repository
discovery would then pick that repository up, and its configuration can run commands, for example
through `core.sshCommand` during a lazy fetch.

- **Fix** ([v1.2.1](https://github.com/alipajand/agent-readiness-action/releases/tag/v1.2.1),
  [#88](https://github.com/alipajand/agent-readiness-action/pull/88)): every git call runs with
  `safe.bareRepository=explicit` and `core.hooksPath=/dev/null`. These are appended after the
  runner's own git configuration entries, not in place of them. The baseline refuses to run on git
  older than 2.38, which ignores the first setting.
- **Test:** `tests/gitSafety.spec.ts` plants a bare repository whose `core.sshCommand` writes a
  marker file. The test fails without the hardening and passes with it.
- **Rejected alternative:** `GIT_NO_LAZY_FETCH` also blocks the attack, but it broke
  `git worktree add` in blobless clones, a common CI setup. This was reproduced before the option was
  dropped.
- The same review hardened agent-pr-reviewer-lite's git calls and agent-context-doctor's credential
  masking in their 1.1.0 releases.

## 2. A feature shipped behind an opt-in input

v1.3.0 added `pr-risk`. It is off by default, so existing workflows are unchanged. When it fails to
run, it reports a warning instead of failing the job, unless the workflow opts into
`pr-risk-fail-on`. Its configuration and CODEOWNERS are read from the base commit, so a pull request
cannot change the rules that review it. The action downloads nothing at run time; the engine is
bundled.

## 3. Checking each release in a real workflow before moving `v1`

Workflows that use `@v1` get whatever the tag points to, so the tag moved only after a release ran in
ci-kit's own CI:

| Release | Consumer run                                               | Result                                                                                                             |
| ------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| v1.2.1  | [ci-kit#160](https://github.com/alipajand/ci-kit/pull/160) | Baseline 87, score 87, context 100/100: identical to v1.2.0                                                        |
| v1.3.0  | [ci-kit#161](https://github.com/alipajand/ci-kit/pull/161) | Same scores. `pr-risk` in reporting mode flagged the workflow change as high and did not fail the job, as designed |
| v1.3.1  | [ci-kit#163](https://github.com/alipajand/ci-kit/pull/163) | Same scores and the same `pr-risk` result with the 1.1.1 engines                                                   |
| v1.4.0  | [ci-kit#164](https://github.com/alipajand/ci-kit/pull/164) | Same scores and the same `pr-risk` result with the 1.2.0 engines                                                   |
| v1.4.1  | [ci-kit#168](https://github.com/alipajand/ci-kit/pull/168) | Same scores and the same `pr-risk` result with the linear-time engines (security release)                          |
| v1.4.2  | [ci-kit#175](https://github.com/alipajand/ci-kit/pull/175) | Same scores, context 100/100 under `context-fail-on: medium`, and the same `pr-risk` result with doctor 1.3.1      |
| v1.4.3  | [ci-kit#177](https://github.com/alipajand/ci-kit/pull/177) | Same scores, context 100/100 under `context-fail-on: medium`, and the same `pr-risk` result with doctor 1.4.0      |

All seven pull requests were closed without merging. ci-kit pins a commit, so adopting a release there
is ci-kit's own decision.

## 4. Running the engines on more repositories

The 1.1.0 engines were then run, read-only, on 14 of the maintainer's repositories: product apps,
sites, and organization profile repositories, 13 of them private. No engine crashed, and no run
changed a file in the audited repository. The runs did find false positives, several of which
reproduced on small synthetic fixtures:

- agent-context-doctor read prohibitions ("Do not leave TODO comments") as placeholders. It reported
  files that an instruction says were removed, `mdc:` links, and `bun.lock` as a script, and it
  treated a "YOLO mode" menu item as a permission bypass. A clean ten-line fixture scored 2/100.
- agent-pr-reviewer-lite rated test files as high-risk auth, billing, or security code, and rated
  environment-gated test skips as high.
- agent-readiness-kit missed a `type-check` script, a formatter configured in a nested
  `pyproject.toml`, and BuildKit's per-Dockerfile ignore files.

These were fixed in the 1.1.1 releases, each with regression tests that failed before the fix:
[kit#63](https://github.com/alipajand/agent-readiness-kit/pull/63),
[doctor#102](https://github.com/alipajand/agent-context-doctor/pull/102), and
[reviewer#71](https://github.com/alipajand/agent-pr-reviewer-lite/pull/71). The ten-line context
fixture went from 2/100 to only its expected findings.

Review of the fixes mattered as much as the fixes themselves. The first version of the reviewer
change would have let a high finding drop below the default `--fail-on high` gate in three ways:

- a test file renamed out of the test suite;
- a `skipIf(` whose condition is on the next line;
- `test.skip(title, body)` with a referenced callback.

Automated review caught all three before merge, and each now has a test that keeps it high. The
same review found that a crafted script name could overflow the stack while rendering the Markdown
report.

The 1.1.1 engines shipped in action
[v1.3.1](https://github.com/alipajand/agent-readiness-action/releases/tag/v1.3.1). `v1` moved to it
after [ci-kit#163](https://github.com/alipajand/ci-kit/pull/163) matched v1.3.0's results. Three
narrow false negatives found in the bundled 1.1.1 code are tracked in
[kit#66](https://github.com/alipajand/agent-readiness-kit/issues/66) and
[doctor#106](https://github.com/alipajand/agent-context-doctor/issues/106).

Findings that need a scoring or design decision were filed as issues instead of patched:
[kit#61](https://github.com/alipajand/agent-readiness-kit/issues/61),
[kit#62](https://github.com/alipajand/agent-readiness-kit/issues/62),
[doctor#100](https://github.com/alipajand/agent-context-doctor/issues/100),
[doctor#101](https://github.com/alipajand/agent-context-doctor/issues/101),
[reviewer#70](https://github.com/alipajand/agent-pr-reviewer-lite/issues/70).

## 5. Running the engines on public repositories

To check the tools against projects their author has no part in, the 1.1.0 engines were run
read-only on 26 active public repositories (800 to 15k stars) that commit agent instruction files.
Nothing was posted to any of them.

- agent-context-doctor found stale instructions that a reviewer could confirm by hand in 6 of them.
  Examples are paths to files that were moved or split, a removed workflow, and Make targets that
  do not exist.
- It also scored 0/100 on 8 of the 12 repositories looked at most closely, mostly from false
  positives: nested projects checked against the root, files that are not meant to exist yet,
  language idioms such as Rust's `todo!()`, and negation written as ❌ bullets.
  The remaining classes are tracked in
  [doctor#103](https://github.com/alipajand/agent-context-doctor/issues/103).

So the context score is not yet reliable on large or unfamiliar repositories. Its individual
findings are more useful than its total, and the adoption guide recommends report-only mode until a
team has checked them.

## 6. Distribution: what is published and what is not

- The action is in the GitHub Actions Marketplace (v1.4.3 is the latest release, and `v1` points to it).
- The MCP server is on npm and in the MCP Registry at 0.1.8, with the current engines, published
  2026-12-21 from tag `integrations-v0.1.8` by `publish-mcp.yml` with npm trusted publishing and
  provenance. Integrations 0.1.3 to 0.1.7 were tagged on GitHub and never published.
- The three engines are on npm with provenance: `@alipajand/agent-readiness-kit` 1.2.3,
  `@alipajand/agent-context-doctor` 1.4.0, and `@alipajand/agent-pr-reviewer-lite` 1.2.2 (first
  published 2026-12-20). Each was published by its repository's `publish.yml` from the release tag,
  with a temporary token for the first publish; the registry copy matches the tarball the build job
  tested, and the install instructions now use npm.

## Lessons

- **Run the tools on repositories you did not write them against.** The fixtures were written
  alongside the rules and passed. The false positives above only appeared on real repositories.
- **Prefer a narrow guard you can test to a broad switch.** `GIT_NO_LAZY_FETCH` looked safer but
  broke a common CI setup. The narrower `safe.bareRepository` setting closes the same hole, and a
  test proves it.
- **Move floating tags on evidence, not on green unit tests.** Each `v1` move links a consumer run.
