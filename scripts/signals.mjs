// 익명 집계 읽기(src/lib/signal.ts). Upstash Redis 환경 변수가 필요하다: vercel env pull 로 받은 .env.local 등.
// 실행: npm run signals -- [일수, 기본 30]
import { existsSync, readFileSync } from 'node:fs';
for (const f of ['.env.local', '.env']) if (existsSync(f)) for (const line of readFileSync(f, 'utf8').split('\n')) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, ''); }
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
if (!URL_ || !TOKEN) { console.error('Upstash Redis 환경 변수가 없습니다 (UPSTASH_REDIS_REST_URL/TOKEN 또는 KV_REST_API_URL/TOKEN).'); process.exit(1); }
const days = Number(process.argv[2]) || 30;
const call = async (cmds) => (await (await fetch(`${URL_}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(cmds) })).json()).map((x) => x.result);
const dates = Array.from({ length: days }, (_, i) => new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10));
const rows = await call(dates.map((d) => ['HGETALL', `sig:${d}`]));
const total = {};
dates.forEach((d, i) => {
  const r = rows[i] || [];
  if (!r.length) return;
  const o = {};
  for (let j = 0; j < r.length; j += 2) { o[r[j]] = Number(r[j + 1]); total[r[j]] = (total[r[j]] || 0) + Number(r[j + 1]); }
  console.log(d, JSON.stringify(o));
});
console.log(`\n최근 ${days}일 합계`, total);
const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
const misses = await call(months.map((m) => ['ZREVRANGE', `sig:miss:${m}`, 0, 29, 'WITHSCORES']));
months.forEach((m, i) => { const r = misses[i] || []; if (r.length) console.log(`\n${m} 결과 없는 용어 검색`, Array.from({ length: r.length / 2 }, (_, j) => `${r[2 * j]}(${r[2 * j + 1]})`).join(', ')); });
