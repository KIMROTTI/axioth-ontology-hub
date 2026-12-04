import type { Metadata } from 'next';
import FactoryMonitor from '@/components/FactoryMonitor';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER } from '@/lib/site';
import { CaseTabs, pageContext } from '@/lib/view';
import en from '../../../../../messages/en.json';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/cases/plant-monitor', title: t('fac.title'), description: t('fac.lede') });
}

// 시뮬레이션 화면의 문구. 브라우저에서 값을 끼워 넣으므로 자리표시자를 그대로 남겨 전달한다.
const KEYS = Object.keys(en).filter((k) => k.startsWith('fac.')).map((k) => k.slice(4));
const KEEP = Object.fromEntries(['count', 'ms', 'equipment', 'sensors', 'rules', 'triples', 'batch', 'eq', 'sensor', 'time', 'value', 'unit', 'kind', 'prop', 'from', 'to', 'limit', 'date'].map((k) => [k, `{${k}}`]));

export default async function PlantMonitor({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const s = Object.fromEntries(KEYS.map((k) => [k, t(`fac.${k}`, KEEP)]));
  return (
    <div className="wrap">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t('fac.title'), description: t('fac.lede'), url: abs(`/${locale}/cases/plant-monitor`), applicationCategory: 'BusinessApplication', operatingSystem: 'Any', isAccessibleForFree: true, publisher: PUBLISHER }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.cases'), `/${locale}/cases`], [t('fac.title'), `/${locale}/cases/plant-monitor`]])} />
      <CaseTabs locale={locale} t={t} current="plant" />
      <div className="page-head">
        <h1>{t('fac.title')}</h1>
        <p>{t('fac.lede')}</p>
      </div>
      <FactoryMonitor s={s} locale={locale} />
    </div>
  );
}
