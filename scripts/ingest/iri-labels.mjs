// IRI → 라벨 표. 숫자로 된 IRI(FOODON_00001261 등)를 사람이 읽는 이름으로 바꾸는 데 쓴다.
// 화면용 용어 파일(data/terms)은 크기를 줄이려고 일부 용어만 남기지만, 이 표에는 정의 파일에서 읽은 자체 용어를 모두 남긴다.
// 행 하나: [iri, 라벨(없으면 ''), 정의 앞 100자(없으면 ''), 폐기면 1, 'c'(클래스)|'p'(속성), 상위 IRI(2개까지), 동의어(있을 때만)].
// 상위 IRI가 있어야 용어 검색과 MCP가 큰 온톨로지에서도 상위 사슬을 따라갈 수 있다. 처음부터 gzip으로 쓴다(data/labels/{slug}.json.gz).
// OLS API로 상위 용어만 받는 거대 온톨로지(GO, ChEBI 등)는 정의 파일을 읽지 않으므로 표가 없다.
//
//   node scripts/ingest/iri-labels.mjs   지난 수집의 캐시(data-cache/ex)로 표를 다시 만든다. 수집을 새로 하지 않는다.
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEF_CHARS = 100;
const MAX_ROWS = 200000;

const TOP = new Set(['http://www.w3.org/2002/07/owl#Thing', 'http://www.w3.org/2000/01/rdf-schema#Resource', 'http://www.w3.org/2002/07/owl#topObjectProperty', 'http://www.w3.org/2002/07/owl#topDataProperty']);
export function labelRows(ex, keep = (t) => t.own) {
  const rows = [];
  const add = (t, kind) => {
    if (rows.length >= MAX_ROWS || !keep(t)) return;
    const def = (t.comment || '').replace(/\s+/g, ' ').trim();
    const up = (t.parents || []).filter((p) => !TOP.has(p)).slice(0, 2);
    const row = [t.iri, t.label || '', def.length > DEF_CHARS ? `${def.slice(0, DEF_CHARS - 1)}…` : def, t.deprecated ? 1 : 0, kind, up];
    if (t.synonyms?.length) row.push(t.synonyms);
    rows.push(row);
  };
  for (const t of ex.classes) add(t, 'c');
  for (const t of ex.properties) add(t, 'p');
  return rows;
}

export async function writeLabels(dataDir, slug, rows) {
  await mkdir(path.join(dataDir, 'labels'), { recursive: true });
  await writeFile(path.join(dataDir, 'labels', `${slug}.json.gz`), gzipSync(JSON.stringify({ slug, rows }), { level: 9 }));
}

// 캐시로 다시 만들기. 추출 결과의 키는 파일 해시로 시작하므로, 카탈로그에 남은 해시로 찾는다.
// 같은 파일을 여러 온톨로지가 쓸 수 있으므로, 용어 파일에 적힌 자체 용어 목록(all)과 겹치는 것만 그 온톨로지의 것으로 본다.
async function rebuild() {
  const cat = JSON.parse(await readFile(path.join(ROOT, 'data/catalog.json'), 'utf8'));
  const exDir = path.join(ROOT, 'data-cache/ex');
  if (!existsSync(exDir)) throw new Error('no data-cache/ex: run pnpm run ingest first');
  const bySha = new Map();
  for (const f of await readdir(exDir)) { const sha = f.split('-')[0]; if (!bySha.has(sha)) bySha.set(sha, []); bySha.get(sha).push(f); }
  const stat = { written: 0, rows: 0, noCache: 0, noTerms: 0 };
  for (const r of cat.resources) {
    const sha = r.check?.sha256;
    if (r.check?.status !== 'parsed' || !sha) continue;
    const files = bySha.get(sha);
    if (!files) { stat.noCache++; continue; }
    let all;
    try { all = JSON.parse(await readFile(path.join(ROOT, 'data/terms', `${r.slug}.json`), 'utf8')).all; } catch { /* 없음 */ }
    if (!Array.isArray(all) || !all.length) { stat.noTerms++; continue; }
    const own = new Set(all);
    let best = null;
    for (const f of files) {
      const ex = JSON.parse(gunzipSync(await readFile(path.join(exDir, f))).toString());
      // all은 6만 개에서 잘리므로, 잘린 경우에는 추출 때의 자체 용어 표시도 함께 본다.
      const rows = labelRows(ex, (t) => own.has(t.iri) || (all.length >= 60000 && t.own));
      if (!best || rows.length > best.length) best = rows;
    }
    if (!best?.length) continue;
    await writeLabels(path.join(ROOT, 'data'), r.slug, best);
    stat.written++; stat.rows += best.length;
  }
  return stat;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const s = await rebuild();
  console.log(`iri labels: ${s.written} ontologies, ${s.rows} terms (${((Date.now() - t0) / 1000).toFixed(0)}s); no cache ${s.noCache}, no term file ${s.noTerms}`);
}
