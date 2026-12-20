# Adopting the agent readiness checks

This guide takes a repository from a first, report-only run to checks that block a merge. Each step
is one change to one workflow file, and you can stop at any step.

The action bundles three engines. All are deterministic: they read files and git history, run no
code from the repository, call no model, and send no telemetry.

| Engine                                                                        | Question it answers                                                        | Action inputs                      |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------- |
| [agent-readiness-kit](https://github.com/alipajand/agent-readiness-kit)       | Can an AI coding agent find the docs, commands, and tests it needs?        | `min-score`, `baseline-ref`        |
| [agent-context-doctor](https://github.com/alipajand/agent-context-doctor)     | Are AGENTS.md, CLAUDE.md, and the agent rules accurate and safe?           | `context-audit`, `context-fail-on` |
| [agent-pr-reviewer-lite](https://github.com/alipajand/agent-pr-reviewer-lite) | Which files in this pull request need a human reviewer, and who owns them? | `pr-risk`, `pr-risk-fail-on`       |

The checks point a reviewer at what to look at. They do not prove a change is safe, and a passing
run is not a review.

## 1. Report only

Start with a run that cannot fail:

```yaml
name: Agent readiness

on: pull_request

permissions:
  contents: read

jobs:
  agent-readiness:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0 # baseline-ref and pr-risk need the base commit
          persist-credentials: false
      - uses: alipajand/agent-readiness-action@v1
        with:
          context-audit: 'true'
          pr-risk: 'true'
          baseline-ref: ${{ github.event.pull_request.base.sha }}
```

Every input not shown keeps its default. `min-score` is `0`, so the readiness score never fails the
job. `context-fail-on` and `pr-risk-fail-on` are empty, so
neither of those engines fails it either. The run writes the job summary, logs, and annotations for
the files in the pull request that need review.

Read a few runs before you change anything:

- **Readiness score:** each category lists what it found and what is missing. Missing items are
  suggestions; `ark fix` from agent-readiness-kit can scaffold the missing files locally.
- **Context issues:** each issue names the file, the line, and the rule. A finding that is wrong for
  your repository can be turned off in `.acdrc` (see agent-context-doctor's configuration docs).
- **Pull request risk:** each flagged file has a reason and, when CODEOWNERS covers it, its owners.
  Tune it in `agent-pr-reviewer-lite.config.json` (ignores, presets, extra paths, rule severities).
  The action reads that file from the base commit, so a change to it takes effect after it merges.

## 2. Hold the line

Block changes that make the repository worse, without requiring it to be good yet:

```yaml
max-score-drop: '0' # with baseline-ref: the score may not fall
context-fail-on: high # fail on high-severity context issues only
```

The baseline is audited with the same engine as the pull request, so an engine update does not by
itself count as a drop.

## 3. Set a floor

Once the score is where you want it, keep it there:

```yaml
min-score: '70' # pick a value a little below your current score
context-fail-on: medium
```

## 4. Require review of risky files

After the pull request risk findings look right for a few weeks, make them block:

```yaml
pr-risk-fail-on: high
```

A failed check means a person must look at the flagged files before merging. It does not mean the
change is wrong. With `pr-risk-fail-on` set, a review that cannot run (for example a shallow clone
without the base commit) also fails the job, because the check was not made.

## Upgrading

Pin `@v1` to get each release after it has passed a real consumer workflow, or pin a full commit SHA
and update it yourself. Engine updates can change scores and findings; each release's notes say
which, and the baseline comparison keeps `max-score-drop` fair across them.

## Outside GitHub Actions

The same engines run as CLIs from GitHub releases (each engine's README has the pinned command), as
an Agent Skill and Claude Code or Cursor plugin, and as an MCP server
([docs/integrations](integrations/)).

ci-kit validation.
