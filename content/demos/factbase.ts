// 문학 전거 허브 데모(Factbase)의 예시 데이터. 도서관·문학관이 함께 쓰는 인물·작품 전거(authority) 데이터를 Wikibase 모형으로 적은 작은 표본이다.
// 인물과 작품의 사실은 널리 알려진 것만 손으로 옮겼고, 식별자(F…, P…)와 들어오는 레코드, 세 출처 기관은 이 데모가 지어낸 것이다.
// 일부러 넣은 잘못: 윤동주 세상을 떠난 해의 오타(1845), 진달래꽃 펴낸 해의 오타(1825), 소년이 온다의 지은이 자리에 들어간 도시(피드 매핑 오류).
// 사실을 적는 틀(항목, 진술, 순위, 한정자, 출처, 속성 제약)은 허브가 수집한 Wikibase 시스템 온톨로지(http://wikiba.se/ontology#, CC0)의 것이다.
export type Lang3 = 'ko' | 'en' | 'ja';
export type Value = { item: string } | { text: string } | { time: string };
export type Rank = 'preferred' | 'normal' | 'deprecated';
/** 한정자: 언제부터·언제까지·어느 시점, 어느 달력으로 적은 날짜, 폐기한 까닭, 어느 작품으로 받은 상. */
export type Quals = { start?: string; end?: string; point?: string; calendar?: 'gregorian' | 'lunar'; reason?: 'typo' | 'mapping' | 'superseded'; work?: string };
export type Statement = { p: string; v: Value; rank?: Rank; q?: Quals; refs?: string[] };
export type Item = { id: string; label: Record<Lang3, string>; aliases?: string[]; statements: Statement[] };

/** 세 출처 기관(지어낸 이름). 진술마다 어느 출처에서 왔는지 남긴다. */
export const SOURCES: Record<string, { ko: string; en: string; short: string }> = {
  S1: { ko: '한누리시립도서관 목록', en: 'Hannuri City Library catalogue', short: 'LIB' },
  S2: { ko: '물결문학관 소장품 대장', en: 'Mulgyeol Literature Museum register', short: 'MUS' },
  S3: { ko: '출판사 메타데이터 피드 (ONIX)', en: 'Publisher metadata feed (ONIX)', short: 'ONIX' },
};

type Kind = 'item' | 'time' | 'text';
/** 속성과 그 제약. 제약도 속성에 적힌 데이터다(Wikibase의 property constraint). */
export type Constraint = { type: 'valueType'; cls: string } | { type: 'single' } | { type: 'after'; p: string };
export const PROPS: Record<string, { label: Record<Lang3, string>; kind: Kind; constraints?: Constraint[] }> = {
  P1: { label: { ko: '종류', en: 'instance of', ja: '分類' }, kind: 'item' },
  P2: { label: { ko: '상위 클래스', en: 'subclass of', ja: '上位クラス' }, kind: 'item' },
  P3: { label: { ko: '나라', en: 'country', ja: '国' }, kind: 'item' },
  P4: { label: { ko: '지은이', en: 'author', ja: '著者' }, kind: 'item', constraints: [{ type: 'valueType', cls: 'F1' }] },
  P5: { label: { ko: '태어난 날', en: 'date of birth', ja: '生年月日' }, kind: 'time', constraints: [{ type: 'single' }] },
  P6: { label: { ko: '세상을 떠난 날', en: 'date of death', ja: '没年月日' }, kind: 'time', constraints: [{ type: 'single' }, { type: 'after', p: 'P5' }] },
  P7: { label: { ko: '태어난 곳', en: 'place of birth', ja: '出生地' }, kind: 'item', constraints: [{ type: 'valueType', cls: 'F2' }] },
  P8: { label: { ko: '세상을 떠난 곳', en: 'place of death', ja: '死没地' }, kind: 'item', constraints: [{ type: 'valueType', cls: 'F2' }] },
  P9: { label: { ko: '펴낸 해', en: 'publication date', ja: '出版年' }, kind: 'time', constraints: [{ type: 'single' }] },
  P10: { label: { ko: '직업', en: 'occupation', ja: '職業' }, kind: 'item', constraints: [{ type: 'valueType', cls: 'F44' }] },
  P11: { label: { ko: '받은 상', en: 'award received', ja: '受賞' }, kind: 'item', constraints: [{ type: 'valueType', cls: 'F45' }] },
  P12: { label: { ko: '공식 이름', en: 'official name', ja: '公式名' }, kind: 'text' },
};

