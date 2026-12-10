import type { Metadata } from 'next';
import LearnTutor from '@/components/LearnTutor';
import { LESSONS_WITH_EXAMPLE } from '../../../../content/learn-tutor';
import Link from 'next/link';
import { GLOSSARY } from '../../../../content/glossary';
import { LESSONS, PARTS, PATHS } from '../../../../content/learn';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, WRITTEN_LOCALES } from '@/lib/site';
import { LOCALE_NAMES } from '@/lib/locales';
import { pageContext } from '@/lib/view';
import { READING } from '../../../../content/reading';
import { PAGE_NAV } from '../../../../content/pages';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/learn', title: t('learn.title'), description: t('learn.lede'), locales: WRITTEN_LOCALES });
}

const TUTOR_KEYS = ['title', 'pick', 'mode', 'modeConcepts', 'modeCode', 'copy', 'copied', 'openChatGPT', 'openClaude', 'showPrompt', 'inExample', 'practice'];

export default async function Learn({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  const tutorText = Object.fromEntries(TUTOR_KEYS.map((k) => [k, t(`lt.${k}`)]));
  const termCount = GLOSSARY[lang].reduce((n, g) => n + g.entries.length, 0);
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Course', name: t('learn.title'), description: t('learn.lede'), url: abs(`/${lang}/learn`), inLanguage: lang, provider: PUBLISHER, isAccessibleForFree: true,
        hasPart: LESSONS[lang].map((l, i) => ({ '@type': 'LearningResource', position: i + 1, name: l.title, description: l.summary, url: abs(`/${lang}/learn/${l.slug}`) })),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('learn.title'), `/${locale}/learn`]])} />
      <div className="page-head"><h1>{t('learn.title')}</h1><p>{t('learn.lede')}</p><p className="small" style={{ marginTop: 8 }}><Link href={`/${locale}/blog/why-ontology`}>{PAGE_NAV[locale].why} →</Link></p></div>
      {locale !== lang && <p className="notice">{t('translation.fallback', { language: LOCALE_NAMES[lang] })}</p>}
      <LearnTutor lang={lang} s={tutorText} lessonUrls={LESSONS_WITH_EXAMPLE.map((slug) => abs(`/${lang}/learn/${slug}`))} />
      <p className="gloss-strip">
        <span><strong>{t('glossary.title')}</strong> · {t('glossary.terms', { count: termCount })}</span>
        <span className="muted">{t('learn.part.glossary.note')}</span>
        <Link className="btn ghost" href={`/${locale}/learn/glossary`}>{t('glossary.open')}</Link>
      </p>
      <section className="section" style={{ paddingTop: 36 }}>
        <h2>{t('learn.paths')}</h2>
        <p className="section-note">{t('learn.paths.note', { count: LESSONS[lang].length })}</p>
        <ul className="paths">
          {PATHS.map((path) => (
            <li key={path.id}>
              <div><strong>{t(`learn.path.${path.id}`)}</strong><span>{t(`learn.path.${path.id}.note`)}</span></div>
              <ol className="path-steps" lang={lang}>
                {path.slugs.map((slug) => {
                  const at = LESSONS[lang].findIndex((l) => l.slug === slug);
                  const title = LESSONS[lang][at].title;
                  return <li key={slug}><Link href={`/${locale}/learn/${slug}`} title={title} aria-label={`${at + 1}. ${title}`}>{at + 1}</Link></li>;
                })}
              </ol>
            </li>
          ))}
        </ul>
      </section>
      <p className="toc-divider"><span>{t('learn.toc', { count: LESSONS[lang].length })}</span></p>
      {PARTS.map((part) => {
        const list = LESSONS[lang].filter((l) => l.part === part);
        const first = LESSONS[lang].findIndex((l) => l.part === part);
        return (
          <section className="section" key={part} style={{ paddingTop: part === PARTS[0] ? 20 : 40 }}>
            <h2>{t(`learn.part.${part}`)}</h2>
            <p className="section-note">{t(`learn.part.${part}.note`)}</p>
            <ol className="lesson-list" lang={lang} start={first + 1} style={{ counterReset: `l ${first}`, marginTop: 0 }}>
              {list.map((l) => <li key={l.slug}><h3><Link href={`/${locale}/learn/${l.slug}`}>{l.title}</Link></h3><p>{l.summary}</p></li>)}
            </ol>
          </section>
        );
      })}
      <section className="section reading" id="reading" style={{ paddingTop: 56 }}>
        <h2>{t('learn.reading')}</h2>
        <p className="section-note">{t('learn.reading.note', { count: READING.reduce((n, g) => n + g.items.length, 0) })}</p>
        {READING.map((g) => (
          <div className="reading-group" key={g.id}>
            <h3 lang={lang}>{g.title[lang]}</h3>
            <p className="small muted" lang={lang}>{g.note[lang]}</p>
            <ul className="rows">
              {g.items.map((r) => (
                <li key={r.url}>
                  <div>
                    <h4 lang="en"><a href={r.url} rel="noopener noreferrer">{r.title}</a></h4>
                    <p className="small muted" lang="en">{[r.by, r.venue, r.year].join(' · ')}</p>
                    <p className="reading-why" lang={lang}>{r.note[lang]}</p>
                  </div>
                  <div className="side"><span className="tag">{t(`reading.kind.${r.kind}`)}</span></div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
