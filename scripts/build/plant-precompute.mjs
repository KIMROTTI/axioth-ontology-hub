// 공장 설비 모니터의 계산을 미리 돌려 content/sim/plant-results.json 에 저장한다.
// 오전 근무 전체를 1분씩 돌려 규칙이 걸린 구간을 모으고(SPARQL), 정합성 검사를 고장 조합마다 돌린다(SHACL과 SPARQL). 화면은 이 결과만 읽는다.
// 모형이나 규칙, 형태를 바꾸면 다시 돌린다: node scripts/build/plant-precompute.mjs
import { writeFileSync } from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

register('./ts-loader.mjs', import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { FAULTS, runChecks, simulate } = await import('../../src/lib/factory-case.ts');
const { newStore, ONTO } = await import('../../src/lib/factory.ts');

const t0 = performance.now();
const spans = await simulate();
const ms = Math.round(performance.now() - t0);
const { ontology, plant } = await newStore();

// 고장 다섯 가지의 모든 조합(32가지). 열쇠는 켠 고장의 이름을 쉼표로 이은 것이다.
const checks = {};
for (let mask = 0; mask < 1 << FAULTS.length; mask++) {
  const on = FAULTS.filter((_, i) => mask & (1 << i));
  const r = await runChecks(new Set(on));
  if ('error' in r) throw new Error(r.error);
  checks[on.join(',')] = r;
}
const out = { computed: new Date().toISOString().slice(0, 10), engine: 'Oxigraph (SPARQL 1.1), rdf-validate-shacl (SHACL Core)', ontologyTriples: ontology, plantTriples: plant, retrieved: ONTO.retrieved, simulateMs: ms, spans, checks };
writeFileSync(path.join(ROOT, 'content/sim/plant-results.json'), JSON.stringify(out) + '\n');
const by = (r) => spans.filter((s) => s.rule === r).length;
console.log(spans.length + ' spans (limit ' + by('limit') + ', unit ' + by('unit') + ', silent ' + by('silent') + ', hold ' + by('hold') + ') in ' + ms + ' ms; ' + Object.keys(checks).length + ' check runs; written content/sim/plant-results.json');
