// 온톨로지마다 수집한 용어 전체를 꺼내 주는 곳. 파일 만들기(full-terms.mjs)와 데이터베이스 넣기(scripts/store/db.mjs)가 같이 쓴다.
// 어디서 오는가: 큰 파일 수집(big.mjs)의 결과가 있으면 그것, 없으면 기본 수집이 남긴 추출 결과(data-cache/ex, data-cache/ols).
import { createReadStream, existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGunzip, gunzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(ROOT, 'data-cache');
export const catalog = JSON.parse(readFileSync(path.join(ROOT, 'data/catalog.json'), 'utf8'));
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

// 사용 조건이 재배포를 막는 것(UMLS 라이선스, OMIM 이용 약관)은 수집은 하되 내보내지 않는다.
export const RESTRICTED = /uts\.nlm\.nih\.gov|omim\.org\/help\/agreement|rsna\.org\/.*license|rightsstatements\.org\/vocab\/InC/i;
// 카탈로그에 라이선스가 적혀 있지 않지만 UMLS 라이선스(제한 범주)에 묶인 어휘. SNOMED 계열, Read Codes, MedDRA, CPT 등.
export const RESTRICTED_SLUGS = new Set(['snmi', 'snomedct', 'snomed', 'rctv2', 'rcd', 'meddra', 'mdr', 'cpt', 'hcpcs', 'nddf', 'medcin', 'mddb', 'icpc2p', 'lnc', 'loinc', 'omim', 'rxnorm', 'icd10pcs', 'vandf']);
export const isRestricted = (r) => RESTRICTED_SLUGS.has(r.slug) || RESTRICTED_SLUGS.has((r.prefix || '').toLowerCase()) || RESTRICTED.test(r.license?.url || r.license?.label || '');
const BIG = path.join(CACHE, 'big');
export const bigStatus = existsSync(path.join(BIG, 'status.json')) ? JSON.parse(readFileSync(path.join(BIG, 'status.json'), 'utf8')) : {};
/** 큰 파일 수집(big.mjs)의 결과: 한 줄에 용어 하나. NCBITaxon은 풀면 600MB가 넘어 문자열 하나로 읽을 수 없으므로 줄 단위로 읽는다. */
async function readBig(slug) {
  const f = path.join(BIG, slug + '.ndjson.gz');
  if (bigStatus[slug]?.error || !existsSync(f)) return null;
  const classes = [], properties = [];
  // readline은 U+2028·U+2029도 줄바꿈으로 보아 이름 안의 그 문자에서 줄을 자른다(DrugBank 이름에 있다). 진짜 줄바꿈(\n)으로만 나눈다.
  let rest = '';
  const take = (line) => { if (!line) return; const x = JSON.parse(line); (x.kind === 'property' ? properties : classes).push(x); };
  for await (const chunk of createReadStream(f).pipe(createGunzip()).setEncoding('utf8')) { const parts = (rest + chunk).split('\n'); rest = parts.pop(); for (const l of parts) take(l); }
  take(rest);
  return { classes, properties, complete: true };
}

/**
 * 온톨로지를 하나씩 꺼낸다. { r, ex: { classes, properties }, fromBig, counts } 또는 건너뛴 이유.
 * counts.of: 원본을 통째로 읽었으면 담긴 수가 전부다. 아니면 레지스트리가 알려 준 수. partial: 그보다 적게 담겼다.
 */
export async function* ontologies({ only } = {}) {
  for (const r of catalog.resources) {
    if (only && !only.includes(r.slug)) continue;
    const fromBig = await readBig(r.slug);
    if (!r.stats && !fromBig) continue;
    if (isRestricted(r)) { yield { r, skipped: 'licence' }; continue; }
    let ex = fromBig || findEx(r);
    if (!ex) { yield { r, skipped: 'no cached parse' }; continue; }
    if (!fromBig && r.stats.basis !== 'ols4' && ownCount(ex) !== (r.stats.classes || 0)) ex = fixOwn(r, ex);
    const ownClasses = (ex.classes || []).filter((c) => c.own !== false && !c.deprecated).length;
    const ownProps = (ex.properties || []).filter((p) => p.own !== false && !p.deprecated).length;
    const of = fromBig ? ownClasses : r.stats.classes || 0;
    yield { r, ex, fromBig: !!fromBig, source: fromBig ? bigStatus[r.slug]?.url : null, counts: { classes: ownClasses, properties: ownProps, of, partial: !fromBig && ownClasses < of } };
  }
}
