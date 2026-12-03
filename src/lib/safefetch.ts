import 'server-only';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

// 실험실이 URL로 파일을 불러올 때 쓰는 안전한 내려받기. 수집기(scripts/ingest/run.mjs)와 같은 규칙:
// HTTP(S)만, 내부 주소 거부, 넘겨주기 다섯 번까지, 크기 한도, 시간 제한. 받은 것은 실행하지 않고 글자로만 돌려준다.
export const MAX_BYTES = 8 * 1024 * 1024;

function isPrivateAddress(ip: string) {
  if (ip.includes(':')) {
    const v = ip.toLowerCase();
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function assertPublic(u: URL) {
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('protocol');
  if (u.username || u.password) throw new Error('credentials');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new Error('internal');
}

export async function fetchText(raw: string): Promise<{ text: string; url: string }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: 'manual', headers: { accept: 'text/turtle, application/n-triples, application/trig, application/n-quads, text/plain;q=0.5, */*;q=0.1', 'user-agent': 'ontology-hub-lab/0.1' }, signal: AbortSignal.timeout(15000) });
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) { await res.body?.cancel(); url = new URL(loc, url); continue; }
    if (!res.ok) { await res.body?.cancel(); throw new Error(`http ${res.status}`); }
    if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) { await res.body?.cancel(); throw new Error('too_large'); }
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      total += chunk.length;
      if (total > MAX_BYTES) throw new Error('too_large');
      chunks.push(chunk);
    }
    return { text: Buffer.concat(chunks).toString('utf8'), url: url.href };
  }
  throw new Error('redirects');
}
