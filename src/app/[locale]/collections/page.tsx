import type { Metadata } from 'next';
import Link from 'next/link';
import { getT, isLocale } from '@/lib/i18n';
import { Description, pageContext, ResourceTags } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: (await getT(locale))('nav.collections') } : {};
}

export default async function Collections({ params }: Props) {
  const { locale, t, cat } = await pageContext(params);
  return (
    <div className="wrap">
      <div className="page-head"><h1>{t('nav.collections')}</h1><p>{t('collections.lede')}</p></div>
      {cat.collections.map((c) => (
        <section className="section" id={c.slug} key={c.slug}>
          <h2>{t(`collection.${c.slug}.title`)}</h2>
          <p className="section-note">{t(`collection.${c.slug}.desc`)}</p>
          <ul className="rows">
            {c.members.map((m) => { const r = cat.bySlug.get(m); if (!r) return null; return (
              <li key={m}><div><h3><Link href={`/${locale}/ontologies/${m}`} lang="en">{r.name}</Link><span className="prefix">{r.prefix}</span></h3><Description r={r} t={t} locale={locale} clamp /><ResourceTags r={r} t={t} /></div></li>
            ); })}
          </ul>
          <p style={{ marginTop: 12 }}><Link href={`/${locale}/compare?ids=${c.members.slice(0, 4).join(',')}`}>{t('collections.compare')}</Link></p>
        </section>
      ))}
    </div>
  );
}
