import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import path from 'node:path';

export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const skillDir = path.join(repoRoot, 'plugins/agent-readiness/skills/agent-readiness-audit');
export const skillScript = path.join(skillDir, 'scripts/agent-readiness.mjs');

export function runNode(
  script: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: options.cwd ?? repoRoot,
    env: options.env ?? process.env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

export function runSkill(args: string[], cwd?: string): SpawnSyncReturns<string> {
  return runNode(skillScript, args, { cwd });
}

export function parseJson<T = unknown>(text: string): T {
  return JSON.parse(text) as T;
}

// npm is a .cmd shim on Windows, which Node starts only through a shell. The
// arguments used in the tests are fixed flags and temporary paths, quoted for
// cmd.exe; anything cmd.exe would expand even inside quotes is refused.
function quoteForCmd(arg: string): string {
  if (/[%!]/.test(arg)) throw new Error(`Cannot pass ${JSON.stringify(arg)} through cmd.exe.`);
  return /[\s"&|<>^()]/.test(arg) ? `"${arg.replace(/"/g, '""')}"` : arg;
}

export function runNpm(args: string[], cwd: string): string {
  const options = { cwd, encoding: 'utf8' as const, maxBuffer: 64 * 1024 * 1024 };
  const run =
    process.platform === 'win32'
      ? spawnSync(['npm', ...args].map(quoteForCmd).join(' '), { ...options, shell: true })
      : spawnSync('npm', args, options);
  if (run.error) throw run.error;
  if (run.status !== 0) {
    throw new Error(`npm ${args.join(' ')} exited with ${run.status}:\n${run.stderr}`);
  }
  return run.stdout;
}
