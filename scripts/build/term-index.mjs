// 용어 이름으로 찾기 위한 색인(data/term-index.json). 이름마다 그 이름의 클래스·속성을 정의한 온톨로지를 적는다.
// 빌드 전에 data/terms 와 data/labels 에서 만든다. 수집 데이터가 없으면(처음 받은 저장소) 아무것도 하지 않는다.
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyOf, readable } from '../ingest/names.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// 조각 이름: 이름의 앞 두 글자를 UTF-8 16진수로. 같은 두 글자로 시작하는 이름이 한 조각에 모이므로 앞부분이 같은 이름도 그 조각에서 찾는다.
// src/lib/catalog.ts의 shardOf와 같아야 한다.
export const shardOf = (key) => Buffer.from([...key].slice(0, 2).join(''), 'utf8').toString('hex');

export async function buildTermIndex(root = ROOT) {
  const catFile = path.join(root, 'data/catalog.json');
  if (!existsSync(catFile)) return null;
  const cat = JSON.parse(await readFile(catFile, 'utf8'));
  const slugs = [];
  const keys = new Map();
  const extra = new Map(); // 라벨 표에만 있는 이름 → 온톨로지 번호들
  for (const r of cat.resources) {
    if (r.check.status !== 'parsed') continue;
    let t;
    try { t = JSON.parse(await readFile(path.join(root, 'data/terms', `${r.slug}.json`), 'utf8')); } catch { continue; }
    const i = slugs.push(r.slug) - 1;
    const mine = new Set();
    const inFile = new Set();
    for (const x of [...t.classes, ...t.properties]) {
      inFile.add(x.iri);
      if (!x.own || x.deprecated) continue;
      // 라벨과 IRI 끝의 이름 둘 다로 찾을 수 있게 한다(라벨이 없거나 다른 말로 붙은 경우).
      const local = x.iri.replace(/^.*[#/]/, '');
      for (const n of [x.label, local]) if (n && readable(n)) { const k = keyOf(n); if (k.length >= 2) mine.add(k); }
    }
    for (const k of mine) { if (!keys.has(k)) keys.set(k, []); keys.get(k).push(i); }
    // 큰 온톨로지는 용어 파일에 일부만 있으므로, 모든 용어가 든 라벨 표(data/labels, scripts/ingest/iri-labels.mjs)의 이름도 넣는다.
    // 용어 파일에 없는 용어의 이름은 따로 모아, 이름의 앞 두 글자별 조각 파일(data/term-index-labels/)에 둔다.
    // 색인 하나로 합치면 33MB가 되어 서버가 처음 뜰 때 읽는 데 오래 걸리므로, 찾을 때 그 이름의 조각만 읽는다(src/lib/catalog.ts의 slugsOf).
    try {
      const { rows } = JSON.parse(gunzipSync(await readFile(path.join(root, 'data/labels', `${r.slug}.json.gz`))).toString('utf8'));
      const only = new Set();
      // 동의어(7번째 칸)는 용어 파일에 있는 용어의 것도 넣는다(용어 파일의 이름 색인은 라벨과 IRI 끝 이름만 본다).
      for (const [iri, label, , dep, , , syn] of rows) {
        if (dep) continue;
        const names = inFile.has(iri) ? (syn || []) : [label, iri.replace(/^.*[#/]/, ''), ...(syn || [])];
        for (const n of names) if (n && readable(n)) { const k = keyOf(n); if (k.length >= 2) only.add(k); }
      }
      for (const k of only) { if (!extra.has(k)) extra.set(k, []); extra.get(k).push(i); }
    } catch { /* 라벨 표가 없는 온톨로지 */ }
  }
  const shards = new Map();
  for (const [k, v] of extra) { const s = shardOf(k); if (!shards.has(s)) shards.set(s, []); shards.get(s).push([k, v]); }
  const dir = path.join(root, 'data/term-index-labels');
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const [s, list] of shards) await writeFile(path.join(dir, `${s}.json`), JSON.stringify(Object.fromEntries(list.sort((a, b) => (a[0] < b[0] ? -1 : 1)))));
  const names = new Set([...keys.keys(), ...extra.keys()]).size;
  const out = { generatedAt: cat.generatedAt, slugs, names, keys: Object.fromEntries([...keys].sort((a, b) => (a[0] < b[0] ? -1 : 1))) };
  await writeFile(path.join(root, 'data/term-index.json'), JSON.stringify(out));
  return { ontologies: slugs.length, names };
}

// 상위 온톨로지의 클래스를 자기 클래스의 상위로 둔 온톨로지(data/foundations.json). src/lib/foundation.ts가 읽는다.
// 가져오기·용어 재사용 관계는 카탈로그 네임스페이스로만 잡히므로, 옛 네임스페이스(BFO 1.1, DOLCE-Lite, emmo.info, 옛 gist)를 여기서 함께 본다.
// 클래스 하나라도 그 아래에 두면 그 범주 체계를 받아들인 것이므로 하나로도 센다. 속성(part_of 등)은 범주를 정하지 않으므로 세지 않는다.
// 네임스페이스 표는 src/lib/foundation-ns.json 하나를 서버(src/lib/along.ts)와 함께 쓴다.
export const FOUNDATION_NS = JSON.parse(await readFile(path.join(ROOT, 'src/lib/foundation-ns.json'), 'utf8'));
export async function buildFoundations(root = ROOT) {
  const catFile = path.join(root, 'data/catalog.json');
  if (!existsSync(catFile)) return null;
  const cat = JSON.parse(await readFile(catFile, 'utf8'));
  const out = {};
  for (const r of cat.resources) {
    if (r.check.status !== 'parsed' || FOUNDATION_NS[r.slug]) continue;
    let t;
    try { t = JSON.parse(await readFile(path.join(root, 'data/terms', `${r.slug}.json`), 'utf8')); } catch { continue; }
    const found = {};
    for (const x of t.classes) {
      if (!x.own) continue;
      for (const p of x.parents || []) for (const [f, list] of Object.entries(FOUNDATION_NS)) if (list.some((ns) => p.startsWith(ns))) found[f] = (found[f] || 0) + 1;
    }
    if (Object.keys(found).length) out[r.slug] = found;
  }
  await writeFile(path.join(root, 'data/foundations.json'), JSON.stringify({ generatedAt: cat.generatedAt, bySlug: out }));
  return { ontologies: Object.keys(out).length };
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
  const fd = await buildFoundations();
  if (fd) console.log(`foundations: ${fd.ontologies} ontologies place classes under an upper ontology`);
  if (process.env.VERCEL || process.argv.includes('--compress')) {
    const c = await compressTerms();
    if (c) console.log(`term files: ${c.files} gzipped, ${(c.before / 1048576).toFixed(0)} MB → ${(c.after / 1048576).toFixed(0)} MB`);
  }
}
