import type { Metadata } from 'next';
import OntologyMap from '@/components/OntologyMap';
import { getCatalog } from '@/lib/catalog';
import { getT, isLocale } from '@/lib/i18n';
import { mapLabels, mapStrings } from '@/lib/mapdata';
import { pageMeta } from '@/lib/site';
import { pageContext } from '@/lib/view';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getT(locale);
  return pageMeta({ locale, path: '/map', title: t('map.title'), description: t('meta.map', { count: (await getCatalog()).resources.length }) });
}

// 이 화면은 틀만 서버에서 만들고(정적), 점과 선은 브라우저가 /map/map.json 에서 받아 그린다.
export default async function MapPage({ params }: Props) {
  const { locale, t } = await pageContext(params);
  return (
    <div className="wrap" style={{ maxWidth: 1480 }}>
      <div className="page-head"><h1>{t('map.title')}</h1><p>{t('map.lede')}</p></div>
      <OntologyMap locale={locale} mode="full" strings={mapStrings(t)} labels={await mapLabels(locale)} />
      <p className="legend"><span><i className="ln" />{t('map.legendVerified')}</span><span><i className="ln dash" />{t('map.legendCandidate')}</span><span>{t('map.legendSize')}</span></p>
    </div>
  );
}
