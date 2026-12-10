// 온톨로지마다 "자르지 않은" 용어 파일을 만든다: data/full/<slug>.json.gz
// 화면용 파일(data/terms/<slug>.json)은 클래스 500개, 속성 300개까지만 담는다. 이 파일은 이름과 관계(상위, 정의역, 치역)를 전부 담고 설명은 뺀다.
// 다시 내려받지 않는다. 수집이 남긴 추출 결과(data-cache/ex, data-cache/ols)를 읽는다. 수집을 한 기계에서 수집 뒤에 돌린다.
//   node scripts/ingest/full-terms.mjs
// 만든 파일은 scripts/store/blob.mjs push-full 로 Vercel Blob에 온톨로지별로 올린다. 서버는 필요할 때 그 파일 하나만 읽는다(src/lib/fullterms.ts).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(ROOT, 'data-cache');
const OUT = path.join(ROOT, 'data/full');
mkdirSync(OUT, { recursive: true });

const catalog = JSON.parse(readFileSync(path.join(ROOT, 'data/catalog.json'), 'utf8'));
const readGz = (f) => JSON.parse(gunzipSync(readFileSync(f)).toString());
// 추출 결과의 파일 이름은 "<받은 파일의 SHA-256>-<이름공간과 파서 판의 해시>"다(run.mjs 의 exKey).
// 같은 파일을 다른 이름공간으로 읽은 결과가 여럿 있을 수 있어, 자체 클래스 수가 카탈로그의 통계와 가장 가까운 것을 고른다.
const EX_FILES = new Map();
for (const f of readdirSync(path.join(CACHE, 'ex'))) { const sha = f.split('-')[0]; EX_FILES.set(sha, [...(EX_FILES.get(sha) || []), f]); }
const ownCount = (ex) => (ex.classes || []).filter((c) => c.own !== false && !c.deprecated).length;
function findEx(r) {
  if (r.stats?.basis === 'ols4') {
    for (const id of [r.prefix?.toLowerCase(), r.slug]) { const f = path.join(CACHE, 'ols', id + '.json.gz'); if (id && existsSync(f)) return { ...readGz(f), properties: [] }; }
    return null;
  }
  const files = EX_FILES.get(r.check?.sha256) || [];
  let best = null;
  for (const f of files) { const ex = readGz(path.join(CACHE, 'ex', f)); const d = Math.abs(ownCount(ex) - (r.stats.classes || 0)) + Math.abs((ex.properties || []).filter((p) => p.own !== false && !p.deprecated).length - (r.stats.properties || 0)); if (!best || d < best.d) best = { ex, d }; }
  return best?.ex || null;
}

