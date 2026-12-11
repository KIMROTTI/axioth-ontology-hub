import 'server-only';
import { NextResponse } from 'next/server';
import { clientIp } from './cqguard';

// 공개 API 공통: 어디서나 부를 수 있게 CORS를 열고, 주소마다 1분에 60번까지 받는다.
// 셈은 서버 인스턴스의 메모리에서 한다. 인스턴스가 여럿 뜨면 한도가 그만큼 늘어나므로 남용을 완전히 막지는 못하고 줄인다.
// bucket: 한도가 다른 API는 따로 센다(용어 트리는 한 화면에서 여러 번 부르므로 넉넉하게).
const hits = new Map<string, number[]>();
export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, mcp-session-id, mcp-protocol-version, accept' };
export function limited(request: Request, { max = 60, bucket = 'api' }: { max?: number; bucket?: string } = {}): NextResponse | null {
  const key = `${bucket}:${clientIp(request)}`, now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (list.length >= max) return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { ...CORS, 'retry-after': '60' } });
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return null;
}
export const json = (data: unknown, status = 200, cache = true) => NextResponse.json(data, { status, headers: { ...CORS, ...(cache && status === 200 ? { 'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400' } : {}) } });
export const options = () => new NextResponse(null, { status: 204, headers: CORS });
