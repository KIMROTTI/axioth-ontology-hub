// 용어 이름으로 찾기 위한 색인(data/term-index.json). 이름마다 그 이름의 클래스·속성을 정의한 온톨로지를 적는다.
// 빌드 전에 data/terms 에서 만든다. 수집 데이터가 없으면(처음 받은 저장소) 아무것도 하지 않는다.
import { existsSync } from 'node:fs';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyOf, readable } from '../ingest/names.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export async function buildTermIndex(root = ROOT) {
  const catFile = path.join(root, 'data/catalog.json');
  if (!existsSync(catFile)) return null;
  const cat = JSON.parse(await readFile(catFile, 'utf8'));
  const slugs = [];
  const keys = new Map();
  for (const r of cat.resources) {
    if (r.check.status !== 'parsed') continue;
    let t;
    try { t = JSON.parse(await readFile(path.join(root, 'data/terms', `${r.slug}.json`), 'utf8')); } catch { continue; }
    const i = slugs.push(r.slug) - 1;
    const mine = new Set();
    for (const x of [...t.classes, ...t.properties]) {
      if (!x.own || x.deprecated) continue;
      // 라벨과 IRI 끝의 이름 둘 다로 찾을 수 있게 한다(라벨이 없거나 다른 말로 붙은 경우).
      const local = x.iri.replace(/^.*[#/]/, '');
      for (const n of [x.label, local]) if (n && readable(n)) { const k = keyOf(n); if (k.length >= 2) mine.add(k); }
    }
    for (const k of mine) { if (!keys.has(k)) keys.set(k, []); keys.get(k).push(i); }
  }
  const out = { generatedAt: cat.generatedAt, slugs, keys: Object.fromEntries([...keys].sort((a, b) => (a[0] < b[0] ? -1 : 1))) };
  await writeFile(path.join(root, 'data/term-index.json'), JSON.stringify(out));
  return { ontologies: slugs.length, names: keys.size };
}

// Vercel 빌드에서는 용어 파일을 gzip으로 바꿔 둔다. 온톨로지 페이지 함수에 함께 묶이므로 함수 크기 한도(250MB) 안에 들게 한다.
// 서버는 .json.gz를 먼저 읽는다(src/lib/catalog.ts의 getTerms). 로컬과 수집기는 일반 JSON을 그대로 쓴다.
export async function compressTerms(root = ROOT) {
  const dir = path.join(root, 'data/terms');
  if (!existsSync(dir)) return null;
  let before = 0, after = 0, n = 0;
  for (const f of await readdir(dir)) {
    if (!f.endsWith('.json')) continue;
    const buf = await readFile(path.join(dir, f));
    const gz = gzipSync(buf, { level: 9 });
    await writeFile(path.join(dir, `${f}.gz`), gz);
    await rm(path.join(dir, f));
    before += buf.length; after += gz.length; n++;
  }
  return { files: n, before, after };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const r = await buildTermIndex();
  console.log(r ? `term index: ${r.names} names in ${r.ontologies} ontologies (${((Date.now() - t0) / 1000).toFixed(1)}s)` : 'term index: skipped (no data/)');
  if (process.env.VERCEL || process.argv.includes('--compress')) {
    const c = await compressTerms();
    if (c) console.log(`term files: ${c.files} gzipped, ${(c.before / 1048576).toFixed(0)} MB → ${(c.after / 1048576).toFixed(0)} MB`);
  }
}