// 캐시에 적힌 "자체 용어" 표시는 그 추출에 쓴 이름공간 기준이라, 카탈로그의 이름공간과 다를 때가 있다(http와 https, 파일 머리에서 읽은 이름공간 등).
// 수집이 실제로 자체 용어로 본 것은 화면용 파일(data/terms)에 남아 있으므로, 거기서 자체 용어의 이름공간을 다시 읽어 표시를 고친다.
const nsOf = (iri) => { const m = iri.match(/^(.*[#/])([A-Za-z][A-Za-z0-9]*_)?(?=[^#/]*$)/); return m ? m[1] + (m[2] && /^\d/.test(iri.slice(m[0].length)) ? m[2] : '') : iri; };
function fixOwn(r, ex) {
  let shown;
  try { shown = JSON.parse(readFileSync(path.join(ROOT, 'data/terms', r.slug + '.json'), 'utf8')); } catch { return ex; }
  const spaces = new Set([...shown.classes, ...shown.properties].filter((x) => x.own).map((x) => nsOf(x.iri)));
  if (!spaces.size) return ex;
  const own = (x) => ({ ...x, own: spaces.has(nsOf(x.iri)) });
  return { ...ex, classes: (ex.classes || []).map(own), properties: (ex.properties || []).map(own) };
}

// 형식(작은 온톨로지, 파일 하나): classes[iri] = [이름, [상위...], 표시], properties[iri] = [이름, 종류, [정의역], [치역], [상위], 표시]. 표시: 1 자체 용어, 2 폐기.
// 큰 온톨로지는 조각으로 나눈다(SHARD_OVER 넘는 용어). full/<slug>/meta.json.gz, t<k>.json.gz(용어와 그 자식), q<xx>.json.gz(이름 찾기).
// 조각 번호는 IRI의 FNV-1a 해시를 조각 수로 나눈 나머지다. src/lib/fullterms.ts 의 shardOf 와 같아야 한다.
const SHARD_OVER = 60000;
const SHARD_TERMS = 30000; // 조각 하나에 담는 용어 수(대략)
const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// 이름 찾기 조각의 열쇠: 낱말의 앞 글자(이름 붙은 용어가 30만 개를 넘으면 앞 두 글자). fullterms.ts 의 qKey 와 같아야 한다.
const qKey = (w, len) => { const k = w.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '').slice(0, len); return k.length === len ? k : '_'; };
const flags = (t) => (t.own === false ? 0 : 1) | (t.deprecated ? 2 : 0);
// 사용 조건이 재배포를 막는 것(UMLS 라이선스, OMIM 이용 약관)은 수집은 하되 내보내지 않는다.
const RESTRICTED = /uts\.nlm\.nih\.gov|omim\.org\/help\/agreement/;
const BIG = path.join(CACHE, 'big');
const bigStatus = existsSync(path.join(BIG, 'status.json')) ? JSON.parse(readFileSync(path.join(BIG, 'status.json'), 'utf8')) : {};
/** 큰 파일 수집(big.mjs)의 결과: 한 줄에 용어 하나. */
function readBig(slug) {
  const f = path.join(BIG, slug + '.ndjson.gz');
  if (bigStatus[slug]?.error || !existsSync(f)) return null;
  const text = gunzipSync(readFileSync(f)).toString('utf8');
  const classes = [], properties = [];
  let i = 0;
  while (i < text.length) { const j = text.indexOf('\n', i); const line = text.slice(i, j < 0 ? text.length : j); i = j < 0 ? text.length : j + 1; if (!line) continue; const x = JSON.parse(line); (x.kind === 'property' ? properties : classes).push(x); }
  return { classes, properties, complete: true };
}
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
for (const r of catalog.resources) {
  const fromBig = readBig(r.slug);
  if (!r.stats && !fromBig) continue;
  if (RESTRICTED.test(r.license?.url || r.license?.label || '')) { restricted++; continue; }
  let ex = fromBig || findEx(r);
  if (!ex) { missing++; continue; }
  if (!fromBig && r.stats.basis !== 'ols4' && ownCount(ex) !== (r.stats.classes || 0)) ex = fixOwn(r, ex);
  const ownClasses = (ex.classes || []).filter((c) => c.own !== false && !c.deprecated).length;
  const ownProps = (ex.properties || []).filter((p) => p.own !== false && !p.deprecated).length;
  // 원본 파일을 통째로 읽었으면(큰 파일 수집) 그것이 전부다. 아니면 레지스트리가 알려 준 수보다 적을 때 일부만 담긴 것이다.
  const of = fromBig ? ownClasses : r.stats.classes || 0;
  const partial = !fromBig && ownClasses < of;
  const counts = { classes: ownClasses, properties: ownProps, of, partial };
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
  manifest[r.slug] = { ...entry, classes: ownClasses, of, partial, properties: ownProps, ...(fromBig ? { source: bigStatus[r.slug]?.url } : {}) };
  made++; bytes += entry.bytes; classes += ownClasses; properties += ownProps;
}
// 화면이 "이 온톨로지는 얼마나 알고 있나"를 적을 수 있게, 작은 목록을 배포 묶음에 들어가는 자리에 따로 둔다: [담긴 클래스, 전체 클래스, 일부만 담겼나].
writeFileSync(path.join(ROOT, 'data/full-index.json'), JSON.stringify(Object.fromEntries(Object.entries(manifest).map(([s, f]) => [s, [f.classes, f.of, f.partial ? 1 : 0]]))));
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), files: manifest }));
console.log(made + ' ontologies, ' + (bytes / 1048576).toFixed(1) + ' MB gzip, ' + classes.toLocaleString('en') + ' own classes, ' + properties.toLocaleString('en') + ' properties; ' + missing + ' with statistics but no cached parse; ' + partials + ' hold only part; ' + restricted + ' left out for their licence');
console.log('sharded: ' + (big.join('; ') || 'none'));
