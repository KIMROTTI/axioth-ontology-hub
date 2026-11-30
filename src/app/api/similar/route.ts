import { NextResponse } from 'next/server';
import { getCatalog, getSimilarityIndex } from '@/lib/catalog';
import { rank, vectorize } from '../../../../scripts/ingest/similarity.mjs';

export async function POST(request: Request) {
  let text = '';
  try {
    text = String((await request.json()).text || '').slice(0, 20000);
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }
  if (text.trim().length < 3) return NextResponse.json({ error: 'text_too_short' }, { status: 400 });
  const [index, cat] = await Promise.all([getSimilarityIndex(), getCatalog()]);
  const vec = vectorize(text, index.idf);
  const recognized = Object.entries(vec as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 12).map((e) => e[0]);
  const ranked = rank(vec, index.docs, 400) as { id: string; kind: string; score: number; shared: string[] }[];
  const ontologies = ranked.filter((r) => r.kind === 'ontology').slice(0, 12).map((r) => {
    const o = cat.bySlug.get(r.id)!;
    return { slug: o.slug, name: o.name, prefix: o.prefix, domain: o.domain, repository: o.repository, score: r.score, shared: r.shared };
  });
  const publications = ranked.filter((r) => r.kind === 'publication').slice(0, 8).map((r) => {
    const p = cat.pubBySlug.get(r.id.slice(4))!;
    return { slug: p.slug, title: p.title, year: p.year, score: r.score, shared: r.shared };
  });
  return NextResponse.json({ recognized, ontologies, publications });
}
