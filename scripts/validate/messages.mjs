// 메시지 키 집합과 매개변수가 모든 locale에서 일치하는지 확인한다 (L10N-02). 불일치 시 종료 코드 1.
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../../messages/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const dicts = Object.fromEntries(files.map((f) => [f.replace('.json', ''), JSON.parse(readFileSync(new URL(f, dir), 'utf8'))]));
const base = dicts.en;
const params = (v) => [...new Set((typeof v === 'string' ? v : Object.values(v).join(' ')).match(/\{\w+\}/g) || [])].sort().join(',');
let errors = 0;
for (const [loc, d] of Object.entries(dicts)) {
  for (const k of Object.keys(base)) {
    if (!(k in d)) { console.error(`${loc}: missing ${k}`); errors++; }
    else if (params(d[k]) !== params(base[k])) { console.error(`${loc}: parameter mismatch in ${k}: ${params(d[k])} vs ${params(base[k])}`); errors++; }
  }
  for (const k of Object.keys(d)) if (!(k in base)) { console.error(`${loc}: extra key ${k}`); errors++; }
}
console.log(`${files.length} locales, ${Object.keys(base).length} keys, ${errors} errors`);
process.exit(errors ? 1 : 0);
