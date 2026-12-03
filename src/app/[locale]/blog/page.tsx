import type { Metadata } from 'next';
import Link from 'next/link';
import { POSTS, postCover, postLang, postMinutes, postPage } from '../../../../content/blog';
import { formatDate, getT, isLocale } from '@/lib/i18n';
import type { Locale } from '@/lib/locales';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, SITE_NAME, WRITTEN_LOCALES } from '@/lib/site';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
const lang = (l: Locale) => (l === 'ko' ? 'ko' : 'en') as 'ko' | 'en';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return {
    ...pageMeta({ locale, path: '/blog', title: t('blog.title'), description: t('blog.lede'), locales: WRITTEN_LOCALES }),
    alternates: { ...pageMeta({ locale, path: '/blog', title: '', locales: WRITTEN_LOCALES }).alternates, types: { 'application/rss+xml': `/${lang(locale)}/blog/rss.xml` } },
  };
}

export default async function Blog({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const l = lang(locale);
  const posts = [...POSTS].sort((a, b) => b.published.localeCompare(a.published));
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Blog', '@id': abs(`/${l}/blog#blog`), name: `${SITE_NAME} — ${t('blog.title')}`, description: t('blog.lede'), url: abs(`/${l}/blog`), inLanguage: l, publisher: PUBLISHER,
        blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p[l].title, description: p[l].description, url: abs(`/${l}/blog/${p.slug}`), datePublished: p.published, dateModified: p.updated, image: abs(p.cover[l]), author: PUBLISHER, inLanguage: l })),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('blog.title'), `/${locale}/blog`]])} />
      <div className="page-head"><h1>{t('blog.title')}</h1><p>{t('blog.lede')}</p></div>
      <ul className="blog-list">
        {posts.map((p, i) => { const pg = postPage(p, locale), pl = postLang(p, locale), c = postCover(p, locale); return (
          <li key={p.slug}>
            <Link href={`/${locale}/blog/${p.slug}`} className="blog-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.url} alt={c.alt} width={1200} height={630} loading={i === 0 ? 'eager' : 'lazy'} />
              <div>
                <p className="small muted"><time dateTime={p.published}>{formatDate(p.published, locale)}</time> · {t('blog.minutes', { count: postMinutes(p, locale) })}{pl !== locale && ' · English'}</p>
                <h2 lang={pl}>{pg.title}</h2>
                <p lang={pl}>{pg.lede}</p>
                <p className="blog-tags">{p.tags.map((x) => <span key={x} className="tag">{x}</span>)}</p>
              </div>
            </Link>
          </li>
        ); })}
      </ul>
      <p className="small"><a href={`/${l}/blog/rss.xml`}>{t('blog.rss')}</a></p>
    </div>
  );
}
