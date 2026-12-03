import { json, limited, options } from '@/lib/apiutil';
import { searchOntologies } from '@/lib/hubapi';

// GET /api/v1/ontologies?q=provenance&limit=20 — 이름·접두어·설명으로 온톨로지를 찾는다.
export async function GET(request: Request) {
  const block = limited(request); if (block) return block;
  const u = new URL(request.url);
  const q = (u.searchParams.get('q') || '').slice(0, 200);
  if (!q.trim()) return json({ error: 'missing q' }, 400);
  return json({ query: q, results: await searchOntologies(q, Number(u.searchParams.get('limit')) || 20) });
}
export const OPTIONS = options;
