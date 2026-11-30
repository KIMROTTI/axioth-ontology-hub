import type { Metadata } from 'next';
import Link from 'next/link';
import { GLOSSARY } from '../../../../../content/glossary';
import { LESSONS } from '../../../../../content/learn';
import GlossaryList from '@/components/GlossaryList';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER, WRITTEN_LOCALES } from '@/lib/site';
import { LOCALE_NAMES } from '@/lib/locales';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/learn/glossary', title: t('glossary.title'), description: t('glossary.lede'), locales: WRITTEN_LOCALES });
}

export default async function Glossary({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const lang = locale === 'ko' ? 'ko' : 'en';
  const lessons = LESSONS[lang];
  const groups = GLOSSARY[lang].map((g) => ({
    title: g.title,
    entries: g.entries.map(([term, alt, def, slug]) => {
      const i = lessons.findIndex((l) => l.slug === slug);
      return { term, alt, def, lesson: i >= 0 ? { href: `/${locale}/learn/${slug}`, label: t('glossary.lesson', { n: i + 1 }) } : null };
    }),
  }));
  return (
    <div className="wrap">
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'DefinedTermSet', name: t('glossary.title'), description: t('glossary.lede'), url: abs(`/${lang}/learn/glossary`), inLanguage: lang, publisher: PUBLISHER,
        hasDefinedTerm: GLOSSARY[lang].flatMap((g) => g.entries.map(([term, alt, def]) => ({ '@type': 'DefinedTerm', name: term, alternateName: alt || undefined, description: def.replace(/`/g, '') }))),
      }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('learn.title'), `/${locale}/learn`], [t('glossary.title'), `/${locale}/learn/glossary`]])} />
      <div className="page-head">
        <p className="crumbs"><Link href={`/${locale}/learn`}>{t('learn.title')}</Link> / {t('learn.part.glossary')}</p>
        {locale !== lang && <p className="notice">{t('translation.fallback', { language: LOCALE_NAMES[lang] })}</p>}
        <h1>{t('glossary.title')}</h1>
        <p>{t('glossary.lede')}</p>
      </div>
      <GlossaryList groups={groups} lang={lang} strings={{ filter: t('glossary.filter'), placeholder: t('glossary.placeholder'), none: t('glossary.none'), count: t('glossary.count', { count: '{count}' }) }} />
      <nav className="lesson-nav"><span /><Link className="btn" href={`/${locale}/learn/${lessons[0].slug}`}><span lang={lang}>{t('learn.next')}: {lessons[0].title}</span></Link></nav>
    </div>
  );
}
