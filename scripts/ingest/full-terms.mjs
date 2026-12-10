// 온톨로지마다 "자르지 않은" 용어 파일을 만든다: data/full/<slug>.json.gz
// 화면용 파일(data/terms/<slug>.json)은 클래스 500개, 속성 300개까지만 담는다. 이 파일은 이름과 관계(상위, 정의역, 치역)를 전부 담고 설명은 뺀다.
// 다시 내려받지 않는다. 수집이 남긴 추출 결과(data-cache/ex, data-cache/ols)를 읽는다. 수집을 한 기계에서 수집 뒤에 돌린다.
//   node scripts/ingest/full-terms.mjs
// 만든 파일은 scripts/store/blob.mjs push-full 로 Vercel Blob에 온톨로지별로 올린다. 서버는 필요할 때 그 파일 하나만 읽는다(src/lib/fullterms.ts).
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { bigStatus, ontologies } from './term-source.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'data/full');
mkdirSync(OUT, { recursive: true });

// 형식(작은 온톨로지, 파일 하나): classes[iri] = [이름, [상위...], 표시], properties[iri] = [이름, 종류, [정의역], [치역], [상위], 표시]. 표시: 1 자체 용어, 2 폐기.
// 큰 온톨로지는 조각으로 나눈다(SHARD_OVER 넘는 용어). full/<slug>/meta.json.gz, t<k>.json.gz(용어와 그 자식), q<xx>.json.gz(이름 찾기).
// 조각 번호는 IRI의 FNV-1a 해시를 조각 수로 나눈 나머지다. src/lib/fullterms.ts 의 shardOf 와 같아야 한다.
const SHARD_OVER = 60000;
const SHARD_TERMS = 30000; // 조각 하나에 담는 용어 수(대략)
const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// 이름 찾기 조각의 열쇠: 낱말의 앞 글자(이름 붙은 용어가 30만 개를 넘으면 앞 두 글자). fullterms.ts 의 qKey 와 같아야 한다.
const qKey = (w, len) => { const k = w.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '').slice(0, len); return k.length === len ? k : '_'; };
const flags = (t) => (t.own === false ? 0 : 1) | (t.deprecated ? 2 : 0);
const writeGz = (file, data) => { const gz = gzipSync(JSON.stringify(data), { level: 9 }); writeFileSync(file, gz); return gz; };

/** 큰 온톨로지를 조각으로 쓴다. 바이트 수와 파일 수를 돌려준다. */
function writeSharded(slug, ex, counts) {
  const dir = path.join(OUT, slug);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const all = [...ex.classes.map((c) => ({ ...c, k: 0 })), ...ex.properties.map((p) => ({ ...p, k: 1 }))];
  const byIri = new Map(all.map((x) => [x.iri, x]));
  const own = (x) => x && x.own !== false;
  // 자식 목록: 자체 용어 사이의 상위만 잇는다(트리와 같은 규칙).
  const kids = new Map();
  for (const x of all) if (own(x)) for (const p of x.parents || []) { const px = byIri.get(p); if (own(px) && px.k === x.k) (kids.get(p) || kids.set(p, []).get(p)).push(x.iri); }
  const item = (iri) => { const x = byIri.get(iri); return [iri, x.label || null, kids.get(iri)?.length || 0, flags(x), x.k]; };
  const n = Math.max(1, Math.ceil(all.length / SHARD_TERMS));
  const shards = Array.from({ length: n }, () => ({ terms: {}, kids: {} }));
  for (const x of all) {
    const s = shards[fnv(x.iri) % n];
    s.terms[x.iri] = [x.label || null, x.parents || [], flags(x), x.k, ...(x.k ? [x.domain || [], x.range || []] : [])];
    if (kids.has(x.iri)) s.kids[x.iri] = kids.get(x.iri).map(item);
  }
  // 맨 위: 자체 용어 가운데 자체 상위가 없는 것. 상위가 없는 폐기 용어는 따로 모은다(트리 맨 위에 한 가지로 보인다).
  const top = (k) => all.filter((x) => own(x) && x.k === k && !(x.parents || []).some((p) => { const px = byIri.get(p); return own(px) && px.k === k; }));
  const roots = (k) => top(k).filter((x) => !x.deprecated).map((x) => item(x.iri));
  const depRoots = top(0).filter((x) => x.deprecated).map((x) => item(x.iri));
  let bytes = 0, files = 0;
  shards.forEach((s, i) => { bytes += writeGz(path.join(dir, `t${i}.json.gz`), s).length; files++; });
  // 이름 찾기: 이름의 낱말마다 앞 두 글자로 나눈다.
  const named = all.filter((x) => own(x) && x.label);
  const qLen = named.length > 300000 ? 2 : 1;
  const q = new Map();
  for (const x of named) for (const key of new Set(x.label.split(/[\s\-_/(),]+/).filter(Boolean).map((w) => qKey(w, qLen)))) (q.get(key) || q.set(key, []).get(key)).push(item(x.iri));
  for (const [key, list] of q) { bytes += writeGz(path.join(dir, `q${key}.json.gz`), list).length; files++; }
  bytes += writeGz(path.join(dir, 'meta.json.gz'), { v: 2, slug, n, counts, roots: roots(0), depRoots, propRoots: roots(1), q: [...q.keys()], qLen }).length;
  files++;
  return { bytes, files };
}

