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
 *   repository, so git finds the real checkout above it or fails.
 * - `GIT_NO_LAZY_FETCH=1` stops any lazy fetch from a promisor remote.
 * - `core.hooksPath=/dev/null` runs no hooks during `git worktree add`.
 */
export const GIT_CONFIG: ReadonlyArray<readonly [string, string]> = [
  ['safe.bareRepository', 'explicit'],
  ['core.hooksPath', '/dev/null'],
];

/**
 * Add the settings above to `env` through `GIT_CONFIG_COUNT`, after any
 * entries already there, and set `GIT_NO_LAZY_FETCH`.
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
  env.GIT_NO_LAZY_FETCH = '1';
}
