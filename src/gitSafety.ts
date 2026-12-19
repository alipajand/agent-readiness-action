import { execFileSync } from 'node:child_process';

/**
 * Settings for every git process the action starts, including those started by
 * the bundled engines, which inherit `process.env`.
 *
 * A pull request controls the files under `repo-path`. It cannot commit a
 * `.git` directory, but it can commit the layout of a bare repository (`HEAD`,
 * `objects/`, `refs/`, and a `config`). When `repo-path` points at such a
 * directory, git's discovery uses it as the repository, and its config can run
 * commands: a promisor remote's `core.sshCommand` during a lazy fetch of a
 * missing object, or hooks during `git worktree add`.
 *
 * - `safe.bareRepository=explicit` stops discovery from using a bare
 *   repository, so git finds the real checkout above it or fails, and never
 *   reads the planted config.
 * - `core.hooksPath=/dev/null` runs no hooks during `git worktree add`, even
 *   when an install step pointed `core.hooksPath` at a directory the pull
 *   request controls (husky does this).
 *
 * Lazy fetching stays on: in a blobless clone the baseline worktree needs it,
 * and it uses the real checkout's remote, which the pull request cannot change.
 */
export const GIT_CONFIG: ReadonlyArray<readonly [string, string]> = [
  ['safe.bareRepository', 'explicit'],
  ['core.hooksPath', '/dev/null'],
];

/**
 * Add the settings above to `env` through `GIT_CONFIG_COUNT`, after any
 * entries already there.
 */
export function hardenGitEnvironment(env: NodeJS.ProcessEnv = process.env): void {
  const existing = Number(env.GIT_CONFIG_COUNT ?? '0');
  let count = Number.isInteger(existing) && existing > 0 ? existing : 0;
  for (const [key, value] of GIT_CONFIG) {
    env[`GIT_CONFIG_KEY_${count}`] = key;
    env[`GIT_CONFIG_VALUE_${count}`] = value;
    count += 1;
  }
  env.GIT_CONFIG_COUNT = String(count);
}

/** `safe.bareRepository` exists from git 2.38; older versions ignore it. */
const MINIMUM_GIT: readonly [number, number] = [2, 38];

/** Whether `git --version` output names a git that honors `safe.bareRepository`. */
export function supportsBareRepositoryGuard(versionOutput: string): boolean {
  const match = /git version (\d+)\.(\d+)/.exec(versionOutput);
  if (!match) return false;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  return major > MINIMUM_GIT[0] || (major === MINIMUM_GIT[0] && minor >= MINIMUM_GIT[1]);
}

/**
 * The installed git's version, or null when git cannot run. `git --version`
 * does not look for a repository, so it reads no repository config.
 */
export function gitVersionOutput(): string | null {
  try {
    return execFileSync('git', ['--version'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}
