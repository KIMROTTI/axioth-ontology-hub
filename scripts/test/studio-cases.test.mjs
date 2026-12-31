import test from 'node:test';
import assert from 'node:assert/strict';
import { records, review } from '../../src/components/studio/data.ts';

const expected = [
  ['manufacturing', 9, 3, [2, 1]],
  ['supply-chain', 8, 4, [3, 1]],
  ['royalties', 7, 2, [1, 1]],
];

for (const [scenario, total, flagged, counts] of expected) {
  test(scenario + ' reconciles filtered counts and selections', () => {
    const rows = records(scenario, 'ko');
    const all = review(rows, '', '');
    assert.equal(all.total, total);
    assert.equal(all.flagged, flagged);
    assert.deepEqual(all.bars.map(bar => bar.count), counts);
    assert.equal(new Set(rows.map(row => row.id)).size, total);
    for (const group of new Set(rows.map(row => row.group))) {
      const scope = review(rows, group, '');
      assert.equal(scope.list.length, scope.flagged);
      assert.equal(scope.bars.reduce((sum, bar) => sum + bar.count, 0), scope.flagged);
      for (const bar of scope.bars) {
        const selection = review(rows, group, bar.key);
        assert.ok(Number.isFinite(bar.share));
        assert.equal(selection.list.length, bar.count);
        assert.ok(selection.list.every(row => row.group === group && row.reason === bar.key));
      }
    }
  });
}

test('review evidence and empty scopes', () => {
  const machines = records('manufacturing', 'en');
  assert.deepEqual(review(machines, '', '').list.map(row => row.facts[2][1]), ['20%', '15%', '10%']);
  assert.deepEqual(review(machines, 'C', '').bars.map(bar => bar.share), [0, 0]);
  assert.deepEqual(records('supply-chain', 'en')[0].facts[2], ['orders', 'MO-41, MO-43']);
  const listings = records('royalties', 'en');
  assert.deepEqual(listings[1].facts, [['filled', '2'], ['matched', 'OF-320'], ['matched', 'OF-321']]);
  assert.deepEqual(review(listings, '2025', 'multiple').list, []);
});
