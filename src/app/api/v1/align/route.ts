import { NextResponse } from 'next/server';
import { CORS, limited, options } from '@/lib/apiutil';
import { POST as align } from '../../align/route';

// POST /api/v1/align {"terms": [{"iri": "Recording", "label": "Recording", "kind": "class"}]} (300개까지)
// 내 클래스·속성의 이름과 같은 이름을 정의한 공개 온톨로지의 용어를 찾는다. 이름만 보면 되므로 iri에는 끝 이름만 넣어도 된다.
// 화면이 쓰는 /api/align과 같은 계산이고, 바깥(명령줄 도구 등)에서 부를 수 있게 CORS와 요청 제한을 붙였다. 받은 이름은 저장하지 않는다.
export async function POST(request: Request) {
  const block = limited(request);
  if (block) return block;
  const answer = await align(request);
  return new NextResponse(answer.body, { status: answer.status, headers: { ...CORS, 'content-type': 'application/json' } });
}
export const OPTIONS = options;
