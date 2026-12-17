import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { deflateRawSync } from 'node:zlib';
import { ART_TEXT, PAGES, type PageBlock } from '../../content/pages';
import BlogFigure from '@/components/BlogFigure';
import McpFigure, { type McpFigName } from '@/components/McpFigure';
import CodeTabs from '@/components/CodeTabs';
import CopyButton from '@/components/CopyButton';
import WhyArt from '@/components/WhyArt';
import { ONTO_RELATIONS } from '@/lib/catalog';
import { formatDate, isLocale } from '@/lib/i18n';
import { LOCALES, type Locale } from '@/lib/locales';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, REPO_URL, SITE_NAME } from '@/lib/site';
import { pageContext } from '@/lib/view';
import type { Catalog } from '@/lib/catalog';

// "왜 온톨로지인가"와 "소개"처럼 글이 중심인 화면. 글은 content/pages.ts에 있다.
type Name = keyof typeof PAGES;
type Params = Promise<{ locale: string }>;

const COPY_LABEL: Record<Locale, string> = { en: 'Copy', 'zh-Hans': '复制', ja: 'コピー', ko: '복사' };
const COPIED_LABEL: Record<Locale, string> = { en: 'Copied', 'zh-Hans': '已复制', ja: 'コピーしました', ko: '복사했습니다' };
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

