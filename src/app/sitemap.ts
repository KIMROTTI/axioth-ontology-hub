import type { MetadataRoute } from 'next';
import { POSTS, postLocales } from '../../content/blog';
import { LESSONS } from '../../content/learn';
import { DOCS } from '../../content/docs';
import { DEMO_CARDS } from '../../content/demos';
import { getCatalog } from '@/lib/catalog';
import { LOCALES, type Locale } from '@/lib/locales';
import { SITE_URL, WRITTEN_LOCALES } from '@/lib/site';

// 색인할 주소만 싣는다: 검색 결과·필터 화면과, 영어로 대체되는 언어의 수업·사례는 뺀다.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cat = await getCatalog();
  // hreflang은 각 페이지의 head에서 제공한다.
  const entry = (path: string, locales: readonly Locale[], lastModified?: string) =>
    locales.map((l) => ({ url: `${SITE_URL}/${l}${path}`, lastModified }));
  return [
    ...['', '/ontologies', '/map', '/publications', '/tools'].flatMap((p) => entry(p, LOCALES, cat.generatedAt)),
    ...['/terms', '/kits', '/make', '/make/check', '/make/questions', '/about', '/mcp', '/cases/medication-safety', '/cases/plant-monitor', '/make/from-data', '/make/board', '/make/flow'].flatMap((p) => entry(p, LOCALES)),
    ...['/cases', '/learn', '/learn/glossary', '/blog', '/docs'].flatMap((p) => entry(p, WRITTEN_LOCALES)),
    ...DEMO_CARDS.flatMap((d) => entry(`/cases/${d.path}`, WRITTEN_LOCALES)),
    ...DOCS.flatMap((g) => entry(`/docs/${g.slug}`, WRITTEN_LOCALES)),
    ...POSTS.flatMap((p) => entry(`/blog/${p.slug}`, postLocales(p), p.updated)),
    ...LESSONS.en.flatMap((l) => entry(`/learn/${l.slug}`, WRITTEN_LOCALES)),
    ...cat.resources.flatMap((r) => entry(`/ontologies/${r.slug}`, LOCALES)),
    ...cat.publications.flatMap((p) => entry(`/publications/${p.slug}`, LOCALES)),
  ];
}
