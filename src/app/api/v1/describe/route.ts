import { json, limited, options } from '@/lib/apiutil';
import { describeIris } from '@/lib/hubapi';

// IRI의 이름·정의·폐기 여부. 숫자로 된 IRI(FOODON_00001261 등)를 읽는 데 쓴다. 줄임 표기(foodon:00001261)도 받는다.
// GET /api/v1/describe?iri=FOODON:00001261  또는  POST {"iris": [...]} (500개까지)
export async function GET(request: Request) {
  const block = limited(request); if (block) return block;
  const iris = new URL(request.url).searchParams.getAll('iri');
  if (!iris.length) return json({ error: 'missing iri' }, 400);
  return json(await describeIris(iris));
}
export async function POST(request: Request) {
  const block = limited(request); if (block) return block;
  let iris: unknown;
  try { iris = (await request.json()).iris; } catch { return json({ error: 'invalid_body' }, 400); }
  if (!Array.isArray(iris) || !iris.length) return json({ error: 'missing iris' }, 400);
  return json(await describeIris(iris.map(String)), 200, false);
}
export const OPTIONS = options;
