// 라이선스 점검(scripts/validate/licenses.mjs)의 판단: SPDX 식 읽기, 의존성 따라가기, 기준과 예외.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ALLOWED, check, closure, licenseOf, satisfies } from '../validate/licenses.mjs';

test('satisfies: OR는 하나만, AND는 모두 맞아야 하고, 식이 아닌 표기는 받지 않는다', () => {
  assert.equal(satisfies('MIT', ALLOWED), true);
  assert.equal(satisfies('mit', ALLOWED), true);
  assert.equal(satisfies('MIT OR Apache-2.0', ALLOWED), true);
  assert.equal(satisfies('(MIT OR GPL-3.0-only)', ALLOWED), true);
  assert.equal(satisfies('GPL-3.0-only OR LGPL-3.0-or-later', ALLOWED), false);
  assert.equal(satisfies('MIT AND GPL-3.0-only', ALLOWED), false);
  assert.equal(satisfies('MIT AND (ISC OR GPL-3.0-only)', ALLOWED), true);
  assert.equal(satisfies('Apache-2.0 WITH LLVM-exception', ALLOWED), false);
  assert.equal(satisfies('Apache-2.0 WITH LLVM-exception', [...ALLOWED, 'Apache-2.0 WITH LLVM-exception']), true);
  for (const bad of ['', 'UNLICENSED', 'SEE LICENSE IN LICENSE.md', 'MIT OR', '(MIT', 'MIT ISC', 'AND MIT']) assert.equal(satisfies(bad, ALLOWED), false, bad);
  assert.equal(satisfies('Unlicense', ALLOWED), true);
});

test('licenseOf: 옛 표기도 읽는다', () => {
  assert.equal(licenseOf({ license: 'MIT' }), 'MIT');
  assert.equal(licenseOf({ license: { type: 'ISC', url: 'x' } }), 'ISC');
  assert.equal(licenseOf({ licenses: [{ type: 'MIT' }, { type: 'Apache-2.0' }] }), 'MIT OR Apache-2.0');
  assert.equal(licenseOf({}), '');
});

test('closure와 check: 배포되는 의존성만 따라가고, 예외는 적어 둔 라이선스에만 통한다', (t) => {
  const root = mkdtempSync(path.join(tmpdir(), 'licenses-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pkg = (dir, json) => { mkdirSync(path.join(root, dir), { recursive: true }); writeFileSync(path.join(root, dir, 'package.json'), JSON.stringify(json)); };
  pkg('.', { name: 'site', dependencies: { a: '1', copyleft: '1' }, devDependencies: { tool: '1' }, optionalDependencies: { 'not-installed': '1' } });
  pkg('node_modules/a', { name: 'a', version: '1.0.0', license: 'MIT', dependencies: { b: '1' } });
  pkg('node_modules/a/node_modules/b', { name: 'b', version: '2.0.0', license: 'ISC', peerDependencies: { a: '1' } });
  pkg('node_modules/copyleft', { name: 'copyleft', version: '1.0.0', license: 'GPL-3.0-only' });
  pkg('node_modules/tool', { name: 'tool', version: '1.0.0', license: 'GPL-3.0-only' });

  const deps = closure(root);
  assert.deepEqual(deps.map((d) => `${d.name}@${d.version} ${d.license} via ${d.via}`), ['a@1.0.0 MIT via a', 'b@2.0.0 ISC via a', 'copyleft@1.0.0 GPL-3.0-only via copyleft']);
  assert.deepEqual(check(deps).violations.map((d) => d.name), ['copyleft']);
  assert.deepEqual(check(deps, { copyleft: { license: 'GPL-3.0-only', reason: '시험' } }), { violations: [], excepted: [{ ...deps[2], reason: '시험' }] });
  // 표기가 예외에 적은 것과 달라지면 다시 걸린다.
  assert.equal(check(deps, { copyleft: { license: 'MIT', reason: '' } }).violations.length, 1);

  pkg('.', { name: 'site', dependencies: { absent: '1' } });
  assert.throws(() => closure(root), /absent/);
});
