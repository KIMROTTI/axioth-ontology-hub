import { NextResponse } from 'next/server';
import { limited } from '@/lib/apiutil';
import { openOntology } from '@/lib/fullterms';

// 온톨로지 하나의 전체 용어를 화면에서 훑어보는 데 쓴다(데이터베이스를 읽는다, src/lib/termdb.ts).
//   ?kind=class|property&parent=<iri>&offset=0   그 용어 바로 아래 한 층(parent가 없으면 맨 위)
//     &order=kids&limit=60                        자식이 많은 순으로, 200개 이하로(클래스 그래프)
//   ?q=<이름>                                     이름으로 찾기
//   ?path=<iri>                                   맨 위에서 그 용어 바로 위까지(트리를 펼칠 순서)
//   ?up=<iri>                                     그 용어와 모든 상위 용어(갈래 전부), 각자의 바로 위 상위와 함께
// 데이터베이스를 읽으므로 주소마다 1분에 240번까지 받는다(트리를 펼칠 때마다 한 번씩 부른다).
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const block = limited(request, { max: 240, bucket: 'tree' }); if (block) return block;
  const { slug } = await params;
  const o = await openOntology(slug);
  if (!o) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const u = new URL(request.url).searchParams;
  const counts = o.counts;
  const headers = { 'cache-control': 'public, max-age=3600, s-maxage=86400' };
  const q = u.get('q');
  if (q != null) return NextResponse.json({ counts, ...(await o.search(q.slice(0, 100))) }, { headers });
  const up = u.get('up');
  if (up) return NextResponse.json({ counts, lineage: await o.lineage(up.slice(0, 500)) }, { headers });
  const p = u.get('path');
  if (p) return NextResponse.json({ counts, path: await o.pathTo(p) }, { headers });
  const kind = u.get('kind') === 'property' ? 'property' : 'class';
  const offset = Math.max(0, Number(u.get('offset')) || 0);
  const limit = Math.min(200, Math.max(1, Number(u.get('limit')) || 200));
  const order = u.get('order') === 'kids' ? 'kids' : 'name';
  return NextResponse.json({ counts, ...(await o.level(kind, u.get('parent'), offset, limit, order)) }, { headers });
}