const st = (p: string, v: string, refs: string[] = [], q?: Quals, rank?: Rank): Statement => ({ p, v: PROPS[p].kind === 'item' ? { item: v } : PROPS[p].kind === 'time' ? { time: v } : { text: v }, refs, ...(q ? { q } : {}), ...(rank ? { rank } : {}) });
const I = (id: string, ko: string, en: string, ja: string, statements: Statement[], aliases?: string[]): Item => ({ id, label: { ko, en, ja }, statements, ...(aliases ? { aliases } : {}) });

export const ITEMS: Item[] = [
  // 클래스와 그 위아래(상위 클래스, P2). 질의는 이 사슬을 따라 내려간다.
  I('F1', '사람', 'human', '人間', []),
  I('F2', '도시', 'city', '都市', []),
  I('F3', '나라', 'country', '国', []),
  I('F4', '문학 작품', 'literary work', '文学作品', []),
  I('F5', '시집', 'poetry collection', '詩集', [st('P2', 'F4')]),
  I('F6', '소설', 'novel', '小説', [st('P2', 'F4')]),
  I('F7', '단편소설', 'short story', '短編小説', [st('P2', 'F6')]),
  I('F44', '직업', 'occupation', '職業', []),
  I('F40', '작가', 'writer', '作家', [st('P1', 'F44')]),
  I('F41', '시인', 'poet', '詩人', [st('P1', 'F44'), st('P2', 'F40')]),
  I('F42', '소설가', 'novelist', '小説家', [st('P1', 'F44'), st('P2', 'F40')]),
  I('F43', '건축가', 'architect', '建築家', [st('P1', 'F44')]),
  I('F45', '문학상', 'literary award', '文学賞', []),
  // 장소. 서울의 공식 이름은 시작·끝 한정자로 시대마다 다르다.
  I('F10', '대한민국', 'South Korea', '大韓民国', [st('P1', 'F3')]),
  I('F13', '일본', 'Japan', '日本', [st('P1', 'F3')]),
  I('F17', '중국', 'China', '中国', [st('P1', 'F3')]),
  I('F11', '서울', 'Seoul', 'ソウル', [st('P1', 'F2'), st('P3', 'F10'),
    st('P12', '한성부', ['S1'], { end: '1910' }), st('P12', '경성부', ['S1'], { start: '1910', end: '1946' }), st('P12', '서울', ['S1'], { start: '1946' }, 'preferred')], ['경성', '한성', 'Keijō']),
  I('F12', '광주', 'Gwangju', '光州', [st('P1', 'F2'), st('P3', 'F10')]),
  I('F14', '도쿄', 'Tokyo', '東京', [st('P1', 'F2'), st('P3', 'F13')]),
  I('F18', '후쿠오카', 'Fukuoka', '福岡', [st('P1', 'F2'), st('P3', 'F13')]),
  I('F16', '룽징', 'Longjing', '龍井', [st('P1', 'F2'), st('P3', 'F17')], ['용정']),
  I('F30', '노벨 문학상', 'Nobel Prize in Literature', 'ノーベル文学賞', [st('P1', 'F45')]),
  I('F31', '인터내셔널 부커상', 'International Booker Prize', '国際ブッカー賞', [st('P1', 'F45')]),
  // 인물
  I('F20', '한강', 'Han Kang', 'ハン・ガン', [st('P1', 'F1'), st('P10', 'F42', ['S1']), st('P5', '1970-11-27', ['S1']), st('P7', 'F12', ['S1']),
    st('P11', 'F30', ['S1'], { point: '2024' }), st('P11', 'F31', ['S2'], { point: '2016', work: 'F21' })], ['韓江']),
  I('F22', '윤동주', 'Yun Dong-ju', '尹東柱', [st('P1', 'F1'), st('P10', 'F41', ['S2']), st('P5', '1917-12-30', ['S1', 'S2']), st('P7', 'F16', ['S2']),
    st('P6', '1945-02-16', ['S2']), st('P6', '1845-02-16', ['S3'])]),
  I('F24', '김소월', 'Kim Sowol', 'キム・ソウォル', [st('P1', 'F1'), st('P10', 'F41', ['S2']),
    st('P5', '1902-09-07', ['S2'], { calendar: 'gregorian' }, 'preferred'), st('P5', '1902-08-06', ['S1'], { calendar: 'lunar' }), st('P6', '1934-12-24', ['S1'])], ['김정식', '金廷湜', '金素月']),
  I('F25', '이상', 'Yi Sang', 'イ・サン', [st('P1', 'F1'), st('P10', 'F41', ['S2']), st('P10', 'F42', ['S2']), st('P5', '1910-09-23', ['S1']), st('P6', '1937-04-17', ['S1']), st('P8', 'F14', ['S1'])], ['김해경', '李箱', '金海卿']),
  // 작품
  I('F21', '채식주의자', 'The Vegetarian', '菜食主義者', [st('P1', 'F6'), st('P4', 'F20', ['S1', 'S3']), st('P9', '2007', ['S1'])]),
  I('F26', '소년이 온다', 'Human Acts', '少年が来る', [st('P1', 'F6'), st('P4', 'F20', ['S1']), st('P4', 'F12', ['S3']), st('P9', '2014', ['S1'])]),
  I('F23', '하늘과 바람과 별과 시', 'Sky, Wind and Stars', '空と風と星と詩', [st('P1', 'F5'), st('P4', 'F22', ['S1', 'S2']), st('P9', '1948', ['S2'])]),
  I('F27', '진달래꽃', 'Azaleas', 'つつじの花', [st('P1', 'F5'), st('P4', 'F24', ['S2']), st('P9', '1925', ['S2']), st('P9', '1825', ['S3'])]),
  I('F28', '날개', 'Wings', '翼', [st('P1', 'F7'), st('P4', 'F25', ['S1']), st('P9', '1936', ['S1'])]),
];

