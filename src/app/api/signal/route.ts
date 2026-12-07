import { allowCheap, clientIp, sameSite } from '@/lib/cqguard';
import { EVENTS, record } from '@/lib/signal';

// 화면에서 일어난 사건 하나를 센다(src/lib/signal.ts). 이 사이트 화면에서 보낸 것만 받는다.
export async function POST(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 });
  if (await allowCheap(clientIp(request))) return new Response(null, { status: 429 });
  const body = await request.json().catch(() => null) as { e?: unknown } | null;
  const e = String(body?.e || '');
  if (!(EVENTS as readonly string[]).includes(e)) return new Response(null, { status: 400 });
  await record(e as (typeof EVENTS)[number]);
  return new Response(null, { status: 204 });
}
