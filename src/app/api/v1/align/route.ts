import { ALIGN_MAX_BYTES, alignTerms } from '@/lib/align';
import { json, limited, options } from '@/lib/apiutil';
import { readBody, type Refusal } from '@/lib/cqguard';

// POST /api/v1/align {"terms": [{"iri": "Recording", "label": "Recording", "kind": "class"}]} (300개까지)
// 내 클래스·속성의 이름과 같은 이름을 정의한 공개 온톨로지의 용어를 찾는다. 이름만 보면 되므로 iri에는 끝 이름만 넣어도 된다.
// 화면이 쓰는 /api/align과 같은 계산(src/lib/align.ts)이고, 바깥(명령줄 도구 등)에서 부를 수 있게 CORS와 요청 제한을 붙였다. 받은 이름은 저장하지 않는다.
export async function POST(request: Request) {
  const block = limited(request); if (block) return block;
  const body = await readBody<{ terms?: unknown; ns?: unknown }>(request, ALIGN_MAX_BYTES);
  if (body && typeof body === 'object' && 'status' in body) { const r = body as Refusal; return json({ error: r.error }, r.status); }
  return json(await alignTerms(body ?? {}), 200, false);
}
export const OPTIONS = options;