/** 들어온 레코드: 출처 기관이 보낸 그대로의 이름과 값. 대조는 이름(세 언어의 이름과 별칭)으로 항목을 찾는다. */
export type Incoming = { id: string; source: string; lang: Lang3; name: string; fields: { p: string; v: string }[]; create?: { label: Record<Lang3, string>; cls: string } };
export const INCOMING: Incoming[] = [
  { id: 'R-101', source: 'S3', lang: 'en', name: 'Han Kang', fields: [{ p: 'P5', v: '1970-11-27' }, { p: 'P11', v: 'International Booker Prize' }] },
  { id: 'R-102', source: 'S2', lang: 'ko', name: '김정식', fields: [{ p: 'P5', v: '1902-09-07' }, { p: 'P6', v: '1934-12-24' }] },
  { id: 'R-103', source: 'S1', lang: 'ja', name: '尹東柱', fields: [{ p: 'P6', v: '1945-02-16' }, { p: 'P8', v: '福岡' }] },
  { id: 'R-104', source: 'S3', lang: 'en', name: 'Yi Sang', fields: [{ p: 'P5', v: '1910-09-14' }] },
  { id: 'R-105', source: 'S1', lang: 'ko', name: '김해경', fields: [{ p: 'P10', v: '건축가' }] },
  { id: 'R-106', source: 'S2', lang: 'ko', name: '박서연', fields: [{ p: 'P10', v: '시인' }, { p: 'P5', v: '1988' }], create: { label: { ko: '박서연', en: 'Park Seo-yeon', ja: 'パク・ソヨン' }, cls: 'F1' } },
];

