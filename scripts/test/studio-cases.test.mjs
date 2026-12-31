import test from 'node:test';
import assert from 'node:assert/strict';
import { records, review } from '../../src/components/studio/data.ts';

const ids = rows => rows.map(row => row.id);

test('machines rank by latest vibration relative to the sensor limit', () => {
  const rows = records('manufacturing');
  assert.equal(rows.length, 6);
  assert.equal(new Set(rows.map(r => r.sensor)).size, 6);
  for (const row of rows) {
    assert.equal(row.values.length, 8);
    assert.equal(row.latest, row.values.at(-1));
    assert.equal(row.flag, row.latest > row.limit);
  }
  const { list, current, peers } = review(rows, '', true, 'P-204');
  assert.deepEqual(ids(list), ['P-101', 'P-204', 'P-103']);
  assert.deepEqual(list.map(r => Math.round(r.excess * 100)), [40, 20, 8]);
  assert.deepEqual(ids(peers), ['P-204', 'P-205']);
  assert.equal(current.sensor, 'V-204');
  assert.equal(current.limit, 6);
  assert.equal(review(rows, 'C', true, current.id).current, undefined);
  assert.deepEqual(ids(review(rows, 'C', false, '').list), ['P-302', 'P-301']);
});

test('parts determine arrivals and link to all affected and on-time orders within a plant filter', () => {
  const rows = records('supply-chain');
  assert.deepEqual(rows.map(r => r.delay), [4, 2, 1, 0, 0]);
  const { list, peers } = review(rows, '', true, '');
  assert.deepEqual(ids(list), ['O-162', 'O-165', 'O-183']);
  assert.equal(new Set(list.map(r => r.part)).size, 2);
  assert.deepEqual(ids(peers), ['O-162', 'O-165', 'O-201']);
  assert.ok(peers.every(r => r.part === 'motor' && r.supplier === 'sejin' && r.arrival === 12));
  assert.deepEqual(ids(review(rows, 'incheon', false, 'O-201').peers), ['O-162', 'O-201']);
  assert.deepEqual(ids(review(rows, '', false, 'O-183').peers), ['O-183', 'O-192']);
});

test('only a single filled offer yields an absolute USD difference', () => {
  const rows = records('royalties');
  assert.deepEqual(rows.map(r => r.difference), [2400, null, null, 0, 0, 0, 0]);
  const { list, peers, current } = review(rows, '', true, 'L-303');
  assert.deepEqual(list.map(r => r.reason), ['mismatch', 'missing', 'multiple']);
  assert.deepEqual(list.map(r => r.offers), [[9600], [], [15000, 13500]]);
  assert.equal(current.amount, 15000);
  assert.deepEqual(ids(peers), ['L-303', 'L-304', 'L-305', 'L-307']);
  assert.equal(review(rows, '2024', true, current.id).current.id, 'L-301');
});
