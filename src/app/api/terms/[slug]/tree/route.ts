import { NextResponse } from 'next/server';
import { getFullTerms, searchFull, treeLevel } from '@/lib/fullterms';

// 온톨로지 하나의 전체 용어를 화면에서 훑어보는 데 쓴다(자르지 않은 용어 파일을 읽는다).
//   ?kind=class|property&parent=<iri>&offset=0   그 용어 바로 아래 한 층(parent가 없으면 맨 위)
//   ?q=<이름>                                     이름이나 주소 끝으로 찾기, 맨 위까지의 길과 함께
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const full = await getFullTerms(slug);
  if (!full) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const u = new URL(request.url).searchParams;
  const counts = full.counts;
  const headers = { 'cache-control': 'public, max-age=3600, s-maxage=86400' };
  const q = u.get('q');
  if (q != null) return NextResponse.json({ counts, ...searchFull(full, q.slice(0, 100)) }, { headers });
  const kind = u.get('kind') === 'property' ? 'property' : 'class';
  const offset = Math.max(0, Number(u.get('offset')) || 0);
  return NextResponse.json({ counts, ...treeLevel(full, kind, u.get('parent'), offset) }, { headers });
}
