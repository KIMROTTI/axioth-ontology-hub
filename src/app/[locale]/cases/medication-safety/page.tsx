import type { Metadata } from 'next';
import MedApp from '@/components/MedApp';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER } from '@/lib/site';
import { pageContext } from '@/lib/view';
import en from '../../../../../messages/en.json';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/cases/medication-safety', title: t('sim.title'), description: t('sim.lede') });
}

// 시뮬레이션 화면의 문구. 브라우저에서 값을 끼워 넣으므로 자리표시자를 그대로 남겨 전달한다.
const KEYS = Object.keys(en).filter((k) => k.startsWith('sim.')).map((k) => k.slice(4));
const KEEP = Object.fromEntries(['count', 'ms', 'age', 'sex', 'patient', 'time', 'order', 'bed', 'date', 'patients', 'rules', 'terms'].map((k) => [k, `{${k}}`]));

export default async function MedicationSafety({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const s = Object.fromEntries(KEYS.map((k) => [k, t(`sim.${k}`, KEEP)]));
  const AKEEP = { bed: '{bed}', time: '{time}', count: '{count}', date: '{date}' };
  const a = Object.fromEntries(Object.keys(en).filter((k) => k.startsWith('ma.') || k === 'pa.close' || k === 'pa.precomputed').map((k) => [k.slice(3), t(k as 'pa.close', AKEEP)]));
  return (
    <div className="wrap">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t('sim.title'), description: t('sim.lede'), url: abs(`/${locale}/cases/medication-safety`), applicationCategory: 'HealthApplication', operatingSystem: 'Any', isAccessibleForFree: true, publisher: PUBLISHER }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.cases'), `/${locale}/cases`], [t('sim.title'), `/${locale}/cases/medication-safety`]])} />
      <MedApp s={s} a={a} locale={locale} />
    </div>
  );
}
