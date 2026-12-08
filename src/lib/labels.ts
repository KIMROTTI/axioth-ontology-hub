import 'server-only';
// IRI → 라벨 표(data/labels/{slug}.json.gz, scripts/ingest/iri-labels.mjs가 만든다)를 읽는다.
// 숫자로 된 IRI(FOODON_00001261 등)를 사람이 읽는 이름으로 바꾸고, 에이전트가 단 주석 라벨이 맞는지 대조하는 데 쓴다.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

export type LabelEntry = { label: string; definition: string; deprecated: boolean };

// 최근에 쓴 온톨로지의 표만 메모리에 둔다(가장 큰 표도 압축을 풀면 수 MB).
const tables = new Map<string, Map<string, LabelEntry> | null>();
export async function getLabels(slug: string): Promise<Map<string, LabelEntry> | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  if (tables.has(slug)) { const v = tables.get(slug)!; tables.delete(slug); tables.set(slug, v); return v; }
  let m: Map<string, LabelEntry> | null = null;
  try {
    const d = JSON.parse(gunzipSync(await readFile(path.join(process.cwd(), 'data', 'labels', `${slug}.json.gz`))).toString('utf8')) as { rows: [string, string, string, number][] };
    m = new Map(d.rows.map(([iri, label, definition, dep]) => [iri, { label, definition, deprecated: dep === 1 }]));
  } catch { /* 표가 없는 온톨로지(OLS API로 일부만 받는 거대 온톨로지 등) */ }
  tables.set(slug, m);
  if (tables.size > 24) tables.delete(tables.keys().next().value!);
  return m;
}

// 주석 라벨과 실제 라벨이 같은가. 대소문자, 공백, 밑줄·하이픈, 언어 태그("..."@en) 차이는 무시한다.
export const sameLabel = (a: string, b: string) => {
  const n = (s: string) => s.replace(/^["']|["'](@[a-z-]+)?$/gi, '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
  return n(a) === n(b);
};
