import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { reviewChanges } from '../vendor/agent-pr-reviewer-lite/src/review.js';
import { gitVersionOutput, supportsBareRepositoryGuard } from './gitSafety';
import type { ReviewResult } from '../vendor/agent-pr-reviewer-lite/src/review.js';
import type { RiskFinding, RiskLevel } from '../vendor/agent-pr-reviewer-lite/src/types.js';

export type { ReviewResult, RiskFinding, RiskLevel };

const RISK_ORDER: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2 };

export function isRiskLevel(value: string): value is RiskLevel {
  return value === 'low' || value === 'medium' || value === 'high';
}

/** The base and head commits of a pull request, from the workflow's event payload. */
export interface PullRequestRefs {
  base: string;
  head: string;
  /** The pull request number, for the fetch command in error messages. */
  number?: number;
  eventName: 'pull_request' | 'pull_request_target';
}

const SHA = /^[0-9a-f]{40}([0-9a-f]{24})?$/;

/**
 * Base and head SHAs of the pull request that triggered the run, or null for
 * other events. Only `pull_request` and `pull_request_target` payloads are
 * read; the SHAs come from GitHub, not from the pull request's files.
 */
export function pullRequestRefs(
  eventName: string | undefined = process.env.GITHUB_EVENT_NAME,
  eventPath: string | undefined = process.env.GITHUB_EVENT_PATH,
): PullRequestRefs | null {
  if (eventName !== 'pull_request' && eventName !== 'pull_request_target') return null;
  if (!eventPath) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(readFileSync(eventPath, 'utf8'));
  } catch {
    return null;
  }
  const pr = (
    payload as {
      pull_request?: { number?: unknown; base?: { sha?: unknown }; head?: { sha?: unknown } };
    }
  ).pull_request;
  const base = pr?.base?.sha;
  const head = pr?.head?.sha;
  if (typeof base !== 'string' || typeof head !== 'string') return null;
  if (!SHA.test(base) || !SHA.test(head)) return null;
  const number = pr?.number;
  return {
    base,
    head,
    eventName,
    ...(typeof number === 'number' && Number.isSafeInteger(number) && number > 0 ? { number } : {}),
  };
}

/** Why a commit is missing from the checkout, and the safe way to fetch it. */
function missingCommitMessage(name: 'base' | 'head', sha: string, refs: PullRequestRefs): string {
  const missing = `the pull request's ${name} commit ${sha} is not in the checkout.`;
  if (name === 'head' && refs.eventName === 'pull_request_target') {
    const ref = refs.number ? `refs/pull/${refs.number}/head` : 'refs/pull/<number>/head';
    return (
      `${missing} pull_request_target checks out the base branch. Fetch the head commit without ` +
      `checking it out: git fetch --no-tags origin +${ref}. Never check out a pull request's ` +
      'head in pull_request_target, where the job has secrets and a write token.'
    );
  }
  return `${missing} Check out with fetch-depth: 0 so both commits are available.`;
}

/** Top-level directory of the git repository that contains `dir`. */
function gitRoot(dir: string): string {
  return execFileSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: dir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function hasCommit(root: string, sha: string): boolean {
  try {
    execFileSync('git', ['cat-file', '-e', '--end-of-options', `${sha}^{commit}`], {
      cwd: root,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Review the files a pull request changes with the agent-pr-reviewer-lite
 * engine bundled from `vendor/agent-pr-reviewer-lite`.
 *
 * The diff is `base...head` (the pull request's "Files changed"), and the
 * reviewer's config and CODEOWNERS are read from the base commit, never from
 * the pull request's checkout, so a pull request cannot weaken its own review.
 * Only git reads run: nothing from the repository is executed.
 */
export function runPrReview(
  repoPath: string,
  refs: PullRequestRefs,
  workspace: string = process.env.GITHUB_WORKSPACE ?? process.cwd(),
): ReviewResult {
  const version = gitVersionOutput();
  if (version !== null && !supportsBareRepositoryGuard(version)) {
    // Without safe.bareRepository, git could use a repository planted under repo-path.
    throw new Error(
      `pr-risk needs git 2.38 or later to keep a pull request's files from configuring git; this runner has ${version.trim()}.`,
    );
  }
  const root = gitRoot(path.resolve(workspace, repoPath));
  for (const [name, sha] of [
    ['base', refs.base],
    ['head', refs.head],
  ] as const) {
    if (!hasCommit(root, sha)) throw new Error(missingCommitMessage(name, sha, refs));
  }
  return reviewChanges({ base: refs.base, head: refs.head, configRef: refs.base, cwd: root });
}

/** True when the overall risk is at or above `level`. */
export function riskAtOrAbove(result: ReviewResult, level: RiskLevel): boolean {
  return RISK_ORDER[result.report.overallRisk] >= RISK_ORDER[level];
}

/** Findings ordered high → low, then by file, for summaries that show the first few. */
export function findingsBySeverity(result: ReviewResult): RiskFinding[] {
  return [...result.report.findings].sort(
    (a, b) =>
      RISK_ORDER[b.severity] - RISK_ORDER[a.severity] ||
      (a.file < b.file ? -1 : a.file > b.file ? 1 : 0),
  );
}
