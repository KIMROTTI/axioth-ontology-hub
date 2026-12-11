import type { Metadata } from 'next';
import PlantApp from '@/components/PlantApp';
import { getT, isLocale } from '@/lib/i18n';
import { abs, breadcrumb, JsonLd, pageMeta, PUBLISHER } from '@/lib/site';
import { pageContext } from '@/lib/view';
import en from '../../../../../messages/en.json';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/cases/plant-monitor', title: t('fac.title'), description: t('pc.purpose') });
}

// 시뮬레이션 화면의 문구. 브라우저에서 값을 끼워 넣으므로 자리표시자를 그대로 남겨 전달한다.
const KEYS = Object.keys(en).filter((k) => k.startsWith('fac.')).map((k) => k.slice(4));
const KEEP = Object.fromEntries(['count', 'ms', 'equipment', 'sensors', 'rules', 'triples', 'batch', 'eq', 'sensor', 'time', 'value', 'unit', 'kind', 'prop', 'from', 'to', 'limit', 'date'].map((k) => [k, `{${k}}`]));

export default async function PlantMonitor({ params }: Props) {
  const { locale, t } = await pageContext(params);
  const s = Object.fromEntries(KEYS.map((k) => [k, t(`fac.${k}`, KEEP)]));
  const PC = Object.keys(en).filter((k) => k.startsWith('pc.')).map((k) => k.slice(3));
  const PKEEP = Object.fromEntries(['n', 'stage', 'count', 'total', 'pass', 'triples', 'pct', 'unit', 'limitUnit'].map((k) => [k, `{${k}}`]));
  const a = Object.fromEntries(Object.keys(en).filter((k) => k.startsWith('pa.')).map((k) => [k.slice(3), t(k as 'pa.menu', { v: '{v}', date: '{date}' })]));
  a.purpose = t('pc.purpose');
  const c = Object.fromEntries(PC.map((k) => [k, t(`pc.${k}`, PKEEP)]));
  // 교대 업무 화면의 문구. 자리표시자는 그 문구에 있는 이름 그대로 남긴다.
  const pf = Object.fromEntries(Object.keys(en).filter((k) => k.startsWith('pf.')).map((k) => {
    const keep = Object.fromEntries([...String((en as unknown as Record<string, unknown>)[k]).matchAll(/\{(\w+)\}/g)].map((m) => [m[1], `{${m[1]}}`]));
    return [k.slice(3), t(k as 'pa.menu', keep)];
  }));
  return (
    <div className="wrap">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t('fac.title'), description: t('pc.purpose'), url: abs(`/${locale}/cases/plant-monitor`), applicationCategory: 'BusinessApplication', operatingSystem: 'Any', isAccessibleForFree: true, publisher: PUBLISHER }} />
      <JsonLd data={breadcrumb([['Axioth Ontology Hub', `/${locale}`], [t('nav.cases'), `/${locale}/cases`], [t('fac.title'), `/${locale}/cases/plant-monitor`]])} />
      <PlantApp s={s} c={c} a={a} p={pf} locale={locale} />
    </div>
  );
}