// 글 블록을 화면 요소로 바꾼다. 글 중심 화면과 블로그 글이 함께 쓴다.
type T = Awaited<ReturnType<typeof pageContext>>['t'];
export function blockRenderer({ locale, t, cat }: { locale: Locale; t: T; cat: Catalog }) {
  const date = formatDate(cat.generatedAt, locale);
  const n = (v: number) => v.toLocaleString(locale);
  const render = (b: PageBlock, i: number): ReactNode => {
    if ('tabs' in b) return (
      <CodeTabs key={i} selectorLabel={b.tabs.group === 'mcp-client' ? {ko:'연결할 앱', en:'Client', ja:'接続先', 'zh-Hans':'客户端'}[locale] : undefined} group={b.tabs.group} tabs={b.tabs.items.map(({ id, label }) => ({ id, label }))}>
        {b.tabs.items.map((x) => <div key={x.id}>{x.blocks.map(render)}</div>)}
      </CodeTabs>
    );
    if ('art' in b) return <WhyArt key={i} name={b.art} t={ART_TEXT[locale]} />;
    if ('fig' in b) return b.fig.startsWith('mcp-') ? <McpFigure key={i} name={b.fig as McpFigName} locale={locale} /> : <BlogFigure key={i} name={b.fig} locale={locale} />;
    if ('h' in b) return <h2 key={i} id={b.id}>{b.h}</h2>;
    if ('h3' in b) return <h3 key={i} id={b.id}>{b.h3}</h3>;
    // 질문별 짧은 답. 같은 내용을 FAQPage 구조화 데이터로도 낸다(화면에 보이는 글과 같아야 한다).
    if ('qa' in b) return (
      <section key={i} id="short-answers" aria-labelledby="short-answers-h">
        <h2 id="short-answers-h">{b.qa.title}</h2>
        <dl style={{ margin: '12px 0 0', display: 'grid', gap: 16 }}>
          {b.qa.items.map((x, j) => (
            <div key={j} style={{ borderLeft: '3px solid var(--border-2)', paddingLeft: 14 }}>
              <dt style={{ fontWeight: 600 }}>{x.q}</dt>
              <dd style={{ margin: '4px 0 0', color: 'var(--fg-2)', lineHeight: 1.7 }}>{x.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
    if ('p' in b) return <p key={i}>{inline(b.p.replace('{date}', date), locale)}</p>;
    if ('key' in b) return <p key={i} className="key">{inline(b.key, locale)}</p>;
    if ('note' in b) return <p key={i} className="notice">{inline(b.note, locale)}</p>;
    // 예시 Turtle은 실험실 공유 링크와 같은 방식(#ttl=, deflate + base64url)으로 실험실에서 바로 열 수 있게 한다.
    if ('code' in b) return (
      <div key={i} className="code-block">
        <pre className="lab-code" lang="en"><code>{b.code}</code></pre>
        {b.copy && <CopyButton text={b.code} label={COPY_LABEL[locale]} done={COPIED_LABEL[locale]} />}
        {b.lab && <p className="small" style={{ margin: '6px 0 0' }}><Link href={`/${locale}/make/check#ttl=${deflateRawSync(Buffer.from(b.code)).toString('base64url')}`}>{b.lab} →</Link></p>}
      </div>
    );
    if ('ul' in b) return <ul key={i}>{b.ul.map((x, j) => <li key={j}>{inline(x.replace('{date}', date), locale)}</li>)}</ul>;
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
        <h2 id="references">{REFS_LABEL[locale]}</h2>
        <ul>{b.refs.map((r) => <li key={r.url} lang="en">{r.by} ({r.year}). <a href={r.url} rel="noopener noreferrer">{r.title}</a></li>)}</ul>
      </section>
    );
    return null;
  };
  return render;
}

export async function textPageMeta(name: Name, params: Params): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const p = PAGES[name][locale];
  return pageMeta({ locale, path: `/${name}`, title: p.seoTitle || p.title, description: p.description, type: name === 'about' ? 'website' : 'article' });
}

export async function TextPage({ name, params }: { name: Name; params: Params }) {
  const { locale, t, cat } = await pageContext(params);
  const page = PAGES[name][locale];
  const render = blockRenderer({ locale, t, cat });
  const refs = page.blocks.flatMap((b) => ('refs' in b ? b.refs : []));
  const qa = page.blocks.flatMap((b) => ('qa' in b ? b.qa.items : []));
  const url = abs(`/${locale}/${name}`);
  const site = { '@type': 'WebSite', name: SITE_NAME, url: abs(`/${locale}`) };
  const about = [
    { '@type': 'Thing', name: 'Ontology (information science)', sameAs: 'https://en.wikipedia.org/wiki/Ontology_(information_science)' },
    { '@type': 'Thing', name: 'Knowledge graph', sameAs: 'https://en.wikipedia.org/wiki/Knowledge_graph' },
  ];
  const ld = name !== 'about'
    ? [{
        '@context': 'https://schema.org', '@type': 'Article', '@id': `${url}#article`, headline: page.seoTitle || page.title, name: page.title, alternativeHeadline: page.title,
        description: page.description, inLanguage: locale, url, mainEntityOfPage: url, image: abs(`/${locale}/opengraph-image`),
        datePublished: page.published, dateModified: page.updated, author: PUBLISHER, publisher: PUBLISHER, isPartOf: site,
        keywords: page.keywords?.join(', '), about,
        citation: refs.map((r) => ({ '@type': 'ScholarlyArticle', name: r.title, author: r.by, datePublished: String(r.year), url: r.url })),
      }, ...(qa.length ? [{
        '@context': 'https://schema.org', '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: locale, url,
        mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
      }] : [])]
    : [{
        '@context': 'https://schema.org', '@type': 'AboutPage', '@id': `${url}#about`, name: page.seoTitle || page.title, description: page.description, inLanguage: locale, url,
        dateModified: cat.generatedAt.slice(0, 10), publisher: PUBLISHER,
        mainEntity: {
          ...site, description: page.description, inLanguage: [...LOCALES], publisher: PUBLISHER, about,
          isAccessibleForFree: true, license: 'https://opensource.org/licenses/MIT', sameAs: [REPO_URL],
        },
      }];
  return (
    <div className={name === 'mcp' ? 'wrap tool-page tp-mcp' : 'wrap'}>
      {ld.map((d, i) => <JsonLd key={i} data={d} />)}
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [page.title, `/${locale}/${name}`]])} />
      <div className="page-head"><h1>{page.title}</h1>{name !== 'mcp' && <p>{page.lede}</p>}</div>
      <article className="prose">{page.blocks.map(render)}</article>
    </div>
  );
}
