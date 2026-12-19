import { describe, expect, it, vi } from 'vitest';
import { auditAtRef, BaselineError } from '../src/baseline';

vi.mock('../src/gitSafety', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/gitSafety')>()),
  gitVersionOutput: () => 'git version 2.30.1\n',
}));

describe('auditAtRef on a git without safe.bareRepository', () => {
  it('refuses to run instead of letting git read a planted repository', async () => {
    const audit = auditAtRef('.', 'a'.repeat(40));
    await expect(audit).rejects.toBeInstanceOf(BaselineError);
    await expect(auditAtRef('.', 'a'.repeat(40))).rejects.toThrow(
      "baseline-ref needs git 2.38 or later to keep a pull request's files from configuring git; this runner has git version 2.30.1.",
    );
  });
});

describe('runPrReview on a git without safe.bareRepository', () => {
  it('refuses to run', async () => {
    const { runPrReview } = await import('../src/runReviewer');
    expect(() =>
      runPrReview('.', { base: 'a'.repeat(40), head: 'b'.repeat(40), eventName: 'pull_request' }),
    ).toThrow('pr-risk needs git 2.38 or later');
  });
});
