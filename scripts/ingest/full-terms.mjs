// 온톨로지마다 "자르지 않은" 용어 파일을 만든다: data/full/<slug>.json.gz
// 화면용 파일(data/terms/<slug>.json)은 클래스 500개, 속성 300개까지만 담는다. 이 파일은 이름과 관계(상위, 정의역, 치역)를 전부 담고 설명은 뺀다.
// 다시 내려받지 않는다. 수집이 남긴 추출 결과(data-cache/ex, data-cache/ols)를 읽는다. 수집을 한 기계에서 수집 뒤에 돌린다.
//   node scripts/ingest/full-terms.mjs
// 만든 파일은 scripts/store/blob.mjs push-full 로 Vercel Blob에 온톨로지별로 올린다. 서버는 필요할 때 그 파일 하나만 읽는다(src/lib/fullterms.ts).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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

// 형식: classes[iri] = [이름, [상위...], 표시], properties[iri] = [이름, 종류, [정의역], [치역], [상위], 표시]. 표시: 1 자체 용어, 2 폐기.
const flags = (t) => (t.own === false ? 0 : 1) | (t.deprecated ? 2 : 0);
const manifest = {};
let made = 0, missing = 0, bytes = 0, classes = 0, properties = 0, partials = 0;
const big = [];
for (const r of catalog.resources) {
  if (!r.stats) continue;
  let ex = findEx(r);
  if (!ex) { missing++; continue; }
  if (r.stats.basis !== 'ols4' && ownCount(ex) !== (r.stats.classes || 0)) ex = fixOwn(r, ex);
  const out = { v: 1, slug: r.slug, classes: {}, properties: {} };
  for (const c of ex.classes || []) out.classes[c.iri] = [c.label || null, c.parents || [], flags(c)];
  for (const p of ex.properties || []) out.properties[p.iri] = [p.label || null, p.kind || 'property', p.domain || [], p.range || [], p.parents || [], flags(p)];
  const own = Object.values(out.classes).filter((c) => c[2] === 1).length;
  // 통계(레지스트리가 알려 준 전체 수)보다 적으면 일부만 담긴 것이다. 아주 큰 온톨로지는 수집이 표본만 받았다.
  const partial = own < (r.stats.classes || 0);
  out.counts = { classes: own, properties: Object.values(out.properties).filter((p) => p[5] === 1).length, of: r.stats.classes || 0, partial };
  const gz = gzipSync(JSON.stringify(out), { level: 9 });
  writeFileSync(path.join(OUT, r.slug + '.json.gz'), gz);
  if (partial) partials++;
  manifest[r.slug] = { bytes: gz.length, classes: own, of: out.counts.of, partial, properties: out.counts.properties, sha256: createHash('sha256').update(gz).digest('hex') };
  made++; bytes += gz.length; classes += own; properties += out.counts.properties;
  if (gz.length > 2 * 1048576) big.push(r.slug + ' ' + (gz.length / 1048576).toFixed(1) + 'MB ' + own);
}
// 화면이 "이 온톨로지는 얼마나 알고 있나"를 적을 수 있게, 작은 목록을 배포 묶음에 들어가는 자리에 따로 둔다: [담긴 클래스, 전체 클래스, 일부만 담겼나].
writeFileSync(path.join(ROOT, 'data/full-index.json'), JSON.stringify(Object.fromEntries(Object.entries(manifest).map(([s, f]) => [s, [f.classes, f.of, f.partial ? 1 : 0]]))));
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), files: manifest }));
console.log(made + ' files, ' + (bytes / 1048576).toFixed(1) + ' MB gzip, ' + classes.toLocaleString('en') + ' own classes, ' + properties.toLocaleString('en') + ' properties; ' + missing + ' ontologies with statistics but no cached parse; ' + partials + ' files hold only part of their ontology');
console.log('over 2 MB: ' + (big.join('; ') || 'none'));
