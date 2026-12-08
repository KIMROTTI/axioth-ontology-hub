import { json, limited, options } from '@/lib/apiutil';
import { longerNames, searchTerms } from '@/lib/hubapi';

// GET /api/v1/terms?q=Patient — 그 이름의 클래스·속성을 정의한 온톨로지와 정의.
export async function GET(request: Request) {
  const block = limited(request); if (block) return block;
  const u = new URL(request.url);
  const q = (u.searchParams.get('q') || '').slice(0, 80);
  if (!q.trim()) return json({ error: 'missing q' }, 400);
  // longerNames: 이 이름으로 시작하는 더 긴 이름. 그대로의 이름이 없을 때 다음에 찾아볼 것(coffee → coffee beverage).
  const [results, longer] = await Promise.all([searchTerms(q, Number(u.searchParams.get('limit')) || 30), longerNames(q)]);
  return json({ query: q, results, longerNames: longer });
}
export const OPTIONS = options;
