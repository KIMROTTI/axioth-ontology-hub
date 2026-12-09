import type { Metadata } from 'next';
import Link from 'next/link';
import LivingMap, { type LivingMapText } from '@/components/LivingMap';
import { isLocale } from '@/lib/i18n';
import { pageContext } from '@/lib/view';
import './living-map.css';

// 브랜딩 시안: 홈 첫 화면을 "살아 있는 지도"로 바꾼 모습. 지금 홈은 그대로 두고 이 주소에서만 본다. 검색에는 올리지 않는다.
// 문구는 시안이라 이 파일에 둔다(한국어, 영어). 채택하면 messages로 옮기고 네 언어로 쓴다.
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) && locale === 'ko' ? '시안: 살아 있는 지도' : 'Preview: the living map', robots: { index: false, follow: false } };
}

const KO: LivingMapText = {
  beats: [
    { eyebrow: 'Axioth Ontology Hub', title: ['공개 온톨로지', '{count}개의 지도'], body: '점 하나가 온톨로지 하나, 선 하나가 재사용 관계입니다. 점에 커서를 올리면 이어진 온톨로지가 보입니다.' },
    { eyebrow: '01 · 모이는 곳', title: ['모두가 빌려 쓰는 어휘는', '한곳에 모입니다'], body: '{hubs}처럼 많이 재사용되는 온톨로지일수록 크게 그렸습니다. 새 온톨로지는 대개 이 위에 섭니다.' },
    { eyebrow: '02 · 하나를 열면', title: ['{prefix}', '{deg}개와 이어져 있습니다'], body: '점을 누르면 그 온톨로지의 클래스와 속성, 관련 논문과 저장소가 나옵니다.' },
  ],
  search: '이름, 접두어, IRI로 찾기', searchLabel: '온톨로지 찾기', go: '찾기', scroll: '스크롤해서 들어가기', openOne: '{prefix} 열기', openMap: '전체 지도 열기', links: '연결 {n}개',
};
const EN: LivingMapText = {
  beats: [
    { eyebrow: 'Axioth Ontology Hub', title: ['A map of {count}', 'public ontologies'], body: 'Each dot is an ontology and each line a reuse between two. Point at a dot to see what it is linked to.' },
    { eyebrow: '01 · Where they meet', title: ['The vocabularies everyone', 'borrows sit together'], body: 'The more an ontology is reused, like {hubs}, the larger its dot. New ontologies usually stand on these.' },
    { eyebrow: '02 · Open one', title: ['{prefix}', 'is linked to {deg} others'], body: 'Select a dot to see its classes and properties, and the papers and repositories around it.' },
  ],
  search: 'Find by name, prefix or IRI', searchLabel: 'Find an ontology', go: 'Search', scroll: 'Scroll to go in', openOne: 'Open {prefix}', openMap: 'Open the full map', links: '{n} links',
};

export default async function Preview({ params }: Props) {
  const { locale } = await pageContext(params);
  const ko = locale === 'ko';
  return (
    <>
      <LivingMap locale={locale} text={ko ? KO : EN} />
      <div className="wrap lm-after">
        <p className="muted">{ko ? '여기까지가 시안입니다. 첫 화면만 새 방향으로 만들었고, 이 아래와 다른 화면은 지금 그대로입니다.' : 'The preview ends here. Only the first screen follows the new direction; everything below and every other page is unchanged.'}</p>
        <p style={{ marginTop: 12 }}><Link href={`/${locale}`}>{ko ? '지금 홈과 견주어 보기 →' : 'Compare with the current home →'}</Link></p>
      </div>
    </>
  );
}
