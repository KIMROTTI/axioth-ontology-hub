import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GUIDES, OTHER_GUIDES } from '../../../../../content/guides';
import { blockRenderer } from '@/components/TextPage';
import { isLocale, getT } from '@/lib/i18n';
import { LOCALE_NAMES, LOCALES } from '@/lib/locales';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, WRITTEN_LOCALES } from '@/lib/site';
import { pageContext } from '@/lib/view';

// 가이드 한 편: 왼쪽에 가이드 목록과 이 글의 차례, 오른쪽에 글(content/guides.ts).
type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => GUIDES.map((g) => ({ locale, slug: g.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!isLocale(locale) || !guide) return {};
  await getT(locale);
  const page = guide.page[locale === 'ko' ? 'ko' : 'en'];
  return pageMeta({ locale, path: `/guides/${slug}`, title: page.seoTitle || page.title, description: page.description, type: 'article', locales: WRITTEN_LOCALES });
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!guide) notFound();
  const { locale, t, cat } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  const page = guide.page[lang];
  const render = blockRenderer({ locale, t, cat });
  const toc = page.blocks.flatMap((b) => ('h' in b && b.id ? [{ id: b.id, h: b.h }] : []));
  const url = abs(`/${locale}/guides/${slug}`);
  return (
    <div className="wrap guide">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'TechArticle', headline: page.seoTitle || page.title, name: page.title, description: page.description,
        inLanguage: lang, url, datePublished: page.published, dateModified: page.updated, author: PUBLISHER, publisher: PUBLISHER, keywords: page.keywords?.join(', '),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('guides.title'), `/${locale}/guides`], [page.title, `/${locale}/guides/${slug}`]])} />
      <nav className="guide-nav" aria-label={t('guides.title')}>
        <h2>{t('guides.title')}</h2>
        <ul lang={lang}>
          {GUIDES.map((g) => (
            <li key={g.slug}><Link href={`/${locale}/guides/${g.slug}`} aria-current={g.slug === slug ? 'page' : undefined}>{g.page[lang].title}</Link></li>
          ))}
          {OTHER_GUIDES.map((g) => <li key={g.href}><Link href={`/${locale}${g.href}`}>{g.title[lang]}</Link></li>)}
        </ul>
        <div className="toc-block">
          <h2>{t('guides.onThisPage')}</h2>
          <ul className="toc" lang={lang}>{toc.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.h}</a></li>)}</ul>
        </div>
      </nav>
      <div>
        <div className="page-head"><h1 lang={lang}>{page.title}</h1><p lang={lang}>{page.lede}</p></div>
        {locale !== lang && <p className="notice">{t('translation.fallback', { language: LOCALE_NAMES[lang] })}</p>}
        <article className="prose" lang={lang}>{page.blocks.map(render)}</article>
      </div>
    </div>
  );
}
