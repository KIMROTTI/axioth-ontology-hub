import { NextResponse } from 'next/server';
import { getCatalog, getTerms } from '@/lib/catalog';

// 허브가 정의 파일에서 추출해 둔 용어 정보. 실험실이 이것으로 트리플을 다시 만들어 질문에 쓴다.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [cat, terms] = await Promise.all([getCatalog(), getTerms(slug)]);
  const r = cat.bySlug.get(slug);
  if (!r || !terms) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ slug, name: r.name, prefix: r.prefix, namespace: r.namespace, classes: terms.classes, properties: terms.properties });
}
