import 'server-only';
import { NextResponse } from 'next/server';
import { clientIp } from './cqguard';

// 공개 API 공통: 어디서나 부를 수 있게 CORS를 열고, 주소마다 1분에 60번까지 받는다.
const hits = new Map<string, number[]>();
export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, mcp-session-id, mcp-protocol-version, accept' };
export function limited(request: Request): NextResponse | null {
  const ip = clientIp(request), now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 60) return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { ...CORS, 'retry-after': '60' } });
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return null;
}
export const json = (data: unknown, status = 200, cache = true) => NextResponse.json(data, { status, headers: { ...CORS, ...(cache && status === 200 ? { 'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400' } : {}) } });
export const options = () => new NextResponse(null, { status: 204, headers: CORS });
