// 용어 이름으로 찾기 위한 색인(data/term-index.json). 이름마다 그 이름의 클래스·속성을 정의한 온톨로지를 적는다.
// 빌드 전에 data/terms 에서 만든다. 수집 데이터가 없으면(처음 받은 저장소) 아무것도 하지 않는다.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const r = await buildTermIndex();
  console.log(r ? `term index: ${r.names} names in ${r.ontologies} ontologies (${((Date.now() - t0) / 1000).toFixed(1)}s)` : 'term index: skipped (no data/)');
}
