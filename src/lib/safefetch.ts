import 'server-only';
import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { isIP, type LookupFunction } from 'node:net';

// 실험실이 URL로 파일을 불러올 때 쓰는 안전한 내려받기. 수집기(scripts/ingest/run.mjs)와 같은 규칙:
// HTTP(S)만, 내부 주소 거부, 넘겨주기 다섯 번까지, 크기 한도, 시간 제한. 받은 것은 실행하지 않고 글자로만 돌려준다.
//
// 내부 주소 검사는 실제로 접속할 때의 이름 풀이(lookup)에서 한다. 미리 한 번 풀어 확인하고 접속할 때 다시 풀면,
// 그 사이에 답을 바꾸는 DNS(DNS rebinding)로 검사를 지나 내부 주소에 붙을 수 있다. 여기서는 검사한 주소로만 접속한다.
export const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 15000;

const v4 = (ip: string) => ip.split('.').map(Number);
function isPrivateV4(ip: string) {
  const [a, b, c] = v4(ip);
  return a === 0 || a === 10 || a === 127 || a >= 224 // 이 망, 사설, 루프백, 멀티캐스트·예약·브로드캐스트
    || (a === 100 && b >= 64 && b <= 127) // 통신사 NAT
    || (a === 169 && b === 254) // 링크 로컬(클라우드 메타데이터)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) // 사설
    || (a === 192 && b === 0 && (c === 0 || c === 2)) // IETF 할당, 문서용
    || (a === 198 && (b === 18 || b === 19)) // 성능 시험용
    || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113); // 문서용
}
function isPrivateV6(ip: string) {
  const v = ip.toLowerCase();
  // IPv4를 품은 주소(::ffff:, ::, 64:ff9b:: NAT64, 2002:: 6to4)는 안의 IPv4로 내부망에 닿을 수 있어 모두 막는다.
  return v === '::' || v === '::1' || v.startsWith('::ffff:') || /^::[0-9.]+$/.test(v) || v.startsWith('64:ff9b:') || v.startsWith('2002:')
    || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || /^fe[c-f]/.test(v) || v.startsWith('ff') || v.startsWith('100::') || v.startsWith('2001:db8:');
}
export function isPrivateAddress(ip: string) {
  return isIP(ip) === 6 ? isPrivateV6(ip) : isPrivateV4(ip);
}

/** 접속할 때 쓰는 이름 풀이. 풀린 주소 중 하나라도 내부 주소면 접속하지 않는다. */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    const list = addresses as LookupAddress[];
    if (!list.length || list.some((a) => isPrivateAddress(a.address))) return callback(Object.assign(new Error('internal'), { code: 'EINTERNAL' }), '', 0);
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

function check(u: URL) {
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('protocol');
  if (u.username || u.password) throw new Error('credentials');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  // 주소를 숫자로 적으면 이름 풀이를 거치지 않으므로 여기서 막는다.
  if (isIP(host) && isPrivateAddress(host)) throw new Error('internal');
}

type Hop = { status: number; location: string | null; body: Buffer | null };
function get(u: URL): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.get(u, {
      lookup: safeLookup,
      headers: { accept: 'text/turtle, application/n-triples, application/trig, application/n-quads, text/plain;q=0.5, */*;q=0.1', 'user-agent': 'axioth-ontology-hub-lab' },
      timeout: TIMEOUT_MS,
    }, (res) => {
      const status = res.statusCode || 0;
      const location = res.headers.location || null;
      if ((status >= 300 && status < 400) || status < 200 || status >= 300) { res.resume(); return resolve({ status, location, body: null }); }
      if (Number(res.headers['content-length'] || 0) > MAX_BYTES) { res.destroy(); return reject(new Error('too_large')); }
      const chunks: Buffer[] = [];
      let total = 0;
      res.on('data', (c: Buffer) => { total += c.length; if (total > MAX_BYTES) { res.destroy(); reject(new Error('too_large')); return; } chunks.push(c); });
      res.on('end', () => resolve({ status, location, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e: NodeJS.ErrnoException) => reject(e.code === 'EINTERNAL' ? new Error('internal') : e));
  });
}

export async function fetchText(raw: string): Promise<{ text: string; url: string }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 6; hop++) {
    check(url);
    const r = await get(url);
    if (r.status >= 300 && r.status < 400 && r.location) { url = new URL(r.location, url); continue; }
    if (!r.body) throw new Error(`http ${r.status}`);
    return { text: r.body.toString('utf8'), url: url.href };
  }
  throw new Error('redirects');
}
