import type { MetadataRoute } from 'next';
import { POSTS, postLocales } from '../../content/blog';
import { LESSONS } from '../../content/learn';
import { GUIDES } from '../../content/guides';
import { getCatalog } from '@/lib/catalog';
import { LOCALES, type Locale } from '@/lib/locales';
import { SITE_URL, WRITTEN_LOCALES } from '@/lib/site';

// 색인할 주소만 싣는다: 검색 결과·필터 화면과, 영어로 대체되는 언어의 수업·사례는 뺀다.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cat = await getCatalog();
  const lastModified = new Date(cat.generatedAt);
  const entry = (path: string, locales: readonly Locale[], priority: number, changeFrequency: 'weekly' | 'monthly' = 'weekly') =>
    locales.map((l) => ({
      url: `${SITE_URL}/${l}${path}`, lastModified, changeFrequency, priority,
      alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${SITE_URL}/${x}${path}`])) },
    }));
  return [
    ...entry('', LOCALES, 1),
    ...['/ontologies', '/terms', '/kits', '/map', '/make/check', '/make/questions', '/publications', '/tools', '/about', '/mcp', '/cases/medication-safety', '/cases/plant-monitor', '/make/from-data', '/make/board', '/make/flow'].flatMap((p) => entry(p, LOCALES, 0.8)),
    ...['/cases', '/learn', '/learn/glossary', '/blog', '/guides'].flatMap((p) => entry(p, WRITTEN_LOCALES, 0.8, 'monthly')),
    ...GUIDES.flatMap((g) => entry(`/guides/${g.slug}`, WRITTEN_LOCALES, 0.7, 'monthly')),
    ...POSTS.flatMap((p) => entry(`/blog/${p.slug}`, postLocales(p), 0.7, 'monthly').map((e) => ({ ...e, lastModified: new Date(p.updated) }))),
    ...LESSONS.en.flatMap((l) => entry(`/learn/${l.slug}`, WRITTEN_LOCALES, 0.7, 'monthly')),
    ...cat.resources.flatMap((r) => entry(`/ontologies/${r.slug}`, LOCALES, r.check.status === 'parsed' ? 0.6 : 0.4)),
    ...cat.publications.flatMap((p) => entry(`/publications/${p.slug}`, LOCALES, 0.3, 'monthly')),
  ];
}
