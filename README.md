# agent-readiness-action

[![version](https://img.shields.io/github/v/release/alipajand/agent-readiness-action?label=version&color=blue)](https://github.com/alipajand/agent-readiness-action/releases)
[![CI](https://github.com/alipajand/agent-readiness-action/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/alipajand/agent-readiness-action/actions/workflows/ci.yml)
[![CodeQL](https://github.com/alipajand/agent-readiness-action/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/alipajand/agent-readiness-action/actions/workflows/codeql.yml)
[![license](https://img.shields.io/github/license/alipajand/agent-readiness-action?color=blue)](LICENSE)

A GitHub Action that checks how ready a repository is for AI coding agents such as Claude Code, Cursor, Codex, and Copilot. It runs three bundled engines: a 0–100 readiness score, an audit of the agent instruction files and settings, and a review of which files in a pull request need a human reviewer. Results appear in the log, the job summary, file annotations, and an optional PR comment, and each can fail the build at its own threshold.

## Why it exists

The three engines answer separate questions about the same repository, and running them as CLIs in CI means fetching code at run time. The action bundles them at pinned, reviewed commits, so a workflow downloads and executes nothing from a package registry, and it is built to run safely on pull requests from contributors you do not fully trust. There are no external API calls other than the optional PR comment, no telemetry, and no LLM calls.

## Installation

Reference the action from a workflow. `@v1` moves to each release after it passes a real consumer workflow; pin a full commit SHA instead to review every change first.

```yaml
- uses: alipajand/agent-readiness-action@v1
```

It needs a checkout and `contents: read`. PR comments, baselines, and pull request review need more; see [Permissions](docs/USAGE.md#permissions).

## Example

```yaml
# .github/workflows/agent-readiness.yml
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
          fetch-depth: 0 # pr-risk needs the base and head commits
          persist-credentials: false
      - uses: alipajand/agent-readiness-action@v1
        with:
          context-audit: 'true' # also audit the instruction files
          pr-risk: 'true' # flag files that need a human reviewer; report only
```

On a pull request, the log shows each engine's result in its own group (trimmed from this repository's own CI; the job summary carries the same results as Markdown):

```text
🟢 Agent-readiness score: 98/100
Category breakdown:
  🟢 Agent instructions: 20/20
  🟡 Safety boundaries: 11/15
      ❌ .env.example not found
  🔴 Prompt assets: 0/10
      ❌ No docs/prompts or .cursor/rules prompt assets found
  ...
Agent context quality: 92/100 (excellent) — 0 high, 1 medium, 0 low
  [medium] CLAUDE.md:16 — Instruction references a file that does not exist: ".claude/settings.local.json"
Pull request risk: high — 1 finding in 2 changed files (568bddd...4f5409c)
  [high] .github/workflows/publish-mcp.yml — CI/CD pipeline changed: CI/CD file '.github/workflows/publish-mcp.yml' was added — ...
```

The flagged file also gets an annotation. Nothing fails until you add a threshold such as `min-score: '70'`, `context-fail-on: 'high'`, or `pr-risk-fail-on: 'high'`. [docs/ADOPTING.md](docs/ADOPTING.md) goes from this report-only run to merge-blocking checks one input at a time.

## Key capabilities

- **Readiness score** from [agent-readiness-kit](https://github.com/alipajand/agent-readiness-kit), with a minimum score (`min-score`) and a baseline comparison that blocks pull requests that lower it (`baseline-ref`, `max-score-drop`).
- **Instruction-file audit** from [agent-context-doctor](https://github.com/alipajand/agent-context-doctor) (`context-audit`): placeholders, risky directives, contradictions, stale commands, secrets, hidden Unicode, and risky Claude Code and MCP configuration.
- **Pull request review** from [agent-pr-reviewer-lite](https://github.com/alipajand/agent-pr-reviewer-lite) (`pr-risk`): auth, billing, migrations, CI, agent permissions, keys, skipped tests, and new dependencies, with CODEOWNERS. Its config and CODEOWNERS are read from the base commit, so a pull request cannot weaken its own review.
- **One PR comment**, updated in place, plus job summary, annotations, an optional Markdown report, and outputs for later steps.
- **Safe on untrusted pull requests:** no runtime downloads, writes confined to `repo-path`, workflow commands paused while audited text is logged, and only its own comment is ever edited ([SECURITY.md](SECURITY.md)).

## Limitations

- The engines are deterministic pattern checks, and their known false positives apply here: readiness totals are capped at 100 and some categories expect specific layouts ([kit #61](https://github.com/alipajand/agent-readiness-kit/issues/61), [#62](https://github.com/alipajand/agent-readiness-kit/issues/62)); context scores can be far too low on large repositories with nested projects ([context-doctor #103](https://github.com/alipajand/agent-context-doctor/issues/103)); pull request review flags ordinary domain words such as `payments` or `plans` in paths ([reviewer #70](https://github.com/alipajand/agent-pr-reviewer-lite/issues/70)). Start in report-only mode and read the findings before adding thresholds.
- Engine fixes reach your workflow only when a new action release bundles them.
- `pr-risk` runs only on `pull_request` and `pull_request_target` events, and `comment-on-pr` only on `pull_request`; fork pull requests get no write token for comments.
- A passing run is not a review. The checks point a reviewer at what to look at.

## Documentation

- [Workflow recipes](docs/USAGE.md): thresholds, PR comments, baselines, pull request review, reports, monorepos, permissions
- [Inputs and outputs](docs/REFERENCE.md)
- [Adoption guide](docs/ADOPTING.md) and [case study](docs/CASE-STUDY.md) of one release cycle
- [Architecture](docs/ARCHITECTURE.md): run order and trust boundaries
- [Contributing](CONTRIBUTING.md) and development setup, [security policy](SECURITY.md), [changelog](CHANGELOG.md), [release runbook](docs/RELEASE.md)

### Outside GitHub Actions

The kit and context-doctor engines are also packaged for local use by AI coding agents. The scanner is read-only and offline; the agent that runs it may send results to its model provider ([security model](docs/integrations/SECURITY-MODEL.md)).

- **Agent Skill** `agent-readiness-audit` for Claude Code, Cursor, Codex, and other skill clients: [docs/integrations/SKILL-USAGE.md](docs/integrations/SKILL-USAGE.md)
- **Claude Code and Cursor plugin** `agent-readiness`: [docs/integrations/PLUGINS.md](docs/integrations/PLUGINS.md)
- **Local MCP server** `@alipajand/agent-readiness-mcp` (0.1.8 on npm and in the MCP Registry): [integrations/mcp-package/README.md](integrations/mcp-package/README.md)

[docs/distribution/README.md](docs/distribution/README.md) lists what is published where, and [docs/PUBLISHING-MATRIX.md](docs/PUBLISHING-MATRIX.md) the status per directory.

## Part of Agent Readiness

Four deterministic, local-first tools for repositories that AI coding agents work in:

| Tool                                                                              | What it answers                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [agent-readiness-kit](https://github.com/alipajand/agent-readiness-kit) (`ark`)   | Is this repository ready for coding agents?                         |
| [agent-context-doctor](https://github.com/alipajand/agent-context-doctor) (`acd`) | Are the agent instruction files and settings specific and safe?     |
| [agent-pr-reviewer-lite](https://github.com/alipajand/agent-pr-reviewer-lite)     | Which files in this pull request need a human reviewer?             |
| [agent-readiness-action](https://github.com/alipajand/agent-readiness-action)     | All three in one GitHub Action, plus an Agent Skill and MCP server. |

## License

[MIT](LICENSE)
