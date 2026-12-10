// 공급망 리스크 데모(Chainsight)의 계산을 미리 돌려 content/sim/scm-results.json 에 저장한다.
// 모형(src/lib/scm-model.ts)을 RDF 저장소에 싣고, SPARQL 질의로 영향을 계산하고, SHACL로 대응안을 검증한다. 화면은 이 결과만 읽는다.
// 모형이나 질의, 정책을 바꾸면 다시 돌린다: node scripts/build/scm-precompute.mjs
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import oxigraph from 'oxigraph';
import { Parser, Store as N3Store } from 'n3';
import SHACLValidator from 'rdf-validate-shacl';
import { COY, EVENTS, EX, MODEL, ONTOLOGY, RECOVERY, SHAPES, dataTurtle, impact, queries, responses } from '../../src/lib/scm-model.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const store = new oxigraph.Store();
store.load(ONTOLOGY, { format: 'text/turtle' });
const own = store.size;
store.load(dataTurtle(), { format: 'text/turtle' });
const run = (q) => store.query(q);
const tail = (iri) => iri.replace(/^.*[#/]/, '');
async function validate(data, shapes) {
  const parse = (t) => new Parser().parse(t);
  const validator = new SHACLValidator(new N3Store(parse(shapes)));
  const report = await validator.validate(validator.factory.dataset(parse(data)));
  return report.results.map((r) => ({ focus: r.focusNode.value, message: r.message.map((m) => m.value).join(' '), severity: tail(r.severity.value) }));
}
const r1 = (v) => Math.round(v * 10) / 10;
const slim = (im) => ({
  total: r1(im.total),
  byProduct: im.byProduct.map((x) => ({ ...x, loss: r1(x.loss), lossDays: r1(x.lossDays), stockout: r1(x.stockout) })),
  first: im.firstStockout && { c: im.firstStockout.c, cl: im.firstStockout.cl, pl: im.firstStockout.pl, cover: r1(im.firstStockout.cover) },
});

const GRID = { severity: [1, 2, 3, 4, 5], buffer: [0, 5, 10, 15, 20], logistics: [0, 4, 8, 12] };
const events = {};
for (const e of EVENTS) {
  const base = { event: e.id, severity: e.severity, buffer: 0, logistics: 4 };
  const t0 = performance.now();
  const im = impact(run, base);
  const ms = performance.now() - t0;
  const { list, turtle } = await responses(im, base, new Set(), validate);
  const waivers = new Set(list.filter((c) => c.kind === 'QualificationWaiver').map((c) => c.id));
  const signedAll = await responses(im, base, waivers, validate);
  const grid = {};
  for (const s of GRID.severity) for (const b of GRID.buffer) for (const l of GRID.logistics) {
    grid[s + '-' + b + '-' + l] = slim(impact(run, { event: e.id, severity: s, buffer: b, logistics: l }));
  }
  events[e.id] = {
    base, ms: r1(ms), regions: im.regions, sites: im.sites, components: im.components,
    rows: im.rows.map((r) => ({ ...r, cover: r1(r.cover), lossDays: r1(r.lossDays), loss: r1(r.loss) })),
    summary: slim(im), queries: queries(base), grid,
    candidates: list.map((c) => ({ ...c, avoided: r1(c.avoided) })),
    // 서명을 받았을 때의 판정(인증 예외는 서명이 있어야 통과한다)
    signed: Object.fromEntries(signedAll.list.filter((c) => c.kind === 'QualificationWaiver').map((c) => [c.id, { verdict: c.verdict, reasons: c.reasons }])),
    candidateTriples: turtle.split('\n').filter((l) => l.startsWith('ex:')).length,
  };
  const tally = ['allowed', 'approval', 'blocked'].map((v) => list.filter((c) => c.verdict === v).length).join('/');
  console.log(e.id + ': ' + im.sites.length + ' sites, ' + im.components.length + ' components, ' + im.byProduct.length + ' products, $' + r1(im.total) + 'M; ' + list.length + ' responses (' + tally + ')');
}
const short = (iri) => iri.replace(COY, 'coy:').replace(EX, 'ex:');
const mine = (v) => 'FILTER(STRSTARTS(STR(' + v + '), "' + COY + '") || STRSTARTS(STR(' + v + '), "' + EX + '"))';
const counts = run('SELECT ?t (COUNT(?x) AS ?n) WHERE { ?x a ?t . ' + mine('?t') + ' } GROUP BY ?t ORDER BY DESC(?n)').map((r) => ({ type: short(r.get('t').value), n: Number(r.get('n').value) }));
const usage = run('SELECT ?p (COUNT(*) AS ?n) WHERE { ?s ?p ?o . ' + mine('?p') + ' } GROUP BY ?p ORDER BY DESC(?n)').map((r) => ({ prop: short(r.get('p').value), n: Number(r.get('n').value) }));
const out = {
  computed: new Date().toISOString().slice(0, 10), engine: 'Oxigraph (SPARQL 1.1), rdf-validate-shacl (SHACL Core)',
  triples: store.size, own, counts, usage, grid: GRID, recovery: RECOVERY, shapes: SHAPES, events,
  sizes: { suppliers: new Set(MODEL.sites.map((s) => s.supplier)).size, sites: MODEL.sites.length, components: MODEL.components.length, products: MODEL.products.length },
};
writeFileSync(path.join(ROOT, 'content/sim/scm-results.json'), JSON.stringify(out) + '\n');
console.log(store.size + ' triples; written content/sim/scm-results.json');
