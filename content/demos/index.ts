// 사례 목록에 카드로 올리는 앱들. 그림은 public/cases/<img>.webp (앱의 실제 화면을 찍은 것).
import { TEXT as SCM } from './scm';
import { TEXT as SNIPPET } from './snippet';
import { TEXT as FACTBASE } from './factbase';
import { TEXT as PHENO } from './pheno';
import { TEXT as OPENCAT } from './opencat';
import { TEXT as PRESSBOX } from './pressbox';

type Card = { path: string; img: string; brand: string; text: Record<'ko' | 'en', { product: string; domain: string; purpose: string }> };
export const DEMO_CARDS: Card[] = [
  { path: 'supply-chain-risk', img: 'scm', brand: 'Chainsight', text: SCM },
  { path: 'rich-results', img: 'rich', brand: 'Marklint', text: SNIPPET },
  { path: 'knowledge-graph', img: 'factbase', brand: 'Factbase', text: FACTBASE },
  { path: 'phenotype-matching', img: 'pheno', brand: 'Phenomatch', text: PHENO },
  { path: 'data-catalogue', img: 'opencat', brand: 'OpenCat', text: OPENCAT },
  { path: 'newsroom', img: 'pressbox', brand: 'Pressbox', text: PRESSBOX },
];
