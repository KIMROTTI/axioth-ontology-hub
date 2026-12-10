// 검색 결과 미리보기 데모의 가상 사이트: 동네 빵집의 페이지 여덟 장과, 거기 붙은 JSON-LD 마크업(처음 상태와 고친 상태).
// 빵집, 가격, 평점, 일정은 모두 지어낸 것이다.
import type { Visible } from '@/lib/snippet';

export type Lang = 'ko' | 'en';
export type DemoPage = { id: string; path: string; kind: 'Product' | 'Event' | 'Recipe' | 'Bakery'; title: string; text: string; visible: Visible; broken: string; fixed: string };
const j = (o: unknown) => JSON.stringify(o, null, 2);
const C = 'https://schema.org';
export const SITE = { host: 'moru-bakery.example', name: { ko: '모루 빵집', en: 'Moru Bakery' } };

export function pages(lang: Lang): DemoPage[] {
  const L = <T,>(ko: T, en: T) => (lang === 'ko' ? ko : en);
  const place = { '@type': 'Place', name: L('모루 빵집 2층 작업실', 'Moru Bakery, upstairs workroom'), address: { '@type': 'PostalAddress', addressLocality: L('서울 성북구', 'Seongbuk-gu, Seoul') } };
  const product = (name: string, price: number, rating?: [number, number], avail = 'InStock') => ({
    '@context': C, '@type': 'Product', name, image: `https://${SITE.host}/img/${name.length}.jpg`,
    offers: { '@type': 'Offer', price, priceCurrency: 'KRW', availability: `${C}/${avail}` },
    ...(rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating[0], reviewCount: rating[1] } } : {}),
  });
  const sourdough = L('시골 사워도우', 'Country sourdough'), rye = L('호밀 식빵', 'Rye loaf'), baguette = L('바게트', 'Baguette'), stollen = L('슈톨렌 (겨울 한정)', 'Stollen (winter only)');
  const basics = L('사워도우 첫걸음 수업', 'Sourdough basics class'), croissant = L('크루아상 하루 수업', 'One-day croissant class'), milk = L('우유 식빵 레시피', 'Milk bread recipe');
  const recipe = { '@context': C, '@type': 'Recipe', name: milk, image: `https://${SITE.host}/img/milk.jpg`, prepTime: 'PT30M', cookTime: 'PT40M', totalTime: 'PT3H', recipeYield: L('식빵 1개', '1 loaf'), recipeIngredient: L(['강력분 300g', '우유 200ml', '버터 30g', '설탕 25g', '소금 5g', '이스트 4g'], ['300 g bread flour', '200 ml milk', '30 g butter', '25 g sugar', '5 g salt', '4 g yeast']) };
  return [
    { id: 'sourdough', path: '/bread/sourdough', kind: 'Product', title: sourdough, text: L('천연 발효종으로 이틀 걸려 굽는 빵.', 'A two-day loaf from a natural starter.'), visible: { name: sourdough, price: 9000, currency: 'KRW', rating: 4.8, reviews: 64 }, broken: j(product(sourdough, 9000, [4.8, 64])), fixed: j(product(sourdough, 9000, [4.8, 64])) },
    { id: 'rye', path: '/bread/rye', kind: 'Product', title: rye, text: L('호밀 40%, 캐러웨이 씨앗.', '40% rye with caraway seed.'), visible: { name: rye, price: 7500, currency: 'KRW', rating: 4.6, reviews: 31 },
      broken: j({ '@context': C, '@type': 'Product', name: rye, image: `https://${SITE.host}/img/rye.jpg`, price: '7,500', priceCurrency: '₩', aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.6, reviewCount: 31 } }), fixed: j(product(rye, 7500, [4.6, 31])) },
    { id: 'baguette', path: '/bread/baguette', kind: 'Product', title: baguette, text: L('아침 7시와 오후 4시에 나옵니다.', 'Out of the oven at 7 am and 4 pm.'), visible: { name: baguette, price: 4000, currency: 'KRW', rating: 4.2, reviews: 12 }, broken: j(product(baguette, 4000, [4.9, 128])), fixed: j(product(baguette, 4000, [4.2, 12])) },
    { id: 'stollen', path: '/bread/stollen', kind: 'Product', title: stollen, text: L('올해 물량은 모두 팔렸습니다.', 'This year\'s batch is sold out.'), visible: { name: stollen, price: 28000, currency: 'KRW', soldOut: true },
      broken: j({ ...product(stollen, 28000), offers: { '@type': 'Offer', price: 28000, priceCurrency: 'KRW', availability: L('품절', 'sold out') } }), fixed: j(product(stollen, 28000, undefined, 'OutOfStock')) },
    { id: 'basics', path: '/class/sourdough-basics', kind: 'Event', title: basics, text: L('발효종 만들기부터 굽기까지 3시간.', 'Three hours, from starter to bake.'), visible: { name: basics, start: '2026-12-19T10:00', place: place.name },
      broken: j({ '@context': C, '@type': 'EducationEvent', name: basics, startDate: '2026-12-19T10:00+09:00', endDate: '2026-12-19T13:00+09:00', location: place, offers: { '@type': 'Offer', price: 60000, priceCurrency: 'KRW', availability: `${C}/InStock` } }), fixed: '' },
    { id: 'croissant', path: '/class/croissant', kind: 'Event', title: croissant, text: L('반죽 접기를 직접 해 봅니다.', 'Hands-on lamination.'), visible: { name: croissant, start: '2026-12-20T14:00', place: place.name },
      broken: j({ '@context': C, '@type': 'EducationEvent', name: croissant, startDate: L('12월 20일 오후 2시', 'Dec 20, 2 pm'), location: L('모루 빵집 2층 작업실', 'Moru Bakery, upstairs workroom') }), fixed: j({ '@context': C, '@type': 'EducationEvent', name: croissant, startDate: '2026-12-20T14:00+09:00', location: place }) },
    { id: 'milk-bread', path: '/recipe/milk-bread', kind: 'Recipe', title: milk, text: L('집 오븐으로 굽는 기본 식빵.', 'A basic loaf for a home oven.'), visible: { name: milk },
      broken: j({ ...recipe, cookTime: L('40분', '40 minutes'), totalTime: undefined, recipeIngredient: undefined, recipeIngredients: recipe.recipeIngredient }), fixed: j(recipe) },
    { id: 'about', path: '/about', kind: 'Bakery', title: L('가게 소개', 'About the shop'), text: L('2019년부터 성북동에서 굽고 있습니다.', 'Baking in Seongbuk-dong since 2019.'), visible: { name: SITE.name[lang] },
      broken: j({ '@context': C, '@type': 'Bakery', name: SITE.name[lang], address: { '@type': 'PostalAddress', addressLocality: L('서울 성북구', 'Seongbuk-gu, Seoul') }, openingHours: 'Tu-Su 07:00-19:00', url: `https://${SITE.host}/` }), fixed: '' },
  ].map((p) => ({ ...p, fixed: p.fixed || p.broken })) as DemoPage[];
}

