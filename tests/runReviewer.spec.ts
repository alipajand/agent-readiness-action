import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pullRequestRefs, riskAtOrAbove, runPrReview } from '../src/runReviewer';
import { formatPrRiskLog, formatPrRiskSection, truncate } from '../src/formatSummary';

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

function git(args: string[], cwd: string): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed:\n${r.stderr}`);
  return r.stdout.trim();
}

function write(dir: string, files: Record<string, string>): void {
  for (const [rel, content] of Object.entries(files)) {
    const full = join(dir, rel);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, content, 'utf8');
  }
}

/** A repository with `base` on main and `head` on a branch; returns the two SHAs. */
function pullRequest(
  base: Record<string, string>,
  head: Record<string, string>,
): { root: string; base: string; head: string } {
  const root = tempDir('ara-pr-');
  git(['init', '-q'], root);
  git(['config', 'user.email', 'ci@example.com'], root);
  git(['config', 'user.name', 'CI'], root);
  git(['config', 'commit.gpgsign', 'false'], root);
  git(['checkout', '-q', '-b', 'main'], root);
  write(root, { 'README.md': '# x\n', ...base });
  git(['add', '-A'], root);
  git(['commit', '-q', '-m', 'base'], root);
  const baseSha = git(['rev-parse', 'HEAD'], root);
  git(['checkout', '-q', '-b', 'feature'], root);
  write(root, head);
  git(['add', '-A'], root);
  git(['commit', '-q', '-m', 'head'], root);
  return { root, base: baseSha, head: git(['rev-parse', 'HEAD'], root) };
}

function eventFile(payload: unknown): string {
  const dir = tempDir('ara-event-');
  const file = join(dir, 'event.json');
  writeFileSync(file, JSON.stringify(payload));
  return file;
}

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

describe('pullRequestRefs', () => {
  it('reads base and head SHAs from pull_request and pull_request_target events', () => {
    const file = eventFile({ pull_request: { number: 7, base: { sha: A }, head: { sha: B } } });
    expect(pullRequestRefs('pull_request', file)).toEqual({
      base: A,
      head: B,
      number: 7,
      eventName: 'pull_request',
    });
    expect(pullRequestRefs('pull_request_target', file)).toEqual({
      base: A,
      head: B,
      number: 7,
      eventName: 'pull_request_target',
    });
    const odd = eventFile({ pull_request: { number: '7', base: { sha: A }, head: { sha: B } } });
    expect(pullRequestRefs('pull_request', odd)).not.toHaveProperty('number');
  });

  it('returns null for other events, missing payloads, and values that are not SHAs', () => {
    const file = eventFile({ pull_request: { base: { sha: A }, head: { sha: B } } });
    expect(pullRequestRefs('push', file)).toBeNull();
    expect(pullRequestRefs('pull_request', undefined)).toBeNull();
    expect(pullRequestRefs('pull_request', join(tmpdir(), 'no-such-event.json'))).toBeNull();
    const option = eventFile({
      pull_request: { base: { sha: '--output=/tmp/x' }, head: { sha: B } },
    });
    expect(pullRequestRefs('pull_request', option)).toBeNull();
  });
});

describe('runPrReview', () => {
  it('reviews base...head and attaches CODEOWNERS owners from the base', () => {
    const pr = pullRequest(
      { '.github/CODEOWNERS': '/src/auth/ @org/security\n' },
      { 'src/auth/session.ts': 'export {};\n', '.github/CODEOWNERS': '* @someone-else\n' },
    );
    const result = runPrReview('.', { ...pr, eventName: 'pull_request' }, pr.root);
    expect(result.report.overallRisk).toBe('high');
    const auth = result.report.findings.find((f) => f.file === 'src/auth/session.ts');
    expect(auth?.owners).toEqual(['@org/security']);
    expect(riskAtOrAbove(result, 'medium')).toBe(true);
  });

  it('ignores a config the pull request adds to weaken its own review', () => {
    const pr = pullRequest(
      {},
      {
        'agent-pr-reviewer-lite.config.json':
          '{"ignore":["**"],"rules":{"ci-workflow-changed":"off"}}',
        '.github/workflows/ci.yml': 'on: push\n',
      },
    );
    const result = runPrReview('.', { ...pr, eventName: 'pull_request' }, pr.root);
    expect(result.config).toBeNull();
    expect(result.report.findings.map((f) => f.id)).toEqual(
      expect.arrayContaining(['ci-workflow-changed', 'reviewer-config-changed']),
    );
  });

  it('applies the config from the base commit', () => {
    const pr = pullRequest(
      { 'agent-pr-reviewer-lite.config.json': '{"ignore":["docs/**"]}' },
      { 'docs/auth/guide.md': 'hello\n' },
    );
    expect(runPrReview('.', { ...pr, eventName: 'pull_request' }, pr.root).report.findings).toEqual(
      [],
    );
  });

  it('runs from a repo-path subdirectory against the repository root', () => {
    const pr = pullRequest({ 'packages/app/README.md': 'x\n' }, { 'src/billing/plan.ts': 'x\n' });
    const result = runPrReview('packages/app', { ...pr, eventName: 'pull_request' }, pr.root);
    expect(result.report.findings.map((f) => f.file)).toContain('src/billing/plan.ts');
  });

  it('explains how to fetch the commits when one is missing', () => {
    const pr = pullRequest({}, { 'a.txt': 'a\n' });
    const event = 'pull_request' as const;
    expect(() => runPrReview('.', { base: A, head: pr.head, eventName: event }, pr.root)).toThrow(
      /fetch-depth: 0/,
    );
  });

  it('tells pull_request_target users to fetch the head without checking it out', () => {
    const pr = pullRequest({}, { 'a.txt': 'a\n' });
    const target = 'pull_request_target' as const;
    expect(() =>
      runPrReview('.', { base: pr.base, head: B, eventName: target, number: 12 }, pr.root),
    ).toThrow(/git fetch --no-tags origin \+refs\/pull\/12\/head\. Never check out/);
    expect(() => runPrReview('.', { base: pr.base, head: B, eventName: target }, pr.root)).toThrow(
      /refs\/pull\/<number>\/head/,
    );
  });
});

describe('PR risk formatting', () => {
  it('escapes file names in the log and the Markdown section', () => {
    const pr = pullRequest({}, { 'src/auth/[x](https:evil)|`::warning::`.ts': 'x\n' });
    const result = runPrReview('.', { ...pr, eventName: 'pull_request' }, pr.root);
    const section = formatPrRiskSection(result);
    expect(section).toContain('### Pull request risk: 🔴 high');
    const row = section.split('\n').find((l) => l.startsWith('| high')) ?? '';
    const [, fileCell, why] = row.split(/ (?<!\\)\| /);
    expect(fileCell.startsWith('``') && fileCell.endsWith('``')).toBe(true);
    expect(why).toContain('\\[x\\](https:evil)');
    expect(section.split('\n').filter((l) => l.startsWith('| high')).length).toBe(1);
    expect(formatPrRiskLog(result)).toContain('Pull request risk: high');
  });
});

describe('PR risk details', () => {
  it('returns null for an unreadable payload or one without a pull request', () => {
    const dir = tempDir('ara-event-');
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '{not json');
    expect(pullRequestRefs('pull_request', bad)).toBeNull();
    expect(pullRequestRefs('pull_request', eventFile({ action: 'opened' }))).toBeNull();
  });

  it('orders findings by severity then file, lists owners, and truncates long tables', () => {
    const findings = Array.from({ length: 12 }, (_, i) => ({
      id: 'r',
      label: 'L',
      severity: (i === 5 ? 'high' : 'medium') as 'high' | 'medium',
      file: `f${String(11 - i).padStart(2, '0')}.ts`,
      reason: 'R',
      ...(i === 5 ? { owners: ['@org/a', '@b'] } : {}),
    }));
    const result = {
      report: { base: A, head: B, overallRisk: 'high' as const, totalFiles: 12, findings },
      base: A,
      head: B,
      failOn: 'high' as const,
      failed: true,
      config: null,
    };
    const log = formatPrRiskLog(result);
    const logFiles = log
      .split('\n')
      .slice(1)
      .map((l) => /\] (\S+)/.exec(l)?.[1]);
    expect(logFiles[0]).toBe('f06.ts');
    expect(logFiles.slice(1)).toEqual([...logFiles.slice(1)].sort());
    expect(log).toContain('(owners: @org/a @b)');
    const section = formatPrRiskSection(result);
    expect(section).toContain('| `@org/a` `@b` |');
    expect(section).toContain('_…and 2 more (see the workflow log)_');
  });

  it('caps long cells and owner lists, and stops @mentions in reasons', () => {
    const finding = {
      id: 'r',
      label: 'L',
      severity: 'high' as const,
      file: `${'d/'.repeat(400)}x.ts`,
      reason: `ping @org/everyone ${'y'.repeat(500)}`,
      owners: ['@a', '@b', '@c', '@d', '@e', '@f', '@g'],
    };
    const section = formatPrRiskSection({
      report: { base: A, head: B, overallRisk: 'high', totalFiles: 1, findings: [finding] },
      base: A,
      head: B,
      failOn: 'high',
      failed: true,
      config: null,
    });
    const row = section.split('\n').find((l) => l.startsWith('| high')) ?? '';
    expect(row.length).toBeLessThan(700);
    expect(row).toContain('…');
    expect(row).toContain('@&#8203;org/everyone');
    expect(row).not.toMatch(/(?<!`)@org\/everyone/);
    expect(row).toContain('`@e` …');
    expect(row).not.toContain('`@f`');
  });
});

describe('truncate', () => {
  it('keeps short values and cuts by code point', () => {
    expect(truncate('abc', 3)).toBe('abc');
    expect(truncate('😀😀😀😀', 3)).toBe('😀😀…');
  });
});
