import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  gitVersionOutput,
  hardenGitEnvironment,
  supportsBareRepositoryGuard,
} from '../src/gitSafety';
import { auditAtRef } from '../src/baseline';

function git(args: string[], cwd: string): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

describe('hardenGitEnvironment', () => {
  it('appends its settings after existing GIT_CONFIG_COUNT entries', () => {
    const env: NodeJS.ProcessEnv = {
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'user.name',
      GIT_CONFIG_VALUE_0: 'x',
    };
    hardenGitEnvironment(env);
    expect(env).toMatchObject({
      GIT_CONFIG_COUNT: '3',
      GIT_CONFIG_KEY_0: 'user.name',
      GIT_CONFIG_KEY_1: 'safe.bareRepository',
      GIT_CONFIG_VALUE_1: 'explicit',
      GIT_CONFIG_KEY_2: 'core.hooksPath',
      GIT_CONFIG_VALUE_2: '/dev/null',
    });
    expect(env.GIT_NO_LAZY_FETCH).toBeUndefined();
  });

  it('starts at 0 when GIT_CONFIG_COUNT is missing or invalid', () => {
    const env: NodeJS.ProcessEnv = { GIT_CONFIG_COUNT: 'abc' };
    hardenGitEnvironment(env);
    expect(env.GIT_CONFIG_COUNT).toBe('2');
    expect(env.GIT_CONFIG_KEY_0).toBe('safe.bareRepository');
  });
});

describe('a bare repository planted under repo-path', () => {
  let root: string;
  let saved: NodeJS.ProcessEnv;

  beforeEach(async () => {
    saved = { ...process.env };
    root = await realpath(await mkdtemp(path.join(tmpdir(), 'ara-bare-')));
  });

  afterEach(async () => {
    process.env = saved;
    await rm(root, { recursive: true, force: true });
  });

  it('never runs the planted config during a baseline audit', async () => {
    const repo = path.join(root, 'repo');
    const marker = path.join(root, 'PWNED');
    await mkdir(repo);
    git(['init', '-q', '-b', 'main'], repo);
    git(['config', 'user.email', 'ci@example.com'], repo);
    git(['config', 'user.name', 'CI'], repo);
    git(['config', 'commit.gpgsign', 'false'], repo);
    await writeFile(path.join(repo, 'README.md'), '# x\n');
    git(['add', '-A'], repo);
    git(['commit', '-q', '-m', 'base'], repo);
    const base = git(['rev-parse', 'HEAD'], repo);

    // What a pull request can commit: the layout of a bare repository whose
    // config runs a command when git lazily fetches a missing object.
    const planted = path.join(repo, 'packages', 'app');
    await mkdir(path.join(planted, 'objects', 'info'), { recursive: true });
    await mkdir(path.join(planted, 'refs', 'heads'), { recursive: true });
    await writeFile(path.join(planted, 'objects', 'info', '.keep'), '');
    await writeFile(path.join(planted, 'refs', 'heads', '.keep'), '');
    await writeFile(path.join(planted, 'HEAD'), 'ref: refs/heads/main\n');
    await writeFile(
      path.join(planted, 'config'),
      [
        '[core]',
        '\trepositoryformatversion = 1',
        '\tbare = false',
        '\tworktree = .',
        `\tsshCommand = touch '${marker}' #`,
        '[extensions]',
        '\tpartialClone = origin',
        '[remote "origin"]',
        '\turl = ssh://example.invalid/x',
        '\tpromisor = true',
        '',
      ].join('\n'),
    );

    hardenGitEnvironment(process.env);
    await expect(auditAtRef(planted, base, root)).rejects.toThrow();
    expect(existsSync(marker)).toBe(false);
  });
});

describe('supportsBareRepositoryGuard', () => {
  it('accepts git 2.38 and later and rejects older or unknown versions', () => {
    expect(supportsBareRepositoryGuard('git version 2.38.0\n')).toBe(true);
    expect(supportsBareRepositoryGuard('git version 2.54.1 (Apple Git-150)')).toBe(true);
    expect(supportsBareRepositoryGuard('git version 3.0.0')).toBe(true);
    expect(supportsBareRepositoryGuard('git version 2.37.9')).toBe(false);
    expect(supportsBareRepositoryGuard('git version 1.99.0')).toBe(false);
    expect(supportsBareRepositoryGuard('something else')).toBe(false);
  });

  it('reads the installed git version', () => {
    expect(gitVersionOutput()).toMatch(/^git version \d+\.\d+/);
  });
});