export const TEXT = {
  ko: {
    product: '검색 결과 점검', domain: '웹 검색', g_ref: '참고', r_see: '문제 {n}건 보기', a_level: '등급', a_where: '위치', workspace: 'moru-bakery.example', badge: '데모, 가상 사이트', close: '닫기', menu: '메뉴',
    nav_results: '검색 결과', nav_pages: '페이지', nav_audit: '점검', nav_vocab: '어휘', nav_triples: '트리플',
    purpose: '빵집 사이트의 페이지마다 붙은 마크업을 읽어, 검색 결과에 가격·별점·일정이 나올 수 있는지와 왜 안 나오는지를 찾습니다.',
    r_title: '검색 결과에서 이렇게 보입니다', r_plain: '마크업을 못 읽으면', r_rich: '지금 마크업으로', r_fixed: '모두 고치면', r_lost: '빠진 것', r_none: '추가 정보 없음',
    k_pages: '페이지', k_rich: '추가 정보가 다 나오는 페이지', k_errors: '오류', k_warns: '주의',
    lost_price: '가격', lost_rating: '별점', lost_date: '일정', lost_place: '장소', lost_time: '조리 시간', lost_ingredients: '재료',
    p_page: '방문자가 보는 것', p_markup: '검색엔진이 읽는 것 (JSON-LD)', p_preview: '검색 결과', p_issues: '찾은 문제', p_ok: '문제가 없습니다.', p_fix: '고친 마크업 넣기', p_reset: '처음 상태로', p_edit: '직접 고쳐도 됩니다. 고치는 대로 다시 점검합니다.',
    v_price: '가격', v_rating: '평점', v_reviews: '후기', v_start: '일시', v_place: '장소', v_soldout: '품절',
    stock_in: '재고 있음', stock_out: '품절', reviews: '후기 {n}개', min: '{n}분', from: '일시',
    level_error: '오류', level_warn: '주의',
    c_json: 'JSON으로 읽을 수 없습니다', c_context: '@context가 schema.org가 아닙니다', c_noType: '@type이 없습니다', c_unknownType: 'Schema.org에 없는 유형: {a}', c_unknownProp: 'Schema.org에 없는 속성: {a}', c_unknownPropNear: 'Schema.org에 없는 속성: {a}. {b}를 쓰려던 것으로 보입니다',
    c_wrongDomain: '이 속성은 {a}의 것이 아닙니다. 쓰는 유형: {b}', c_badDate: '날짜로 읽을 수 없습니다: "{a}". 2026-12-20T14:00+09:00처럼 적습니다', c_badDuration: '기간으로 읽을 수 없습니다: "{a}". PT40M처럼 적습니다', c_badNumber: '수로 읽을 수 없습니다: "{a}"', c_badCurrency: '통화 코드가 아닙니다: "{a}". KRW처럼 세 글자로 적습니다',
    c_badEnum: '정해진 값이 아닙니다: "{a}". 쓸 수 있는 값: {b}', c_needObject: '글자가 아니라 {b} 객체가 와야 합니다: "{a}"', c_missing: '이것이 없어 검색 결과에 못 나옵니다', c_mismatch: '마크업은 {a}, 페이지에 보이는 것은 {b}', c_range: '평점 {a}가 최고점 {b}를 넘습니다',
    a_title: '사이트 전체 점검', a_code: '문제', a_count: '건수', a_pages: '페이지', a_all: '모든 페이지에 고친 마크업 넣기', a_resetAll: '모두 처음 상태로', a_none: '남은 문제가 없습니다.',
    vo_title: '쓰인 어휘', vo_note: '공식 Schema.org 파일({date})에서 유형 {classes}개와 속성 {props}개를 잘라 와 점검에 씁니다. 전체 {all}개 용어 가운데 일부입니다.', vo_term: '용어', vo_kind: '종류', vo_used: '쓰인 곳', vo_domain: '쓸 수 있는 유형', vo_type: '유형', vo_prop: '속성', vo_unknown: 'Schema.org에 없음', vo_hub: '허브에서 Schema.org 보기',
    t_title: '마크업에서 읽은 트리플', t_note: '{pages}개 페이지에서 {count}개.', t_all: '전체',
    cond: '검색 결과에 무엇이 나오는지는 이 데모가 정한 조건입니다. 실제 검색엔진의 요구는 저마다 다르고 바뀝니다. 유형과 속성의 정의는 공식 Schema.org 파일 그대로입니다.',
  },
  en: {
    product: 'Search result check', domain: 'Web search', g_ref: 'Reference', r_see: 'See {n} problems', a_level: 'Level', a_where: 'Where', workspace: 'moru-bakery.example', badge: 'Demo, fictional site', close: 'Close', menu: 'Menu',
    nav_results: 'Search results', nav_pages: 'Pages', nav_audit: 'Audit', nav_vocab: 'Vocabulary', nav_triples: 'Triples',
    purpose: 'Read the markup on each page of a bakery site, and find whether price, stars and dates can appear in search results, and why they do not.',
    r_title: 'How it looks in search results', r_plain: 'If the markup cannot be read', r_rich: 'With the markup as it is', r_fixed: 'With everything fixed', r_lost: 'Missing', r_none: 'No extra details',
    k_pages: 'Pages', k_rich: 'Pages showing every detail', k_errors: 'Errors', k_warns: 'Warnings',
    lost_price: 'price', lost_rating: 'stars', lost_date: 'date', lost_place: 'place', lost_time: 'cooking time', lost_ingredients: 'ingredients',
    p_page: 'What visitors see', p_markup: 'What search engines read (JSON-LD)', p_preview: 'Search result', p_issues: 'Problems found', p_ok: 'No problems.', p_fix: 'Put in the fixed markup', p_reset: 'Back to the start', p_edit: 'Edit it yourself. It is checked again as you type.',
    v_price: 'Price', v_rating: 'Rating', v_reviews: 'Reviews', v_start: 'When', v_place: 'Where', v_soldout: 'Sold out',
    stock_in: 'In stock', stock_out: 'Sold out', reviews: '{n} reviews', min: '{n} min', from: 'When',
    level_error: 'Error', level_warn: 'Warning',
    c_json: 'Cannot be read as JSON', c_context: '@context is not schema.org', c_noType: '@type is missing', c_unknownType: 'Not a Schema.org type: {a}', c_unknownProp: 'Not a Schema.org property: {a}', c_unknownPropNear: 'Not a Schema.org property: {a}. It looks like {b} was meant',
    c_wrongDomain: 'This property does not belong to {a}. Used on: {b}', c_badDate: 'Not readable as a date: "{a}". Write it like 2026-12-20T14:00+09:00', c_badDuration: 'Not readable as a duration: "{a}". Write it like PT40M', c_badNumber: 'Not readable as a number: "{a}"', c_badCurrency: 'Not a currency code: "{a}". Use three letters such as KRW',
    c_badEnum: 'Not one of the set values: "{a}". Allowed: {b}', c_needObject: 'A {b} object is expected, not text: "{a}"', c_missing: 'Without this it cannot appear in the result', c_mismatch: 'The markup says {a}; the page shows {b}', c_range: 'Rating {a} is above the best rating {b}',
    a_title: 'Whole-site audit', a_code: 'Problem', a_count: 'Count', a_pages: 'Pages', a_all: 'Put the fixed markup on every page', a_resetAll: 'Everything back to the start', a_none: 'No problems left.',
    vo_title: 'Vocabulary in use', vo_note: '{classes} types and {props} properties cut from the official Schema.org file ({date}) are used for the checks, out of {all} terms in the file.', vo_term: 'Term', vo_kind: 'Kind', vo_used: 'Used on', vo_domain: 'Types it belongs to', vo_type: 'type', vo_prop: 'property', vo_unknown: 'not in Schema.org', vo_hub: 'See Schema.org in the hub',
    t_title: 'Triples read from the markup', t_note: '{count} from {pages} pages.', t_all: 'All',
    cond: 'What appears in a result follows conditions this demo sets. Real search engines each ask for different things, and change them. The type and property definitions are the official Schema.org file as published.',
  },
} as const;
