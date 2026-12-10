import type { Metadata } from 'next';
import { LessonExample } from '@/components/LearnTutor';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { LESSONS, type Block } from '../../../../../content/learn';
import { WALKS } from '../../../../../content/walks';
import { CodeAlong, WalkStepCard } from '@/components/CodeAlong';
import { InferenceDemo, QueryDemo, TripleDemo } from '@/components/LearnDemos';
import { MappingDemo, ModelDemo, ShapeDemo } from '@/components/LearnDemos2';
import { isLocale } from '@/lib/i18n';
import { LOCALE_NAMES } from '@/lib/locales';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, WRITTEN_LOCALES } from '@/lib/site';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string; lesson: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, lesson } = await params;
  const l = LESSONS[locale === 'ko' ? 'ko' : 'en'].find((x) => x.slug === lesson);
  return l && isLocale(locale) ? pageMeta({ locale, path: `/learn/${lesson}`, title: l.title, description: `${l.summary} ${(l.blocks.find((b) => 'p' in b) as { p: string } | undefined)?.p.replace(/`/g, '') ?? ''}`, locales: WRITTEN_LOCALES, type: 'article' }) : {};
}

const inline = (s: string) => s.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>));

export default async function LessonPage({ params }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const { lesson } = await params;
  const lang = locale === 'ko' ? 'ko' : 'en';
  const list = LESSONS[lang];
  const idx = list.findIndex((l) => l.slug === lesson);
  if (idx < 0) notFound();
  const l = list[idx];
  const render = (b: Block, i: number) => {
    if ('h' in b) return <h2 key={i}>{b.h}</h2>;
    if ('p' in b) return <p key={i}>{inline(b.p)}</p>;
    if ('key' in b) return <p key={i} className="key">{inline(b.key)}</p>;
    if ('ul' in b) return <ul key={i}>{b.ul.map((x, j) => <li key={j}>{inline(x)}</li>)}</ul>;
    if ('code' in b) return <pre key={i}><code>{b.code}</code></pre>;
    if ('step' in b) return <WalkStepCard key={i} i={b.step} />;
    if ('demo' in b) {
      const D = { triple: TripleDemo, inference: InferenceDemo, query: QueryDemo, model: ModelDemo, mapping: MappingDemo, shape: ShapeDemo }[b.demo];
      return <D key={i} lang={lang} />;
    }
    if ('lab' in b) return <p key={i} className="key">{b.lab.text} <Link href={`/${locale}${b.lab.href}`}>{b.lab.cta} →</Link></p>;
    if ('refs' in b)
      return (
        <div key={i} style={{ marginTop: 28 }}>
          <h2 lang={locale}>{t('learn.refs')}</h2>
          <ul>{b.refs.map((r) => <li key={r.url} lang="en"><a href={r.url} rel="noopener noreferrer">{r.title}</a></li>)}</ul>
        </div>
      );
    if ('myths' in b)
      return (
        <div key={i} style={{ marginTop: 28 }}>
          <h2 lang={locale}>{t('learn.myths')}</h2>
          <dl className="myths">{b.myths.map((m, j) => <Fragment key={j}><dt>{inline(m.wrong)}</dt><dd>{inline(m.right)}</dd></Fragment>)}</dl>
        </div>
      );
    if ('table' in b) return <div key={i} className="table-scroll" style={{ margin: '16px 0' }}><table><thead><tr>{b.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{b.table.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{inline(c)}</td>)}</tr>)}</tbody></table></div>;
    return (
      <div key={i} style={{ marginTop: 28 }}>
        <h2 lang={locale}>{t('learn.seeInHub')}</h2>
        <ul className="rows" style={{ marginTop: 10 }}>
          {b.see.filter((s) => cat.bySlug.has(s.slug)).map((s) => <li key={s.slug}><div><Link href={`/${locale}/ontologies/${s.slug}`} lang="en">{cat.bySlug.get(s.slug)!.name}</Link><br /><span className="muted">{s.note}</span></div></li>)}
        </ul>
      </div>
    );
  };
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': ['LearningResource', 'Article'], name: l.title, headline: l.title, description: l.summary, inLanguage: lang, url: abs(`/${lang}/learn/${l.slug}`),
        learningResourceType: 'lesson', educationalLevel: 'beginner', position: idx + 1, author: PUBLISHER, publisher: PUBLISHER,
        isPartOf: { '@type': 'Course', name: t('learn.title'), url: abs(`/${lang}/learn`) },
        citation: l.blocks.flatMap((b) => ('refs' in b ? b.refs.map((r) => ({ '@type': 'CreativeWork', name: r.title, url: r.url })) : [])),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('learn.title'), `/${locale}/learn`], [l.title, `/${locale}/learn/${l.slug}`]])} />
      <div className="page-head">
        <p className="crumbs"><Link href={`/${locale}/learn`}>{t('learn.title')}</Link> / {l.part ? `${t(`learn.part.${l.part}`)} · ` : ''}{t('learn.step', { n: idx + 1, total: list.length })}</p>
        {locale !== lang && <p className="notice">{t('translation.fallback', { language: LOCALE_NAMES[lang] })}</p>}
        <ol className="track" aria-hidden="true">{list.map((x, i) => <li key={x.slug} className={i <= idx ? 'on' : ''} />)}</ol>
        <h1 lang={lang}>{l.title}</h1>
        <p lang={lang}>{l.summary}</p>
        {l.needs && (
          <p className="needs">{t('learn.needs')} {l.needs.map((slug, n) => {
            const at = list.findIndex((x) => x.slug === slug);
            return <Fragment key={slug}>{n > 0 && ' · '}<Link href={`/${locale}/learn/${slug}`} lang={lang}>{at + 1}. {list[at].title}</Link></Fragment>;
          })}</p>
        )}
      </div>
      <LessonExample lang={lang} s={Object.fromEntries(['pick', 'copy', 'copied', 'openChatGPT', 'openClaude', 'inExample', 'practice'].map((k) => [k, t(`lt.${k}`)]))} lesson={{ slug: l.slug, title: l.title, url: abs(`/${lang}/learn/${l.slug}`) }} />
      {WALKS[lang][l.slug]
        ? <CodeAlong slug={l.slug} lang={lang}><article className="prose" lang={lang}>{l.blocks.map(render)}</article></CodeAlong>
        : <article className="prose" lang={lang}>{l.blocks.map(render)}</article>}
      <nav className="lesson-nav" aria-label={t('pager.label')}>
        {idx > 0 ? <Link href={`/${locale}/learn/${list[idx - 1].slug}`}>← <span lang={lang}>{list[idx - 1].title}</span></Link> : <span />}
        {idx < list.length - 1 ? <Link className="btn" href={`/${locale}/learn/${list[idx + 1].slug}`}><span lang={lang}>{t('learn.next')}: {list[idx + 1].title}</span></Link> : <Link className="btn" href={`/${locale}/ontologies`}>{t('way.find.link')}</Link>}
      </nav>
    </div>
  );
}
