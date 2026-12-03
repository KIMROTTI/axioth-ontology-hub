import { POSTS } from '../../../../../content/blog';
import { getT, isLocale } from '@/lib/i18n';
import { abs, SITE_NAME } from '@/lib/site';

// 블로그 RSS. 한국어와 영어만 쓴다(다른 언어 주소는 영어 피드를 준다).
export const dynamic = 'force-static';
export function generateStaticParams() { return [{ locale: 'en' }, { locale: 'ko' }, { locale: 'zh-Hans' }, { locale: 'ja' }]; }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = locale === 'ko' ? 'ko' : 'en';
  const t = await getT(isLocale(l) ? l : 'en');
  const posts = [...POSTS].sort((a, b) => b.published.localeCompare(a.published));
  const items = posts.map((p) => `  <item>
    <title>${esc(p[l].title)}</title>
    <link>${abs(`/${l}/blog/${p.slug}`)}</link>
    <guid isPermaLink="true">${abs(`/${l}/blog/${p.slug}`)}</guid>
    <pubDate>${new Date(`${p.published}T00:00:00Z`).toUTCString()}</pubDate>
    <description>${esc(p[l].description)}</description>
${p.tags.map((x) => `    <category>${esc(x)}</category>`).join('\n')}
    <enclosure url="${abs(p.cover[l])}" type="image/png" length="0" />
  </item>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(`${SITE_NAME} — ${t('blog.title')}`)}</title>
  <link>${abs(`/${l}/blog`)}</link>
  <atom:link href="${abs(`/${l}/blog/rss.xml`)}" rel="self" type="application/rss+xml" />
  <description>${esc(t('blog.lede'))}</description>
  <language>${l}</language>
${items}
</channel>
</rss>
`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
}