const manifest = {};
let made = 0, missing = 0, bytes = 0, classes = 0, properties = 0, partials = 0, restricted = 0;
const big = [];
for await (const o of ontologies()) {
  if (o.skipped) { if (o.skipped === 'licence') restricted++; else missing++; continue; }
  const { r, ex, fromBig, counts } = o;
  const { classes: ownClasses, properties: ownProps, of, partial } = counts;
  let entry;
  if ((ex.classes?.length || 0) + (ex.properties?.length || 0) > SHARD_OVER) {
    const w = writeSharded(r.slug, ex, counts);
    rmSync(path.join(OUT, r.slug + '.json.gz'), { force: true });
    entry = { sharded: true, files: w.files, bytes: w.bytes, sha256: createHash('sha256').update(JSON.stringify([counts, w.bytes, w.files, bigStatus[r.slug]?.parsedAt || ''])).digest('hex') };
    big.push(r.slug + ' ' + (w.bytes / 1048576).toFixed(1) + 'MB in ' + w.files + ' files, ' + ownClasses);
  } else {
    const out = { v: 1, slug: r.slug, classes: {}, properties: {}, counts };
    for (const c of ex.classes || []) out.classes[c.iri] = [c.label || null, c.parents || [], flags(c)];
    for (const p of ex.properties || []) out.properties[p.iri] = [p.label || null, p.kind || 'property', p.domain || [], p.range || [], p.parents || [], flags(p)];
    rmSync(path.join(OUT, r.slug), { recursive: true, force: true });
    const gz = writeGz(path.join(OUT, r.slug + '.json.gz'), out);
    entry = { bytes: gz.length, sha256: createHash('sha256').update(gz).digest('hex') };
  }
  if (partial) partials++;
  manifest[r.slug] = { ...entry, classes: ownClasses, of, partial, properties: ownProps, ...(fromBig ? { source: o.source } : {}) };
  made++; bytes += entry.bytes; classes += ownClasses; properties += ownProps;
}
// 화면이 "이 온톨로지는 얼마나 알고 있나"를 적을 수 있게, 작은 목록을 배포 묶음에 들어가는 자리에 따로 둔다: [담긴 클래스, 전체 클래스, 일부만 담겼나].
writeFileSync(path.join(ROOT, 'data/full-index.json'), JSON.stringify(Object.fromEntries(Object.entries(manifest).map(([s, f]) => [s, [f.classes, f.of, f.partial ? 1 : 0]]))));
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), files: manifest }));
console.log(made + ' ontologies, ' + (bytes / 1048576).toFixed(1) + ' MB gzip, ' + classes.toLocaleString('en') + ' own classes, ' + properties.toLocaleString('en') + ' properties; ' + missing + ' with statistics but no cached parse; ' + partials + ' hold only part; ' + restricted + ' left out for their licence');
console.log('sharded: ' + (big.join('; ') || 'none'));
