import type { Metadata } from 'next';
import DataToOntology from '@/components/DataToOntology';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER } from '@/lib/site';
import { graphStrings, MakeDefinition, MakeSteps, pageContext } from '@/lib/view';
import en from '../../../../../messages/en.json';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/make/from-data', title: t('dt.title'), description: t('dt.lede') });
}

// 화면 문구. 브라우저에서 값을 끼워 넣으므로 자리표시자를 그대로 남겨 전달한다.
const KEYS = Object.keys(en).filter((k) => k.startsWith('dt.')).map((k) => k.slice(3));
const KEEP = Object.fromEntries(['count', 'tables', 'classes', 'props', 'links', 'reified', 'triples', 'title', 'n', 'name', 'prop', 'values', 'cls', 'unit', 'cols', 'col', 'list', 'to'].map((k) => [k, `{${k}}`]));

export default async function FromData({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const s: Record<string, string> = {
    ...Object.fromEntries(KEYS.map((k) => [k, t(`dt.${k}`, KEEP)])),
    ...Object.fromEntries(Object.entries(graphStrings(t)).map(([k, v]) => [`graph_${k}`, v])),
  };
  return (
    <div className="wrap">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t('dt.title'), description: t('dt.lede'), url: abs(`/${locale}/make/from-data`), applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', isAccessibleForFree: true, publisher: PUBLISHER }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.make'), `/${locale}/make`], [t('dt.title'), `/${locale}/make/from-data`]])} />
      <MakeSteps locale={locale} t={t} current="from-data" />
      <div className="page-head">
        <h1>{t('dt.title')}</h1>
        <p>{t('dt.lede')}</p>
      </div>
      <DataToOntology s={s} locale={locale} />
      <MakeDefinition locale={locale} t={t} page="from-data" next="board" />
    </div>
  );
}
