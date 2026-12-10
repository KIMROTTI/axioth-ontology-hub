// 사례 목록에 카드로 올리는 앱들. 그림은 public/cases/<img>.webp (앱의 실제 화면을 찍은 것).
import { TEXT as SCM } from './scm';
import { TEXT as SNIPPET } from './snippet';
import { TEXT as FACTBASE } from './factbase';
import { TEXT as PHENO } from './pheno';
import { TEXT as OPENCAT } from './opencat';
import { TEXT as PRESSBOX } from './pressbox';

// uses: 허브의 온톨로지 슬러그. 비어 있으면 수집한 온톨로지를 쓰지 않고 용어를 지어낸 앱이다.
type Card = { path: string; img: string; brand: string; uses: string[]; text: Record<'ko' | 'en', { product: string; domain: string; purpose: string }> };
export const DEMO_CARDS: Card[] = [
  { path: 'supply-chain-risk', uses: ['coypu'], img: 'scm', brand: 'Chainsight', text: SCM },
  { path: 'rich-results', uses: ['schema-org'], img: 'rich', brand: 'Marklint', text: SNIPPET },
  { path: 'knowledge-graph', uses: ['wikibase'], img: 'factbase', brand: 'Factbase', text: FACTBASE },
  { path: 'phenotype-matching', uses: ['hp'], img: 'pheno', brand: 'Phenomatch', text: PHENO },
  { path: 'data-catalogue', uses: ['dcat', 'dcterms'], img: 'opencat', brand: 'OpenCat', text: OPENCAT },
  { path: 'newsroom', uses: ['sport', 'cwork', 'bbccore'], img: 'pressbox', brand: 'Pressbox', text: PRESSBOX },
];

/** 메시지 파일로 문구를 두는 두 앱이 쓰는 온톨로지. */
export const PLANT_USES = ['saref', 's4inma', 'qudt-unit', 'qudt-quantitykind'];
export const MED_USES = ['hp', 'mondo', 'chebi'];

/** 그 온톨로지를 쓴 데모들(온톨로지 상세 화면에서 쓴다). 공장과 투약은 제목이 메시지 파일에 있어 열쇠를 준다. */
export function demosUsing(slug: string): { path: string; img: string; title?: Record<'ko' | 'en', string>; titleKey?: 'fac.title' | 'sim.title' }[] {
  return [
    ...(PLANT_USES.includes(slug) ? [{ path: 'plant-monitor', img: 'plant', titleKey: 'fac.title' as const }] : []),
    ...DEMO_CARDS.filter((d) => d.uses.includes(slug)).map((d) => ({ path: d.path, img: d.img, title: { ko: d.text.ko.product, en: d.text.en.product } })),
    ...(MED_USES.includes(slug) ? [{ path: 'medication-safety', img: 'med', titleKey: 'sim.title' as const }] : []),
  ];
}
