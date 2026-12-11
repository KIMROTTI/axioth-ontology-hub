import { NextResponse } from 'next/server';
import { ALIGN_MAX_BYTES, alignTerms } from '@/lib/align';
import { limited } from '@/lib/apiutil';
import { readBody, sameSite, type Refusal } from '@/lib/cqguard';

// 실험실의 정렬 후보(src/lib/align.ts). 이 사이트의 화면에서 온 요청만 받는다. 바깥에서는 /api/v1/align 을 쓴다.
export async function POST(request: Request) {
  if (!sameSite(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const block = limited(request, { bucket: 'align' }); if (block) return block;
  const body = await readBody<{ terms?: unknown; ns?: unknown }>(request, ALIGN_MAX_BYTES);
  if (body && typeof body === 'object' && 'status' in body) { const r = body as Refusal; return NextResponse.json({ error: r.error }, { status: r.status }); }
  return NextResponse.json(await alignTerms(body ?? {}));
}
