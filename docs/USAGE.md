# Workflow recipes

Each recipe is a complete job or the step to change. [ADOPTING.md](ADOPTING.md) walks through them
in order, from a report-only run to merge-blocking checks. Every input is listed in
[REFERENCE.md](REFERENCE.md).

## Basic audit

```yaml
name: Agent Readiness Audit

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: alipajand/agent-readiness-action@v1
```

## Fail below a minimum score

```yaml
- uses: alipajand/agent-readiness-action@v1
  with:
    min-score: '70'
    fail-on-threshold: 'true'
```

## Comment on pull requests

```yaml
permissions:
  contents: read
  pull-requests: write
  issues: write

steps:
  - uses: actions/checkout@v7
  - uses: alipajand/agent-readiness-action@v1
    with:
      comment-on-pr: 'true'
      min-score: '70'
      github-token: ${{ github.token }}
```

The action posts a single comment the first time and updates it on subsequent runs, so
there are no duplicate comments. It only updates a comment that starts with its hidden
marker and was written by a bot account, so pasting the marker into your own comment
does not make the action overwrite it. When commenting with a personal access token,
set `comment-author` to that account's login.

## Block pull requests that lower the score

```yaml
on:
  pull_request:

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0 # the base commit must be available
      - uses: alipajand/agent-readiness-action@v1
        with:
          baseline-ref: ${{ github.event.pull_request.base.sha }}
          max-score-drop: '0'
```

The action audits the base commit in a temporary git worktree, reports the change (`▼ -5 vs <sha>`) in the log, job summary, and PR comment, and fails when the score drops by more than `max-score-drop`.

## Also check the agent instruction files

```yaml
- uses: alipajand/agent-readiness-action@v1
  with:
    context-audit: 'true' # run the bundled agent-context-doctor
    context-fail-on: 'high' # fail on risky instructions, secrets, hidden characters, ...
```

With `context-audit`, the action also runs [agent-context-doctor](https://github.com/alipajand/agent-context-doctor) on the same path. Its score and top issues appear in the log, job summary, and PR comment. It honors the audited repository's `.acdrc`.

## Flag the files a pull request should have reviewed

```yaml
on: pull_request

permissions:
  contents: read

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0 # the review needs the pull request's base and head commits
          persist-credentials: false
      - uses: alipajand/agent-readiness-action@v1
        with:
          context-audit: 'true'
          pr-risk: 'true' # report only; add pr-risk-fail-on: high to block
```

With `pr-risk`, the action runs [agent-pr-reviewer-lite](https://github.com/alipajand/agent-pr-reviewer-lite)
on the pull request's `base...head` diff (the "Files changed" tab). Each flagged file gets an
annotation, and the log, job summary, and PR comment list the files with the rule, the reason,
and their CODEOWNERS owners. `agent-pr-reviewer-lite.config.json` (ignores, presets, extra
paths, rule severities) and CODEOWNERS are read from the base commit. A pull request that
edits them is reviewed with the base's version, and the edit itself is flagged
`reviewer-config-changed`.

Start in reporting mode. Once the findings look right for your repository, add
`pr-risk-fail-on: high` to fail the check (it still needs a human to decide whether the change
is acceptable; the check only makes sure someone looks). The review is skipped on events other
than `pull_request` and `pull_request_target`.

Fork pull requests work with the read-only token GitHub gives them: the review only reads git
objects, and annotations and the job summary need no write permission. Only `comment-on-pr`
needs `pull-requests: write`, which fork pull requests do not get on `pull_request`.

On `pull_request_target` the checkout is the base branch, so the pull request's head commit is
missing. Fetch it as git objects only, and never check it out: that job has secrets and a write
token, and a checked-out head would let the pull request's files run in it.

```yaml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0
    persist-credentials: false
- run: git fetch --no-tags origin "+refs/pull/${PR_NUMBER}/head"
  env:
    PR_NUMBER: ${{ github.event.pull_request.number }}
```

In reporting mode, a review that cannot run (for example a missing commit or a diff over
64 MiB) is a warning, the `pr-risk` outputs are empty, and the rest of the report is unchanged.
With `pr-risk-fail-on`, it fails the job, because the check could not be made.

## Write a Markdown report artifact

```yaml
steps:
  - uses: actions/checkout@v7

  - uses: alipajand/agent-readiness-action@v1
    with:
      output: 'docs/agent-readiness-report.md'

  - uses: actions/upload-artifact@v7
    with:
      name: agent-readiness-report
      path: docs/agent-readiness-report.md
```

## Audit a subdirectory or monorepo package

```yaml
- uses: alipajand/agent-readiness-action@v1
  with:
    repo-path: './packages/web'
```

## Permissions

Basic use (audit, log, and threshold check) only needs read access:

```yaml
permissions:
  contents: read
```

To post PR comments with `comment-on-pr: "true"`, the job additionally needs
`pull-requests: write` and `issues: write`, and the step must pass a token through the
`github-token` input (or the `GITHUB_TOKEN` environment variable):

```yaml
permissions:
  contents: read
  pull-requests: write
  issues: write
```

PR comments are created and updated through GitHub's issue-comment API
(`issues.listComments` / `issues.createComment` / `issues.updateComment`), which is
why `issues: write` is included alongside `pull-requests: write`.
