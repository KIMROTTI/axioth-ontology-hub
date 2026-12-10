import { json, limited, options } from '@/lib/apiutil';
import { relateIris } from '@/lib/hubapi';

// IRI의 관계: 상위 용어, 하위 용어(40개까지와 전체 수), 맨 위까지의 길, 속성이면 정의역과 치역.
// 화면용 용어 파일과 달리 온톨로지의 용어를 자르지 않고 읽는다. 아주 큰 온톨로지는 일부만 알고 있으며, 그때는 partial: true 로 알린다.
// GET /api/v1/relations?iri=NBO:0000313  또는  POST {"iris": [...]} (100개까지)
export async function GET(request: Request) {
  const block = limited(request); if (block) return block;
  const iris = new URL(request.url).searchParams.getAll('iri');
  if (!iris.length) return json({ error: 'missing iri' }, 400);
  return json(await relateIris(iris));
}
export async function POST(request: Request) {
  const block = limited(request); if (block) return block;
  let iris: unknown;
  try { iris = (await request.json()).iris; } catch { return json({ error: 'invalid_body' }, 400); }
  if (!Array.isArray(iris) || !iris.length) return json({ error: 'missing iris' }, 400);
  return json(await relateIris(iris.map(String)), 200, false);
}
export const OPTIONS = options;
