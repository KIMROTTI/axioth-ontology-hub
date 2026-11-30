import type { Metadata } from 'next';
import Link from 'next/link';
import { GLOSSARY } from '../../../../../content/glossary';
import { LESSONS } from '../../../../../content/learn';
import GlossaryList from '@/components/GlossaryList';
import { getT, isLocale } from '@/lib/i18n';
import { LOCALE_NAMES } from '@/lib/locales';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: (await getT(locale))('glossary.title') } : {};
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
