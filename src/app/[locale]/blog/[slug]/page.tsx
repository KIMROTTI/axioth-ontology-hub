import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { POSTS, postBySlug } from '../../../../../content/blog';
import { blockRenderer } from '@/components/TextPage';
import { formatDate, isLocale } from '@/lib/i18n';
import { LOCALES, type Locale } from '@/lib/locales';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, SITE_NAME, WRITTEN_LOCALES } from '@/lib/site';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string; slug: string }> };
const lang = (l: Locale) => (l === 'ko' ? 'ko' : 'en') as 'ko' | 'en';

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => POSTS.map((p) => ({ locale, slug: p.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = postBySlug(slug);
  if (!isLocale(locale) || !post) return {};
  const l = lang(locale), p = post[l];
  const meta = pageMeta({ locale, path: `/blog/${slug}`, title: p.seoTitle || p.title, description: p.description, locales: WRITTEN_LOCALES, type: 'article', cover: { url: post.cover[l], alt: post.cover.alt[l] }, article: { published: post.published, modified: post.updated, tags: post.tags }, keywords: p.keywords });
  return { ...meta, alternates: { ...meta.alternates, types: { 'application/rss+xml': `/${l}/blog/rss.xml` } } };
}

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;
  const post = postBySlug(slug);
  if (!post) notFound();
  const { locale, t, cat } = await pageContext(params);
  const l = lang(locale), page = post[l];
  const render = blockRenderer({ locale, t, cat });
  const url = abs(`/${l}/blog/${slug}`);
  const refs = page.blocks.flatMap((b) => ('refs' in b ? b.refs : []));
  const qa = page.blocks.flatMap((b) => ('qa' in b ? b.qa.items : []));
  const toc = page.blocks.flatMap((b) => ('h' in b && b.id ? [{ id: b.id, h: b.h }] : []));
  const words = page.blocks.map((b) => JSON.stringify(b)).join(' ').split(/\s+/).length;
  const others = POSTS.filter((x) => x.slug !== slug).slice(0, 3);
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'BlogPosting', '@id': `${url}#post`, headline: page.seoTitle || page.title, name: page.title, alternativeHeadline: page.title,
        description: page.description, abstract: (page.blocks.find((b) => 'key' in b) as { key: string } | undefined)?.key, inLanguage: l, url, mainEntityOfPage: url,
        image: [{ '@type': 'ImageObject', url: abs(post.cover[l]), width: 1200, height: 630, caption: post.cover.alt[l] }],
        datePublished: post.published, dateModified: post.updated, author: PUBLISHER, publisher: PUBLISHER, keywords: page.keywords?.join(', '), wordCount: words,
        isPartOf: { '@type': 'Blog', '@id': abs(`/${l}/blog#blog`), name: `${SITE_NAME} — ${t('blog.title')}` },
        about: [{ '@type': 'Thing', name: 'R2RML', sameAs: 'https://www.w3.org/TR/r2rml/' }, { '@type': 'Thing', name: 'Change data capture', sameAs: 'https://en.wikipedia.org/wiki/Change_data_capture' }, { '@type': 'Thing', name: 'Knowledge graph', sameAs: 'https://en.wikipedia.org/wiki/Knowledge_graph' }],
        citation: refs.map((r) => ({ '@type': 'CreativeWork', name: r.title, author: r.by, datePublished: String(r.year), url: r.url })),
        hasPart: toc.map((x) => ({ '@type': 'WebPageElement', name: x.h, url: `${url}#${x.id}` })),
      }} />
      {qa.length > 0 && <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: l, url, mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }} />}
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('blog.title'), `/${locale}/blog`], [page.title, `/${locale}/blog/${slug}`]])} />
      <div className="page-head blog-head">
        <p className="small"><Link href={`/${locale}/blog`}>{t('blog.title')}</Link></p>
        <h1 lang={l}>{page.title}</h1>
        <p lang={l}>{page.lede}</p>
        <p className="small muted">
          <time dateTime={post.published}>{t('blog.published', { date: formatDate(post.published, locale) })}</time>
          {post.updated !== post.published && <> · <time dateTime={post.updated}>{t('blog.updated', { date: formatDate(post.updated, locale) })}</time></>}
          {' · '}{t('blog.minutes', { count: post.minutes[l] })} · axioth
        </p>
      </div>
      {locale !== l && <p className="notice">{t('translation.fallback', { language: 'English' })}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="blog-cover" src={post.cover[l]} alt={post.cover.alt[l]} width={1200} height={630} fetchPriority="high" />
      <div className="blog-body">
        <nav className="blog-toc" aria-label={t('blog.onThisPage')}>
          <p className="small muted">{t('blog.onThisPage')}</p>
          <ol>{toc.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.h}</a></li>)}</ol>
        </nav>
        <article className="prose" lang={l}>{page.blocks.map(render)}</article>
      </div>
      <footer className="blog-foot">
        <p className="blog-tags">{post.tags.map((x) => <span key={x} className="tag">{x}</span>)}</p>
        {others.length > 0 && <ul>{others.map((o) => <li key={o.slug}><Link href={`/${locale}/blog/${o.slug}`}>{o[l].title}</Link></li>)}</ul>}
        <p className="small"><Link href={`/${locale}/blog`}>{t('blog.all')}</Link> · <a href={`/${l}/blog/rss.xml`}>{t('blog.rss')}</a></p>
      </footer>
    </div>
  );
}
