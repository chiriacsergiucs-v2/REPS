// QG-01 (owner request 2026-12-30): a merge skips CI only when a green pull request run tested exactly its files, on top
// of a verified commit of main.
import { describe, expect, test } from 'vitest';
import { isVerified } from '../../scripts/ci/verified-tree.mjs';

const BASE = 'a'.repeat(40);
const TREE = 'b'.repeat(40);
const artifact = (over = {}, run = {}) => ({
  name: `verified-tree-${TREE}`,
  expired: false,
  workflow_run: { id: 1, repository_id: 7, head_repository_id: 7, ...run },
  ...over,
});
const green = { conclusion: 'success', event: 'pull_request', path: '.github/workflows/ci.yml' };
const verdict = (over = {}, run: object = green) =>
  isVerified({ greenBase: BASE, before: BASE, tree: TREE, artifacts: [artifact()], runOf: () => run, ...over });

describe('isVerified', () => {
  test('P: the tree of a green pull request run on a verified commit', () => {
    expect(verdict()).toBe(true);
  });

  test.each([
    ['the commit before is not the verified one', { before: 'c'.repeat(40) }],
    ['there is no verified base', { greenBase: '', before: '' }],
    ['no run recorded this tree', { artifacts: [] }],
    ['the artifact names another tree', { tree: 'd'.repeat(40) }],
    ['the artifact expired', { artifacts: [artifact({ expired: true })] }],
    ['the run came from a fork', { artifacts: [artifact({}, { head_repository_id: 8 })] }],
    ['the artifact has no run', { artifacts: [artifact({ workflow_run: null })] }],
  ])('N: false when %s', (_name, over) => {
    expect(verdict(over)).toBe(false);
  });

  test.each([
    ['failed', { ...green, conclusion: 'failure' }],
    ['has not finished', { ...green, conclusion: null }],
    ['was not a pull request run', { ...green, event: 'push' }],
    ['belongs to another workflow', { ...green, path: '.github/workflows/pages.yml' }],
  ])('N: false when the run %s', (_name, run) => {
    expect(verdict({}, run)).toBe(false);
  });
});
