// 사이트 주소·연락처와 검색엔진용 메타데이터 도우미.
import type { Metadata } from 'next';
import { LOCALES, type Locale } from './locales';

// 배포 주소: 직접 지정한 값 → Vercel이 알려 주는 운영 주소 → 로컬 순서로 쓴다.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '') ||
  'http://localhost:3000'
).replace(/\/$/, '');
export const WORKSPACE_URL = process.env.NEXT_PUBLIC_WORKSPACE_URL || 'https://workspace.axioth.com/';
export const SITE_NAME = 'Axioth Ontology Hub';
export const REPO_URL = 'https://github.com/KIMROTTI/axioth-ontology-hub';
/** axioth 프로그램과 @axioth/core의 저장소. */
export const ENGINE_URL = 'https://github.com/axioth-ontology/axioth-engine';
export const CONTACT_EMAIL = 'kimrotti6239@gmail.com';
// 수업·용어집·사례처럼 사이트가 쓴 글이 실제로 있는 언어. 나머지 언어는 영어로 대체되므로 색인에서 뺀다 (기획 문서 7.10절).
export const WRITTEN_LOCALES: Locale[] = ['en', 'ko'];
const OG_LOCALE: Record<Locale, string> = { en: 'en_US', 'zh-Hans': 'zh_CN', ja: 'ja_JP', ko: 'ko_KR' };

const image = (locale: Locale) => ({ url: `/${locale}/opengraph-image`, width: 1200, height: 630, alt: `${SITE_NAME}: find, connect and read public ontologies` });
const clip = (s: string, n = 160) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };

// 페이지마다 자기 주소를 canonical로, 같은 내용의 다른 언어판을 hreflang으로 알린다.
export function pageMeta({ locale, path = '', title, description, locales = [...LOCALES], noindex = false, absoluteTitle = false, type = 'website', cover, article, keywords }: {
  locale: Locale; path?: string; title: string; description?: string | null; locales?: Locale[]; noindex?: boolean; absoluteTitle?: boolean; type?: 'website' | 'article';
  // 글마다 따로 만든 대표 이미지와 글의 작성·수정일(블로그)
  cover?: { url: string; alt: string }; article?: { published: string; modified: string; tags: string[] }; keywords?: string[];
}): Metadata {
  const indexable = !noindex && locales.includes(locale);
  const desc = description ? clip(description) : undefined;
  const languages: Record<string, string> = Object.fromEntries(locales.map((l) => [l, `/${l}${path}`]));
  languages['x-default'] = `/${locales.includes('en') ? 'en' : locales[0]}${path}`;
  const full = absoluteTitle ? title : `${title} — ${SITE_NAME}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: desc,
    alternates: { canonical: `/${indexable ? locale : locales.includes(locale) ? locale : 'en'}${path}`, languages: indexable ? languages : undefined },
    robots: indexable ? undefined : { index: false, follow: true },
    // 하위 페이지에서 openGraph를 새로 정의하면 상위의 대표 이미지가 빠지므로 직접 지정한다.
    keywords,
    openGraph: {
      title: full, description: desc, url: `/${locale}${path}`, siteName: SITE_NAME, locale: OG_LOCALE[locale], type,
      images: [cover ? { ...cover, width: 1200, height: 630 } : image(locale)],
      ...(article ? { publishedTime: article.published, modifiedTime: article.modified, tags: article.tags, authors: [REPO_URL] } : {}),
    },
    twitter: { card: 'summary_large_image', title: full, description: desc, images: [cover ? { ...cover, width: 1200, height: 630 } : image(locale)] },
  };
}

// 구조화 데이터(JSON-LD). 검색엔진과 AI 검색이 페이지의 사실을 기계적으로 읽을 수 있게 한다.
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
export const abs = (path: string) => `${SITE_URL}${path}`;
export const breadcrumb = (items: [string, string][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
});
export const PUBLISHER = { '@type': 'Organization', name: 'axioth', url: REPO_URL, email: CONTACT_EMAIL };
