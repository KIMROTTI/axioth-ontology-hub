import type { Metadata } from 'next';
import OntologyMap from '@/components/OntologyMap';
import { getCatalog } from '@/lib/catalog';
import { getT, isLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/site';
import { mapData, mapStrings } from '@/lib/mapdata';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ area?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/map', title: t('map.title'), description: t('meta.map', { count: (await getCatalog()).resources.length }) });
}

export default async function MapPage({ params, searchParams }: Props) {
  const { locale, t } = await pageContext(params);
  const { nodes, links, areas } = await mapData(t, true);
  // ?area=코드,코드 로 분야를 미리 골라 둔 채 열 수 있다. 상위 분야 코드를 주면 그 아래 세부 분야를 모두 고른다.
  const want = ((await searchParams).area || '').split(',').filter(Boolean);
  const initialAreas = areas.filter((a) => want.includes(a.code) || want.includes(a.domain)).map((a) => a.code);
  return (
    <div className="wrap" style={{ maxWidth: 1480 }}>
      <div className="page-head"><h1>{t('map.title')}</h1><p>{t('map.lede')}</p></div>
      <OntologyMap nodes={nodes} links={links} areas={areas} locale={locale} mode="full" strings={mapStrings(t)} initialAreas={initialAreas} />
      <p className="legend"><span><i className="ln" />{t('map.legendVerified')}</span><span><i className="ln dash" />{t('map.legendCandidate')}</span><span>{t('map.legendSize')}</span></p>
    </div>
  );
}
