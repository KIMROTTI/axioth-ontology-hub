import { json, limited, options } from '@/lib/apiutil';
import { checkIris } from '@/lib/hubapi';

// IRI가 허브의 온톨로지에 실제로 있는지 확인한다.
// GET /api/v1/check?iri=http://xmlns.com/foaf/0.1/Name  또는  POST {"iris": [...]} (500개까지)
// POST에서는 각 항목을 {"iri": ..., "label": ...}로 주면 실제 라벨과 대조한다(숫자 IRI의 오타를 잡는다).
export async function GET(request: Request) {
  const block = limited(request); if (block) return block;
  const iris = new URL(request.url).searchParams.getAll('iri');
  if (!iris.length) return json({ error: 'missing iri' }, 400);
  return json(await checkIris(iris));
}
export async function POST(request: Request) {
  const block = limited(request); if (block) return block;
  let iris: unknown;
  try { iris = (await request.json()).iris; } catch { return json({ error: 'invalid_body' }, 400); }
  if (!Array.isArray(iris) || !iris.length) return json({ error: 'missing iris' }, 400);
  return json(await checkIris(iris.map((x) => (x && typeof x === 'object' ? (x as { iri: string; label?: string }) : String(x)))), 200, false);
}
export const OPTIONS = options;
