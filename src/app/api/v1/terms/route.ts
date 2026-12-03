import { json, limited, options } from '@/lib/apiutil';
import { searchTerms } from '@/lib/hubapi';

// GET /api/v1/terms?q=Patient — 그 이름의 클래스·속성을 정의한 온톨로지와 정의.
export async function GET(request: Request) {
  const block = limited(request); if (block) return block;
  const u = new URL(request.url);
  const q = (u.searchParams.get('q') || '').slice(0, 80);
  if (!q.trim()) return json({ error: 'missing q' }, 400);
  return json({ query: q, results: await searchTerms(q, Number(u.searchParams.get('limit')) || 30) });
}
export const OPTIONS = options;
