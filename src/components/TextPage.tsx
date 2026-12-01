import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { ART_TEXT, PAGES, type PageBlock } from '../../content/pages';
import WhyArt from '@/components/WhyArt';
import { ONTO_RELATIONS } from '@/lib/catalog';
import { formatDate, isLocale } from '@/lib/i18n';
import type { Locale } from '@/lib/locales';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER } from '@/lib/site';
import { pageContext } from '@/lib/view';

// "왜 온톨로지인가"와 "소개"처럼 글이 중심인 화면. 글은 content/pages.ts에 있다.
type Name = keyof typeof PAGES;
type Params = Promise<{ locale: string }>;

const REFS_LABEL: Record<Locale, string> = { en: 'References', 'zh-Hans': '参考文献', ja: '参考文献', ko: '참고 문헌' };

// `코드`와 [글](주소)만 처리한다. '/'로 시작하는 주소에는 언어 경로를 붙인다.
function inline(s: string, locale: Locale): ReactNode[] {
  return s.split(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (m) return m[2].startsWith('/') ? <Link key={i} href={`/${locale}${m[2]}`}>{m[1]}</Link> : <a key={i} href={m[2]} rel="noopener noreferrer">{m[1]}</a>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export async function textPageMeta(name: Name, params: Params): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = PAGES[name][locale];
  return pageMeta({ locale, path: `/${name}`, title: p.title, description: p.description, type: name === 'why' ? 'article' : 'website' });
}

export async function TextPage({ name, params }: { name: Name; params: Params }) {
  const { locale, t, cat } = await pageContext(params);
  const page = PAGES[name][locale];
  const date = formatDate(cat.generatedAt, locale);
  const n = (v: number) => v.toLocaleString(locale);
  const render = (b: PageBlock, i: number) => {
    if ('art' in b) return <WhyArt key={i} name={b.art} t={ART_TEXT[locale]} />;
    if ('h' in b) return <h2 key={i}>{b.h}</h2>;
    if ('p' in b) return <p key={i}>{inline(b.p.replace('{date}', date), locale)}</p>;
    if ('key' in b) return <p key={i} className="key">{inline(b.key, locale)}</p>;
    if ('note' in b) return <p key={i} className="notice">{inline(b.note, locale)}</p>;
    if ('ul' in b) return <ul key={i}>{b.ul.map((x, j) => <li key={j}>{inline(x, locale)}</li>)}</ul>;
    if ('table' in b) return (
      <div key={i} className="table-scroll" style={{ margin: '16px 0' }}>
        <table><thead><tr>{b.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{b.table.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{inline(c, locale)}</td>)}</tr>)}</tbody></table>
      </div>
    );
    if ('go' in b) return (
      <div key={i} className="cells tight" style={{ margin: '16px 0', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))' }}>
        {b.go.map((g) => <Link key={g.href} className="cell-link" href={`/${locale}${g.href}`}><h3>{g.title} →</h3><p>{g.note}</p></Link>)}
      </div>
    );
    if ('figures' in b) return (
      <dl key={i} className="figures" style={{ margin: '16px 0' }}>
        <div><dt>{t('figure.ontologies')}</dt><dd>{n(cat.resources.length)}</dd></div>
        <div><dt>{t('figure.parsed')}</dt><dd>{n(cat.resources.filter((r) => r.check.status === 'parsed').length)}</dd></div>
        <div><dt>{t('figure.relations')}</dt><dd>{n(cat.relations.filter((r) => ONTO_RELATIONS.includes(r.type)).length)}</dd></div>
        <div><dt>{t('figure.publications')}</dt><dd>{n(cat.publications.length)}</dd></div>
      </dl>
    );
    if ('sources' in b) return <ul key={i}>{cat.sources.filter((s) => s.url).map((s) => <li key={s.id}><a href={s.url!} rel="noopener noreferrer">{s.label}</a></li>)}</ul>;
    if ('refs' in b) return (
      <section key={i}>
        <h2>{REFS_LABEL[locale]}</h2>
        <ul>{b.refs.map((r) => <li key={r.url} lang="en">{r.by} ({r.year}). <a href={r.url} rel="noopener noreferrer">{r.title}</a></li>)}</ul>
      </section>
    );
    return null;
  };
  const refs = page.blocks.flatMap((b) => ('refs' in b ? b.refs : []));
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': name === 'why' ? 'Article' : 'AboutPage', name: page.title, headline: page.title, description: page.description,
        inLanguage: locale, url: abs(`/${locale}/${name}`), author: PUBLISHER, publisher: PUBLISHER,
        ...(refs.length ? { citation: refs.map((r) => ({ '@type': 'CreativeWork', name: r.title, url: r.url })) } : {}),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [page.title, `/${locale}/${name}`]])} />
      <div className="page-head"><h1>{page.title}</h1><p>{page.lede}</p></div>
      <article className="prose">{page.blocks.map(render)}</article>
    </div>
  );
}
