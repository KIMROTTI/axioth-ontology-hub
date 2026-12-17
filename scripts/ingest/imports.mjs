// 온톨로지마다 정의 파일이 owl:imports로 적은 IRI 목록(catalog.json 의 resources[].imports)을 지난 수집의 캐시로 다시 채운다.
// 수집(run.mjs)도 같은 목록을 만든다. 이 스크립트는 수집을 새로 하지 않고 기존 data/ 에 목록을 더할 때 쓴다.
//
//   node scripts/ingest/imports.mjs   data/catalog.json 을 data-cache/ex 로 고쳐 쓴다(올리려면 이어서 pnpm run data:push).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { declaredImports, makeResolver } from './resolve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catFile = path.join(ROOT, 'data/catalog.json');
const exDir = path.join(ROOT, 'data-cache/ex');
const cat = JSON.parse(readFileSync(catFile, 'utf8'));

// 추출 캐시 파일 이름은 "<정의 파일 SHA-256>-<이름공간·파서 판 해시>"다. 온톨로지 헤더는 이름공간과 상관없이 같으므로 아무 것이나 읽는다.
const exBySha = new Map();
for (const f of readdirSync(exDir)) { const sha = f.split('-')[0]; if (!exBySha.has(sha)) exBySha.set(sha, f); }

const oboPrefix = new Map(cat.resources.filter((r) => r.source === 'obo').map((r) => [r.prefix, r.slug]));
const resolveIri = makeResolver(cat.resources, oboPrefix);
let filled = 0, withImports = 0, external = 0;
for (const r of cat.resources) {
  const f = exBySha.get(r.check?.sha256);
  if (!f) continue;
  const header = JSON.parse(gunzipSync(readFileSync(path.join(exDir, f))).toString()).header;
  if (!header) continue;
  r.imports = declaredImports(header.imports, r.slug, resolveIri);
  filled++;
  if (r.imports.length) withImports++;
  external += r.imports.filter((x) => !x.slug).length;
}
writeFileSync(catFile, JSON.stringify(cat));
console.log(`imports: ${filled} resources read, ${withImports} import something, ${external} imported IRIs not in the hub`);
