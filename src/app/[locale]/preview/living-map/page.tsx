import type { Metadata } from 'next';
import LivingMap, { type LivingMapText } from '@/components/LivingMap';
import { formatDate, isLocale } from '@/lib/i18n';
import { domainColor } from '@/lib/domains';
import { domainLabel, pageContext } from '@/lib/view';
import { HomeNext } from '../../home-next';
import './living-map.css';

// 브랜딩 시안: 홈의 첫 화면(히어로)을 "살아 있는 지도"로 바꾼 모습. 지금 홈은 그대로 두고 이 주소에서만 본다. 검색에는 올리지 않는다.
// 문구는 시안이라 이 파일에 둔다(한국어, 영어). 채택하면 messages로 옮기고 네 언어로 쓴다.
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) && locale === 'ko' ? '시안: 살아 있는 지도' : 'Preview: the living map', robots: { index: false, follow: false } };
}

const KO: LivingMapText = {
  eyebrow: '공개 레지스트리에서 수집 · {date}', title: ['공개 온톨로지', '{count}개의 지도'],
  body: '점 하나가 온톨로지 하나, 선 하나가 재사용 관계입니다. 점을 누르면 그 온톨로지로 들어갑니다.',
  search: '이름, 접두어, IRI로 찾기', searchLabel: '온톨로지 찾기', go: '찾기', scroll: '아래로',
  links: '연결 {n}개', linked: '온톨로지 {n}개와 재사용 관계로 이어져 있습니다.', neighbours: '이어진 곳', open: '{prefix} 열기', back: '전체 지도로', picked: '고른 온톨로지', fields: '분야',
};
const EN: LivingMapText = {
  eyebrow: 'Collected from public registries · {date}', title: ['A map of {count}', 'public ontologies'],
  body: 'Each dot is an ontology and each line a reuse between two. Select a dot to move in on it.',
  search: 'Find by name, prefix or IRI', searchLabel: 'Find an ontology', go: 'Search', scroll: 'Scroll',
  links: '{n} links', linked: 'Linked to {n} ontologies by reuse.', neighbours: 'Linked to', open: 'Open {prefix}', back: 'Whole map', picked: 'Selected', fields: 'Fields',
};

// 히어로는 살아 있는 지도이고, 그 아래의 섹션은 지금 홈의 것을 다시 짠 것이다(home-next.tsx).
export default async function Preview({ params }: Props) {
  const { locale, cat, t } = await pageContext(params);
  // 범례: 온톨로지가 많은 분야 여섯 개. 미분류는 분야가 아니므로 뺀다. 색은 지도와 같은 규칙이다.
  const byDomain = new Map<string, number>();
  for (const r of cat.resources) if (r.domain !== 'unclassified') byDomain.set(r.domain, (byDomain.get(r.domain) || 0) + 1);
  const legend = [...byDomain].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([code, n]) => ({ code, label: domainLabel(t, code), count: n, color: domainColor(code) }));
  const base = locale === 'ko' ? KO : EN;
  const text = { ...base, eyebrow: base.eyebrow.replace('{date}', formatDate(cat.generatedAt, locale)) };
  return <HomeNext params={params} hero={<LivingMap locale={locale} text={text} count={cat.resources.length} legend={legend} />} />;
}
