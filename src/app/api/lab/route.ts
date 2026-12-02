import { NextResponse } from 'next/server';
import { getCatalog, getSimilarityIndex, getTerms } from '@/lib/catalog';
import { checkNamespace, type IriCheck } from '@/lib/iricheck';
import { rank, vectorize } from '../../../../scripts/ingest/similarity.mjs';

const normNs = (u: string) => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[#/]+$/, '');

// 실험실: 브라우저가 분석한 결과 중 네임스페이스 목록과 용어 라벨만 받아 허브와 대조한다. 파일 자체는 받지 않는다.
export async function POST(request: Request) {
  let body: { namespaces?: Record<string, number>; terms?: Record<string, string[]>; text?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }
  const [cat, index] = await Promise.all([getCatalog(), getSimilarityIndex()]);
  // 같은 네임스페이스가 여러 번 나오면 발행처에 가까운 수집원을 우선한다.
  const rankOf: Record<string, number> = { curated: 0, obo: 1, lov: 2, tib: 3, bioregistry: 4, aberowl: 5 };
  const byNs = new Map<string, (typeof cat.resources)[number]>();
  for (const r of [...cat.resources].sort((a, b) => rankOf[b.source] - rankOf[a.source])) byNs.set(normNs(r.namespace), r);
  const reuse = Object.entries(body.namespaces || {})
    .slice(0, 400)
    .map(([ns, count]) => ({ ns, count: Number(count) || 0, r: byNs.get(normNs(String(ns))) }))
    .filter((x) => x.r)
    .map((x) => ({ ns: x.ns, count: x.count, slug: x.r!.slug, name: x.r!.name, prefix: x.r!.prefix }))
    .sort((a, b) => b.count - a.count);
  // 외부 용어 확인: 허브에 있는 네임스페이스마다, 파일이 쓴 용어 이름이 그 온톨로지에 있는지 본다.
  const borrowed = body.terms && typeof body.terms === 'object' ? body.terms : {};
  const check: IriCheck[] = [];
  for (const x of reuse.slice(0, 60)) {
    const names = Array.isArray(borrowed[x.ns]) ? borrowed[x.ns].slice(0, 400).map((n) => String(n).slice(0, 200)) : [];
    if (!names.length) continue;
    const terms = await getTerms(x.slug);
    if (terms) check.push(checkNamespace(x.ns, names, cat.bySlug.get(x.slug)!, terms));
  }
  const text = String(body.text || '').slice(0, 30000);
  const vec = vectorize(text, index.idf);
  const ranked = rank(vec, index.docs, 600) as { id: string; kind: string; score: number; shared: string[] }[];
  const used = new Set(reuse.map((r) => r.slug));
  const ontologies = ranked.filter((r) => r.kind === 'ontology').slice(0, 10).map((r) => {
    const o = cat.bySlug.get(r.id)!;
    return { slug: o.slug, name: o.name, prefix: o.prefix, score: r.score, shared: r.shared, reused: used.has(o.slug) };
  });
  const publications = ranked.filter((r) => r.kind === 'publication').slice(0, 6).map((r) => {
    const p = cat.pubBySlug.get(r.id.slice(4))!;
    return { slug: p.slug, title: p.title, year: p.year, score: r.score, shared: r.shared };
  });
  return NextResponse.json({ reuse, check, ontologies, publications });
}
