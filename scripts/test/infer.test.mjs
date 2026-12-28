// 브라우저 추론(src/lib/rdfrun.ts의 infer). axioth의 추론과 결과가 같아야 하므로, 규칙을 바꾸면
// axioth-ontology/axioth-engine의 고정본(packages/axioth/test/helpers/browser-infer.mjs)도 함께 바꾼다.
import assert from 'node:assert/strict';
import test from 'node:test';
import oxigraph from 'oxigraph';
import { infer } from '../../src/lib/rdfrun.ts';

const E = 'http://e/';
const PREFIXES = `@prefix : <${E}> . @prefix owl: <http://www.w3.org/2002/07/owl#> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n`;
/** 추론으로 새로 생긴 사실. */
function derived(turtle) {
  const store = new oxigraph.Store();
  store.load(PREFIXES + turtle, { format: 'text/turtle' });
  const facts = () => store.match().map((q) => [q.subject, q.predicate, q.object].map((t) => t.value.replace(E, ':').replace(/^.*#/, '')).join(' '));
  const before = new Set(facts());
  infer(store);
  return facts().filter((f) => !before.has(f)).sort();
}

test('infer: owl:inverseOf 하나로 두 방향을 다 따르고, 리터럴은 뒤집지 않는다', () => {
  assert.deepEqual(derived(':wrote owl:inverseOf :writtenBy . :kim :wrote :one . :two :writtenBy :lee . :three :writtenBy "a name" .'),
    [':lee :wrote :two', ':one :writtenBy :kim']);
});

test('infer: 상속, 정의역과 치역, 대칭, 이행', () => {
  assert.deepEqual(derived(':Novel rdfs:subClassOf :Book . :n a :Novel . :wrote rdfs:domain :Author ; rdfs:range :Book . :kim :wrote :m .'),
    [':kim type :Author', ':m type :Book', ':n type :Book']);
  assert.deepEqual(derived(':near a owl:SymmetricProperty . :a :near :b . :in a owl:TransitiveProperty . :x :in :y . :y :in :z .'), [':b :near :a', ':x :in :z']);
});
