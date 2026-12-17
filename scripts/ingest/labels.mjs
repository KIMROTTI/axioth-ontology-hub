// 용어 이름을 온톨로지 사이에서 견주기 위한 정규화와, 이름마다 그것을 정의한 온톨로지 수(data/label-df.json).
// 역량 질문 화면이 "어느 분야에나 나오는 이름"을 가려내는 데 쓴다. 수집 끝에 만들고, 따로 실행할 수도 있다: pnpm run labels
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { keyOf, readable } from './names.mjs';

export async function buildLabelStats(root) {
  const cat = JSON.parse(await readFile(path.join(root, 'data/catalog.json'), 'utf8'));
  const df = new Map();
  let total = 0;
  for (const r of cat.resources) {
    if (r.check.status !== 'parsed') continue;
    let t;
    try { t = JSON.parse(await readFile(path.join(root, 'data/terms', `${r.slug}.json`), 'utf8')); } catch { continue; }
    total++;
    const keys = new Set();
    for (const x of [...t.classes, ...t.properties]) if (x.own && !x.deprecated && readable(x.label)) { const k = keyOf(x.label); if (k) keys.add(k); }
    for (const k of keys) df.set(k, (df.get(k) || 0) + 1);
  }
  // 드문 이름은 "흔하지 않다"는 것만 알면 되므로 다섯 곳 이상에 나오는 것만 남긴다.
  const kept = Object.fromEntries([...df].filter(([, n]) => n >= 5).sort((a, b) => b[1] - a[1]));
  await writeFile(path.join(root, 'data/label-df.json'), JSON.stringify({ total, df: kept }));
  return { ontologies: total, names: Object.keys(kept).length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  console.log('labels:', JSON.stringify(await buildLabelStats(path.resolve(path.dirname(process.argv[1]), '../..'))), `in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
