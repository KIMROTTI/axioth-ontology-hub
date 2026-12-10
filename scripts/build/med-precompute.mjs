// 투약 안전 모니터의 계산을 미리 돌려 content/sim/med-results.json 에 저장한다.
// 병동의 이벤트를 시간 순서대로 RDF 저장소에 넣고, 이벤트가 있는 시각마다 경고 규칙(SPARQL)을 다시 돌려, 규칙이 걸린 구간을 모은다. 화면은 이 결과만 읽는다.
// 이벤트나 규칙을 바꾸면 다시 돌린다: node scripts/build/med-precompute.mjs
import { writeFileSync } from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

register('./ts-loader.mjs', import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { END, EVENTS, RULES, evaluate, eventUpdate, newStore } = await import('../../src/lib/medsafety.ts');

const store = await newStore();
const ontology = store.size;
const spans = [];
const sizes = [];
let i = 0, id = 1, ms = 0;
for (const t of [...new Set(EVENTS.map((e) => e.t))].sort((a, b) => a - b)) {
  while (i < EVENTS.length && EVENTS[i].t <= t) { store.update(eventUpdate(EVENTS[i])); i++; }
  const r = evaluate(store, RULES);
  ms += r.ms;
  const keys = new Set(r.matches.map((m) => m.key));
  for (const s of spans) if (s.to == null && !keys.has(s.key)) s.to = t;
  for (const m of r.matches) if (!spans.some((s) => s.key === m.key && s.to == null)) spans.push({ id: id++, rule: m.rule, key: m.key, m, from: t, to: null });
  sizes.push([t, store.size]);
}
const out = { computed: new Date().toISOString().slice(0, 10), engine: 'Oxigraph (SPARQL 1.1)', ontologyTriples: ontology, triples: store.size, sizes, end: END, ms: Math.round(ms), spans };
writeFileSync(path.join(ROOT, 'content/sim/med-results.json'), JSON.stringify(out) + '\n');
console.log(spans.length + ' alert spans: ' + spans.map((s) => s.rule + ' ' + s.m.patient + ' ' + s.from + '-' + (s.to ?? '')).join('; '));
console.log(store.size + ' triples (' + ontology + ' ontology); rules took ' + Math.round(ms) + ' ms in total; written content/sim/med-results.json');
