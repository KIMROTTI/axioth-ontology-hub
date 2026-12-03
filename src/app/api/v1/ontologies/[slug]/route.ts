import { json, limited, options } from '@/lib/apiutil';
import { getOntology } from '@/lib/hubapi';

// GET /api/v1/ontologies/prov-o — 한 온톨로지의 정보와 클래스·속성 일부.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const block = limited(request); if (block) return block;
  const o = await getOntology((await params).slug);
  return o ? json(o) : json({ error: 'not_found' }, 404);
}
export const OPTIONS = options;
