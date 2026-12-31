import test from 'node:test';
import assert from 'node:assert/strict';
import { labelSpace, stepNode } from '../../src/lib/mapNavigation.ts';

test('map keys wrap, respect filtered order and allow Tab to leave', () => {
  assert.equal(stepNode([4, 2], null, 'ArrowLeft'), 2);
  assert.equal(stepNode([4, 2], 2, 'ArrowDown'), 4);
  assert.equal(stepNode([4], 2, 'ArrowUp'), 4);
  assert.equal(stepNode([], 2, 'ArrowRight'), undefined);
  assert.equal(stepNode([4], 4, 'Tab'), undefined);
});
test('labels avoid edges, dots and labels across band boundaries', () => {
  const reserve = labelSpace(100, 60);
  reserve(2, 18, 7, 7, true);
  assert.equal(reserve(5, 21, 32, 14), false);
  assert.equal(reserve(10, 21, 32, 14), true);
  assert.equal(reserve(41, 30, 32, 14), false);
  assert.equal(reserve(70, 4, 32, 14), false);
});
