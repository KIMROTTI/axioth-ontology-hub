import type { Metadata } from 'next';
import Link from 'next/link';
import { getT, isLocale } from '@/lib/i18n';
import { getKits } from '@/lib/kits';
import { breadcrumb, JsonLd, pageMeta } from '@/lib/site';
import { domainLabel, KitChips, pageContext } from '@/lib/view';
import { domainColor } from '@/lib/domains';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/kits', title: t('kits.title'), description: t('kits.lede') });
}

// 분야별 기본 세트: 분야마다 그 분야 온톨로지들이 유난히 많이 기반으로 삼는 온톨로지.
export default async function Kits({ params }: Props) {
  const { locale, t, cat } = await pageContext(params);
  const kits = await getKits();
  const fields = [...kits.byDomain].filter(([, k]) => k.size >= 20).sort((a, b) => b[1].size - a[1].size);
  return (
    <div className="wrap">
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('kits.title'), `/${locale}/kits`]])} />
      <div className="page-head"><h1>{t('kits.title')}</h1><p>{t('kits.lede')}</p></div>
      <section className="kit-common">
        <h2>{t('kits.common')}</h2>
        <p className="small muted">{t('kits.commonNote')}</p>
        <div className="chips" style={{ marginTop: 10 }}>
          {kits.common.map((x) => <Link key={x.slug} className="chip" href={`/${locale}/ontologies/${x.slug}`} title={cat.bySlug.get(x.slug)?.name}>{cat.bySlug.get(x.slug)?.prefix}<small>{t('kits.usersAll', { count: x.users })}</small></Link>)}
        </div>
      </section>
      <ul className="kit-list">
        {fields.map(([d, k]) => (
          <li key={d}>
            <h2><span className="dot" style={{ background: domainColor(d) }} /><Link href={`/${locale}/ontologies?domain=${d}`}>{domainLabel(t, d)}</Link> <span className="small muted">{t('kits.size', { count: k.size })}</span></h2>
            <KitChips items={k.items} locale={locale} t={t} />
          </li>
        ))}
      </ul>
      <p className="small muted" style={{ marginTop: 24, maxWidth: '80ch' }}>{t('kits.note')}</p>
    </div>
  );
}
