// 공개 지식 그래프 데모(Factbase)의 예시 데이터. 손으로 적은 작은 표본이며 Wikidata의 데이터를 옮긴 것이 아니다. 식별자(F…, P…)도 이 데모의 것이다.
export type Lang3 = 'ko' | 'en' | 'ja';
export type Value = { item: string } | { text: string };
export type Statement = { p: string; v: Value };
export type Item = { id: string; label: Record<Lang3, string>; statements: Statement[] };
export const PROPS: Record<string, { label: Record<Lang3, string>; kind: 'item' | 'date' }> = {
  P1: { label: { ko: '종류', en: 'instance of', ja: '分類' }, kind: 'item' },
  P2: { label: { ko: '나라', en: 'country', ja: '国' }, kind: 'item' },
  P3: { label: { ko: '수도', en: 'capital', ja: '首都' }, kind: 'item' },
  P4: { label: { ko: '지은이', en: 'author', ja: '著者' }, kind: 'item' },
  P5: { label: { ko: '태어난 날', en: 'date of birth', ja: '生年月日' }, kind: 'date' },
  P6: { label: { ko: '세상을 떠난 날', en: 'date of death', ja: '没年月日' }, kind: 'date' },
  P7: { label: { ko: '태어난 곳', en: 'place of birth', ja: '出生地' }, kind: 'item' },
  P8: { label: { ko: '펴낸 해', en: 'publication year', ja: '出版年' }, kind: 'date' },
};
const I = (id: string, ko: string, en: string, ja: string, s: [string, string][]): Item => ({ id, label: { ko, en, ja }, statements: s.map(([p, v]) => ({ p, v: PROPS[p].kind === 'item' ? { item: v } : { text: v } })) });
export const ITEMS: Item[] = [
  I('F1', '사람', 'human', '人間', []),
  I('F2', '도시', 'city', '都市', []),
  I('F3', '나라', 'country', '国', []),
  I('F4', '책', 'book', '本', []),
  I('F10', '대한민국', 'South Korea', '大韓民国', [['P1', 'F3'], ['P3', 'F11']]),
  I('F11', '서울', 'Seoul', 'ソウル', [['P1', 'F2'], ['P2', 'F10']]),
  I('F12', '광주', 'Gwangju', '光州', [['P1', 'F2'], ['P2', 'F10']]),
  I('F13', '일본', 'Japan', '日本', [['P1', 'F3'], ['P3', 'F14']]),
  I('F14', '도쿄', 'Tokyo', '東京', [['P1', 'F2'], ['P2', 'F13']]),
  I('F20', '한강', 'Han Kang', 'ハン・ガン', [['P1', 'F1'], ['P5', '1970-11-27'], ['P7', 'F12'], ['P2', 'F10']]),
  I('F21', '채식주의자', 'The Vegetarian', '菜食主義者', [['P1', 'F4'], ['P4', 'F20'], ['P8', '2007']]),
  // 일부러 넣은 잘못 둘: 세상을 떠난 해의 오타(1945 → 1845), 지은이 자리에 도시.
  I('F22', '윤동주', 'Yun Dong-ju', '尹東柱', [['P1', 'F1'], ['P5', '1917-12-30'], ['P6', '1845-02-16'], ['P2', 'F10']]),
  I('F23', '하늘과 바람과 별과 시', 'Sky, Wind and Stars', '空と風と星と詩', [['P1', 'F4'], ['P4', 'F11'], ['P8', '1948']]),
];
export const FIX: Record<string, Statement[]> = {
  F22: [{ p: 'P6', v: { text: '1945-02-16' } }],
  F23: [{ p: 'P4', v: { item: 'F22' } }],
};
export const TEXT = {
  ko: {
    product: '공개 지식 그래프', domain: '공개 지식 그래프', badge: '데모, 예시 데이터', close: '닫기',
    purpose: '사실을 한 곳에 한 번 적으면 언어가 다른 문서들이 같은 값을 가져다 쓰고, 누구나 질의하고, 규칙에 어긋난 사실이 드러납니다.',
    nav_items: '항목', nav_query: '질의', nav_checks: '제약 점검', nav_history: '변경 기록',
    statements: '사실', prop: '속성', value: '값', add: '사실 더하기', remove: '지우기', infobox: '세 언어 문서의 정보 상자', infoboxNote: '세 문서 모두 위의 사실을 읽어 옵니다. 값을 바꾸면 셋이 함께 바뀝니다.',
    usedBy: '이 항목을 가리키는 사실', none: '없습니다.',
    q_title: '조건', q_where: '속성', q_is: '값', q_any: '아무 값', q_and: '조건 더하기', q_results: '결과 {n}건', q_text: '같은 질의를 SPARQL로', q_sub: '하위 포함 안 함',
    c_title: '규칙 {total}개 가운데 {bad}개가 어긋남', c_rule: '규칙', c_item: '항목', c_detail: '어긋난 내용', c_fix: '모두 바로잡기', c_ok: '어긋난 사실이 없습니다.', c_open: '항목 열기',
    r_order: '세상을 떠난 날은 태어난 날보다 뒤여야 한다', r_author: '지은이는 사람이어야 한다', r_capital: '수도는 도시여야 한다', r_single: '태어난 날은 하나여야 한다',
    d_order: '태어난 날 {a}, 떠난 날 {b}', d_author: '지은이 {a}의 종류는 {b}', d_capital: '수도 {a}의 종류는 {b}', d_single: '태어난 날이 {a}개',
    h_empty: '아직 바꾼 것이 없습니다. 항목에서 값을 바꿔 보세요.', h_changed: '{item}의 {prop}: {a} → {b}', h_added: '{item}에 {prop} 더함: {b}', h_removed: '{item}의 {prop} 지움: {a}',
    k_items: '항목', k_facts: '사실', k_bad: '어긋난 사실', k_edits: '이번에 바꾼 것',
    sample: '항목과 사실은 손으로 적은 작은 표본입니다. 실제 지식 그래프의 데이터나 식별자가 아닙니다.',
  },
  en: {
    product: 'Open knowledge graph', domain: 'Open knowledge graph', badge: 'Demo, sample data', close: 'Close',
    purpose: 'Write a fact once in one place: articles in different languages read the same value, anyone can query it, and facts that break a rule show up.',
    nav_items: 'Items', nav_query: 'Query', nav_checks: 'Constraint checks', nav_history: 'History',
    statements: 'Statements', prop: 'Property', value: 'Value', add: 'Add a statement', remove: 'Remove', infobox: 'Infobox in three language editions', infoboxNote: 'All three read the statements above. Change a value and all three change.',
    usedBy: 'Statements pointing at this item', none: 'None.',
    q_title: 'Conditions', q_where: 'Property', q_is: 'Value', q_any: 'any value', q_and: 'Add a condition', q_results: '{n} results', q_text: 'The same query in SPARQL', q_sub: '',
    c_title: '{bad} of {total} rules broken', c_rule: 'Rule', c_item: 'Item', c_detail: 'What is off', c_fix: 'Correct them all', c_ok: 'No statement breaks a rule.', c_open: 'Open item',
    r_order: 'Date of death must be after date of birth', r_author: 'An author must be a human', r_capital: 'A capital must be a city', r_single: 'Date of birth must have one value',
    d_order: 'born {a}, died {b}', d_author: 'author {a} is a {b}', d_capital: 'capital {a} is a {b}', d_single: '{a} dates of birth',
    h_empty: 'Nothing changed yet. Change a value on an item.', h_changed: '{prop} of {item}: {a} → {b}', h_added: 'Added {prop} to {item}: {b}', h_removed: 'Removed {prop} from {item}: {a}',
    k_items: 'Items', k_facts: 'Statements', k_bad: 'Rule breaks', k_edits: 'Edits this session',
    sample: 'The items and statements are a small hand-written sample, not data or identifiers from a real knowledge graph.',
  },
} as const;
