import { NextResponse } from 'next/server';
import { clientIp, sameSite } from '@/lib/cqguard';
import { fetchText } from '@/lib/safefetch';

// 실험실: 공개된 파일을 URL로 불러온다. 이 사이트의 화면에서 온 요청만 받고, 주소마다 10분에 20번까지.
const hits = new Map<string, number[]>();
const allowed = (ip: string) => {
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 600_000);
  if (list.length >= 20) return false;
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return true;
};

export async function POST(request: Request) {
  if (!sameSite(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!allowed(clientIp(request))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  let url = '';
  try { url = String((await request.json()).url || '').trim().slice(0, 2000); } catch { /* 아래에서 거절 */ }
  if (!/^https?:\/\//i.test(url)) return NextResponse.json({ error: 'invalid_url' }, { status: 400 });
  try {
    const got = await fetchText(url);
    return NextResponse.json(got);
  } catch (e) {
    const m = (e as Error).message;
    return NextResponse.json({ error: m === 'too_large' ? 'too_large' : m === 'internal' || m === 'protocol' || m === 'credentials' ? 'blocked' : 'unreachable' }, { status: 422 });
  }
}
