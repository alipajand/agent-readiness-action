# Inputs and outputs

The names and defaults below are the action's public contract, defined in
[`action.yml`](../action.yml). See [USAGE.md](USAGE.md) for workflows that use them.

## Inputs

| Input                 | Default | Description                                                                                                                                                                      |
| --------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `repo-path`           | `.`     | Path to the repository or subdirectory to audit. Relative paths are resolved from the GitHub Actions workspace root.                                                             |
| `min-score`           | `0`     | Minimum acceptable score (0–100). Checked when `fail-on-threshold` is `true`.                                                                                                    |
| `output`              | `''`    | Write a Markdown report to this path. Relative paths are resolved under `repo-path`, and the result must stay inside `repo-path`. The report is never written through a symlink. |
| `json`                | `false` | Echo the raw JSON audit output to the Actions log.                                                                                                                               |
| `comment-on-pr`       | `false` | Post or update a PR comment. Only runs on `pull_request` events. Requires a token with `pull-requests: write` and `issues: write`.                                               |
| `github-token`        | `''`    | Token for the PR comment, usually `${{ github.token }}`. Falls back to the `GITHUB_TOKEN` environment variable.                                                                  |
| `comment-author`      | `''`    | Only update an earlier summary comment written by this login. Defaults to any bot account.                                                                                       |
| `baseline-ref`        | `''`    | Git ref to compare against, usually `${{ github.event.pull_request.base.sha }}`. Audited in a temporary worktree; needs `fetch-depth: 0`.                                        |
| `max-score-drop`      | `''`    | Fail when the score is more than this many points below the `baseline-ref` score (`0` fails on any drop). Requires `baseline-ref`.                                               |
| `job-summary`         | `true`  | Write the audit summary to the workflow run's job summary.                                                                                                                       |
| `context-audit`       | `false` | Also check agent instruction files with the bundled agent-context-doctor.                                                                                                        |
| `context-fail-on`     | `''`    | Fail when agent-context-doctor finds an issue at or above `low`, `medium`, or `high`. Requires `context-audit`.                                                                  |
| `pr-risk`             | `false` | On `pull_request` and `pull_request_target` events, flag the changed files that need human review with the bundled agent-pr-reviewer-lite. Needs `fetch-depth: 0`.               |
| `pr-risk-fail-on`     | `''`    | Fail when the pull request's overall risk is at or above `low`, `medium`, or `high`. Empty reports without failing. Requires `pr-risk`.                                          |
| `pr-risk-annotations` | `true`  | Annotate each flagged file (high as warnings, lower as notices; the first 20).                                                                                                   |
| `fail-on-threshold`   | `true`  | Fail the step when the score is below `min-score`.                                                                                                                               |

## Outputs

| Output                  | Description                                                                       |
| ----------------------- | --------------------------------------------------------------------------------- |
| `score`                 | Final agent-readiness score (0–100).                                              |
| `report-path`           | Absolute path of the written Markdown report, or empty when `output` was not set. |
| `passed`                | `"true"` when the score is at least `min-score`, otherwise `"false"`.             |
| `categories`            | JSON array of category scores: `id`, `label`, `score`, `maxScore`.                |
| `baseline-score`        | Score at `baseline-ref` (only when `baseline-ref` is set).                        |
| `score-delta`           | Score minus the baseline score (only when `baseline-ref` is set).                 |
| `context-score`         | agent-context-doctor score, when `context-audit` is `true`.                       |
| `context-grade`         | agent-context-doctor grade: `excellent`, `good`, `needs-work`, or `risky`.        |
| `context-issue-count`   | Number of agent-context-doctor issues.                                            |
| `pr-risk`               | Overall pull request risk (`low`, `medium`, `high`), when `pr-risk` ran.          |
| `pr-risk-finding-count` | Number of agent-pr-reviewer-lite findings, when `pr-risk` ran.                    |