export const TEXT = {
  ko: {
    product: '문학 전거 허브', domain: '도서관·문학관 전거 데이터', badge: '데모, 예시 데이터', close: '닫기',
    purpose: '도서관과 문학관이 함께 쓰는 인물·작품 전거 데이터. 이름이 달리 적힌 레코드를 같은 인물로 묶고, 엇갈리는 값은 출처와 함께 남기고, 시대마다 다른 사실과 분류 체계를 질의합니다.',
    g_work: '작업', g_data: '데이터', nav_dash: '대시보드', nav_reconcile: '레코드 대조', nav_items: '항목', nav_query: '질의', nav_checks: '제약', nav_rdf: 'RDF', nav_history: '변경 기록',
    k_items: '항목', k_statements: '진술', k_sourced: '출처 있는 진술', k_breaks: '제약 위반', k_queue: '대조 대기',
    queue: '대조 대기열', breaks: '제약 위반', langs: '언어별 이름', conflicts: '값이 엇갈리는 사실', recent: '최근 변경', all: '전체 보기',
    by_label: '{lang} 이름', by_alias: '별칭', new_item: '새 항목', apply: '반영', applied: '반영됨', create: '항목 만들기',
    eff_ref: '기존 값에 출처 추가', eff_new: '새 사실', eff_conflict: '엇갈림 · 나란히 보관',
    rc_source: '출처', rc_record: '레코드', rc_match: '찾은 항목', rc_effect: '반영하면',
    labels: '이름', aliases: '별칭', asof: '시점', asof_all: '전체', rank: '순위', refs: '출처', quals: '한정자',
    rank_preferred: '우선', rank_normal: '보통', rank_deprecated: '폐기',
    q_start: '{v}부터', q_end: '{v}까지', q_point: '{v}', q_cal_gregorian: '양력', q_cal_lunar: '음력', q_reason_typo: '폐기 사유: 오타', q_reason_mapping: '폐기 사유: 매핑 오류', q_reason_superseded: '폐기 사유: 대체됨', q_work: '작품: {v}',
    deprecate_typo: '오타로 폐기', deprecate_mapping: '매핑 오류로 폐기', prefer: '우선으로', normal: '보통으로',
    infobox: '세 언어판 정보 상자', usedBy: '이 항목을 가리키는 진술', none: '없습니다.', notValid: '이 시점에는 맞지 않음',
    q_cls: '찾을 것', q_cls_work: '종류가', q_cls_occ: '직업이', q_sub: '하위 클래스까지', q_sub_off: '이 클래스만', q_results: '{n}건', q_compare: '하위 클래스 없이 {a}건 · 포함하면 {b}건', q_text: 'SPARQL', q_path: '분류 사슬',
    c_rule: '제약', c_item: '항목', c_detail: '내용', c_fix: '바로잡기', c_ok: '제약을 어기는 진술이 없습니다.', c_defined: '{prop}에 적힌 제약',
    ct_valueType: '값의 종류는 {cls}', ct_single: '값은 하나', ct_after: '{p}보다 뒤',
    d_valueType: '{v}의 종류는 {got}', d_single: '쓰이는 값 {n}개: {vals}', d_after: '{a} → {b}',
    rdf_note: '고른 항목을 Wikibase가 내보내는 모양의 RDF로. 진술마다 노드가 있어 순위·한정자·출처가 붙습니다.', rdf_hub: '허브에서 Wikibase 온톨로지 보기',
    h_empty: '아직 바꾼 것이 없습니다.', h_applied: '{rec} 반영: {item} ({n}건)', h_created: '{item} 만듦', h_rank: '{item}의 {prop} {v}: {rank}',
    onto: '온톨로지', o_reconcile: '이름·별칭(rdfs:label, skos:altLabel)', o_rank: '순위·폐기 사유(wikibase:rank)', o_qual: '한정자(pq:)', o_ref: '출처(prov:wasDerivedFrom)', o_sub: '상위 클래스 사슬(P2*)', o_constraint: '속성 제약',
    k_items_sub: '사람 {p} · 작품 {w}', k_sourced_sub: '출처 있음 {pct}%', by_source: '출처별 진술', src_n: '진술 {n}건', src_bad: '폐기·제약 위반 {n}', src_mixed: '다른 출처와 엇갈림 {n}',
    rc_empty: '대조할 레코드가 없습니다.', c_values: '값과 출처', c_defs: '속성에 적힌 제약', g_people: '사람', g_works: '작품', g_places: '장소', g_classes: '분류', prop: '속성', value: '값',
    best: '문서와 질의는 순위가 가장 높은 진술만 씁니다. 폐기한 진술도 출처와 사유와 함께 남습니다.', asof_y: '{y}년 기준',
    q_time: '시점이 있는 사실: 서울의 공식 이름', q_year: '{y}년',
    sample: '인물과 작품의 사실은 널리 알려진 것만 옮긴 작은 표본입니다. 출처 기관, 들어오는 레코드, 식별자는 데모용으로 지어낸 것입니다.',
  },
  en: {
    product: 'Literary authority hub', domain: 'Library and museum authority data', badge: 'Demo, sample data', close: 'Close',
    purpose: 'Authority data on writers and works shared by libraries and museums. Records that spell a name differently are matched to one person, conflicting values are kept with their sources, and facts that change over time and the class hierarchy can be queried.',
    g_work: 'Work', g_data: 'Data', nav_dash: 'Dashboard', nav_reconcile: 'Reconcile', nav_items: 'Items', nav_query: 'Query', nav_checks: 'Constraints', nav_rdf: 'RDF', nav_history: 'History',
    k_items: 'Items', k_statements: 'Statements', k_sourced: 'Sourced statements', k_breaks: 'Constraint violations', k_queue: 'To reconcile',
    queue: 'Reconciliation queue', breaks: 'Constraint violations', langs: 'Names by language', conflicts: 'Conflicting values', recent: 'Recent changes', all: 'See all',
    by_label: '{lang} name', by_alias: 'alias', new_item: 'new item', apply: 'Apply', applied: 'Applied', create: 'Create item',
    eff_ref: 'adds a source to an existing value', eff_new: 'new statement', eff_conflict: 'conflict · kept side by side',
    rc_source: 'Source', rc_record: 'Record', rc_match: 'Matched item', rc_effect: 'Applying it',
    labels: 'Labels', aliases: 'Aliases', asof: 'As of', asof_all: 'All', rank: 'Rank', refs: 'Sources', quals: 'Qualifiers',
    rank_preferred: 'preferred', rank_normal: 'normal', rank_deprecated: 'deprecated',
    q_start: 'from {v}', q_end: 'until {v}', q_point: '{v}', q_cal_gregorian: 'Gregorian', q_cal_lunar: 'lunar calendar', q_reason_typo: 'deprecated: typo', q_reason_mapping: 'deprecated: mapping error', q_reason_superseded: 'deprecated: superseded', q_work: 'for: {v}',
    deprecate_typo: 'Deprecate as typo', deprecate_mapping: 'Deprecate as mapping error', prefer: 'Make preferred', normal: 'Make normal',
    infobox: 'Infobox in three languages', usedBy: 'Statements pointing here', none: 'None.', notValid: 'not valid at this date',
    q_cls: 'Find', q_cls_work: 'works whose type is', q_cls_occ: 'people whose occupation is', q_sub: 'Include subclasses', q_sub_off: 'This class only', q_results: '{n} results', q_compare: '{a} without subclasses · {b} with them', q_text: 'SPARQL', q_path: 'Class chain',
    c_rule: 'Constraint', c_item: 'Item', c_detail: 'Detail', c_fix: 'Fix', c_ok: 'No statement breaks a constraint.', c_defined: 'Constraints on {prop}',
    ct_valueType: 'value must be a {cls}', ct_single: 'single value', ct_after: 'after {p}',
    d_valueType: '{v} is a {got}', d_single: '{n} values in use: {vals}', d_after: '{a} → {b}',
    rdf_note: 'The chosen item as RDF in the shape Wikibase exports. Each statement has its own node, carrying rank, qualifiers and sources.', rdf_hub: 'See the Wikibase ontology in the hub',
    h_empty: 'Nothing changed yet.', h_applied: 'Applied {rec}: {item} ({n})', h_created: 'Created {item}', h_rank: '{prop} of {item} {v}: {rank}',
    onto: 'Ontology', o_reconcile: 'labels and aliases (rdfs:label, skos:altLabel)', o_rank: 'rank and reason (wikibase:rank)', o_qual: 'qualifiers (pq:)', o_ref: 'sources (prov:wasDerivedFrom)', o_sub: 'subclass chain (P2*)', o_constraint: 'property constraints',
    k_items_sub: '{p} people · {w} works', k_sourced_sub: '{pct}% sourced', by_source: 'Statements by source', src_n: '{n} statements', src_bad: '{n} deprecated or violating', src_mixed: '{n} conflicting with another source',
    rc_empty: 'No records waiting.', c_values: 'Values and sources', c_defs: 'Constraints on properties', g_people: 'People', g_works: 'Works', g_places: 'Places', g_classes: 'Classes', prop: 'Property', value: 'Value',
    best: 'Articles and queries read only the best-ranked statements. A deprecated statement stays on record with its source and reason.', asof_y: 'as of {y}',
    q_time: 'Facts with a time: official name of Seoul', q_year: 'Year {y}',
    sample: 'The facts about writers and works are a small sample of well-known ones. The source institutions, incoming records and identifiers are made up for the demo.',
  },
} as const;
