// 공공데이터 통합 카탈로그 데모(OpenCat). 세 포털과 데이터셋은 지어낸 것이고, 맞추는 쪽의 용어(DCAT, Dublin Core, SKOS)와
// EU 데이터 주제·파일 형식 어휘의 식별자는 실제의 것이다.
export type Raw = Record<string, string>;
export type Lang = 'en' | 'es' | 'de';
export type Portal = { id: string; name: { ko: string; en: string }; lang: Lang; harvested: string; fields: Record<string, string>; date: 'iso' | 'dmy' | 'mdy'; themes: Record<string, string>; licences: Record<string, string>; records: Raw[] };
// 공통 주제: EU 데이터 주제 어휘(http://publications.europa.eu/resource/authority/data-theme/)의 코드와 이름.
export const THEMES: Record<string, { ko: string; en: string }> = { TRAN: { ko: '교통', en: 'Transport' }, ENVI: { ko: '환경', en: 'Environment' }, HEAL: { ko: '보건', en: 'Health' }, EDUC: { ko: '교육', en: 'Education' } };
export const THEME_URI = 'http://publications.europa.eu/resource/authority/data-theme/';
export const FILETYPE_URI = 'http://publications.europa.eu/resource/authority/file-type/';
export const LICENCES: Record<string, string> = { 'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/' };
/** 공통 프로파일의 칸, 그 용어, DCAT-AP에서의 무게(필수·권장). */
export const TARGET: { key: string; term: string; level: 'mandatory' | 'recommended' | 'optional' }[] = [
  { key: 'title', term: 'dct:title', level: 'mandatory' }, { key: 'description', term: 'dct:description', level: 'mandatory' },
  { key: 'theme', term: 'dcat:theme', level: 'recommended' }, { key: 'licence', term: 'dct:license', level: 'recommended' },
  { key: 'issued', term: 'dct:issued', level: 'optional' }, { key: 'format', term: 'dct:format', level: 'optional' },
];
/** 검색 개념(skos:Concept). 언어마다 이름(prefLabel)과 다른 이름(altLabel)이 있어, 어느 언어로 찾아도 같은 개념에 닿는다. */
export const CONCEPTS: { id: string; theme: string; pref: Record<'ko' | 'en' | 'es' | 'de', string>; alt: string[] }[] = [
  { id: 'bus-stop', theme: 'TRAN', pref: { ko: '버스 정류장', en: 'bus stop', es: 'parada de autobús', de: 'Haltestelle' }, alt: ['정류장', 'bus stops', 'paradas', 'Haltestellen'] },
  { id: 'cycling', theme: 'TRAN', pref: { ko: '자전거', en: 'cycling', es: 'bicicleta', de: 'Radverkehr' }, alt: ['cycle', 'bike', 'Fahrrad'] },
  { id: 'air-quality', theme: 'ENVI', pref: { ko: '대기질', en: 'air quality', es: 'calidad del aire', de: 'Luftqualität' }, alt: ['미세먼지', 'PM10', 'Luftmessnetz', 'Luft'] },
  { id: 'hospital', theme: 'HEAL', pref: { ko: '병원', en: 'hospital', es: 'hospital', de: 'Krankenhaus' }, alt: ['병상', 'Klinik'] },
  { id: 'school', theme: 'EDUC', pref: { ko: '학교', en: 'school', es: 'centro escolar', de: 'Schule' }, alt: ['학생', 'centros escolares', 'Schüler'] },
];
export const PORTALS: Portal[] = [
  { id: 'nordia', name: { ko: '노르디아 열린데이터', en: 'Nordia Open Data' }, lang: 'en', harvested: '2026-12-11 06:00', date: 'iso',
    fields: { title: 'title', description: 'notes', issued: 'created', theme: 'category', licence: 'license_id', format: 'res_format' },
    themes: { transport: 'TRAN', environment: 'ENVI', health: 'HEAL' }, licences: { 'cc-by': 'CC-BY-4.0', 'cc-zero': 'CC0-1.0' },
    records: [
      { title: 'Bus stop locations', notes: 'All bus stops with coordinates.', created: '2025-03-14', category: 'transport', license_id: 'cc-by', res_format: 'CSV' },
      { title: 'Air quality, hourly', notes: 'PM10 and PM2.5 by station.', created: '2026-01-08', category: 'environment', license_id: 'cc-zero', res_format: 'JSON' },
      { title: 'Hospital waiting times', notes: 'Median wait by department.', created: '2025-11-30', category: 'health', license_id: 'cc-by', res_format: 'CSV' },
      { title: 'Cycle counters', notes: '', created: '2026-02-02', category: 'transport', license_id: 'cc-by', res_format: 'CSV' },
    ] },
  { id: 'meridia', name: { ko: '메리디아 정부 포털', en: 'Meridia Government Portal' }, lang: 'es', harvested: '2026-12-11 06:05', date: 'dmy',
    fields: { title: 'titulo', description: 'descripcion', issued: 'fecha_publicacion', theme: 'tema', licence: 'licencia', format: 'formato' },
    themes: { Transporte: 'TRAN', 'Medio ambiente': 'ENVI', Educación: 'EDUC' }, licences: { 'Atribución 4.0': 'CC-BY-4.0' },
    records: [
      { titulo: 'Paradas de autobús', descripcion: 'Paradas con coordenadas.', fecha_publicacion: '02.09.2025', tema: 'Transporte', licencia: 'Atribución 4.0', formato: 'csv' },
      { titulo: 'Calidad del aire', descripcion: 'Mediciones diarias.', fecha_publicacion: '17.01.2026', tema: 'Medio ambiente', licencia: 'Atribución 4.0', formato: 'xlsx' },
      { titulo: 'Centros escolares', descripcion: 'Listado de centros.', fecha_publicacion: '31.06.2025', tema: 'Educación', licencia: 'Dominio público', formato: 'csv' },
    ] },
  { id: 'ostland', name: { ko: '오스트란트 통계청', en: 'Ostland Statistics Office' }, lang: 'de', harvested: '2026-12-11 06:10', date: 'mdy',
    fields: { title: 'Titel', description: 'Beschreibung', issued: 'Veröffentlicht', theme: 'Thema', licence: 'Lizenz', format: 'Dateityp' },
    themes: { Verkehr: 'TRAN', Gesundheit: 'HEAL', Bildung: 'EDUC' }, licences: { 'CC BY 4.0': 'CC-BY-4.0', 'CC0': 'CC0-1.0' },
    records: [
      { Titel: 'Haltestellen', Beschreibung: 'Haltestellen des Nahverkehrs.', Veröffentlicht: '06/21/2025', Thema: 'Verkehr', Lizenz: 'CC BY 4.0', Dateityp: 'CSV' },
      { Titel: 'Krankenhausbetten', Beschreibung: 'Betten je Region.', Veröffentlicht: '12/05/2025', Thema: 'Gesundheit', Lizenz: 'CC0', Dateityp: 'JSON' },
      { Titel: 'Schülerzahlen', Beschreibung: 'Schüler je Schule.', Veröffentlicht: '01/19/2026', Thema: 'Bildung', Lizenz: 'CC BY 4.0', Dateityp: 'CSV' },
      { Titel: 'Luftmessnetz', Beschreibung: 'Stationen und Werte.', Veröffentlicht: '02/11/2026', Thema: 'Umwelt', Lizenz: 'CC0', Dateityp: 'CSV' },
    ] },
];
export const TEXT = {
  ko: {
    product: '공공데이터 통합 카탈로그', domain: '공공 데이터', badge: '데모, 가상 포털', close: '닫기',
    purpose: '나라마다 칸 이름, 날짜, 주제, 라이선스를 다르게 적는 세 포털의 목록을 DCAT로 모아, 어느 언어로 찾아도 같은 데이터셋이 나오고 DCAT-AP에 어긋난 곳은 대응표를 고쳐 바로 맞춥니다.',
    nav_dash: '대시보드', nav_search: '통합 검색', nav_portals: '포털 매핑', nav_quality: 'DCAT-AP 검사', nav_export: 'DCAT 내보내기',
    k_datasets: '수집한 데이터셋', k_conform: 'DCAT-AP 적합', k_findable: '주제로 찾을 수 있음', k_issues: '열린 문제', k_sub_portals: '포털 {n}곳',
    harvest: '포털별 수집', h_portal: '포털', h_records: '레코드', h_fields: '맞춘 칸', h_score: '적합도', h_issues: '문제', h_last: '마지막 수집', h_lang: '언어',
    by_theme: '주제별 데이터셋', unthemed: '주제 없음', open_issues: '열린 문제', all: '전체 보기',
    q: '아무 언어로 찾기', q_try: '예:', concept: '찾은 개념', c_labels: '언어별 이름', c_alt: '다른 이름', theme: '주제', licence: '라이선스', format: '형식', portal: '포털', issued: '공개일', title: '제목', results: '{n}건', none: '맞는 데이터셋이 없습니다.', unmapped: '맞추지 못함', any: '전체', text_hit: '낱말 검색 {a}건 → 개념 검색 {b}건',
    mapping: '칸 매핑', theirs: '포털의 칸', ours: 'DCAT 용어', level: 'DCAT-AP', sample: '원본 한 건', mapped: '맞춘 값', values: '값 대응표', v_theirs: '포털의 값', v_ours: '공통 값',
    lv_mandatory: '필수', lv_recommended: '권장', lv_optional: '선택',
    i_kind: '문제', i_dataset: '데이터셋', i_value: '원본 값', i_fix: '조치',
    required: '필수 칸이 비어 있음', date: '날짜가 달력에 없음', themeMiss: '주제를 맞추지 못함', licenceMiss: '라이선스를 맞추지 못함',
    fix_map: '대응 추가', fix_pick: '고르기…', fix_report: '포털에 정정 요청', reported: '요청함', fixed: '해결됨', ok: '열린 문제가 없습니다.',
    log: '처리 기록', log_map: '{portal}: "{v}" → {to} 대응 추가', log_report: '{portal}: {ds} 정정 요청',
    ex_note: 'DCAT-AP 모양의 Turtle. 주제와 형식은 EU 어휘의 식별자, 라이선스는 라이선스 주소로 바뀌어 다른 카탈로그가 그대로 읽습니다.', ex_hub: '허브에서 DCAT 보기',
    onto_dcat: 'DCAT·Dublin Core', onto_skos: 'skos:prefLabel · altLabel', onto_shacl: 'DCAT-AP 제약', onto_vocab: 'skos:exactMatch',
    note: '포털과 데이터셋은 지어낸 것입니다. 용어와 EU 어휘의 식별자는 실제 DCAT, Dublin Core, SKOS의 것입니다.',
  },
  en: {
    product: 'Open data catalogue', domain: 'Public data', badge: 'Demo, fictional portals', close: 'Close',
    purpose: 'Three portals that write field names, dates, themes and licences their own way are harvested into DCAT, so a search in any language finds the same datasets, and whatever breaks DCAT-AP is fixed by extending the value mappings.',
    nav_dash: 'Dashboard', nav_search: 'Search', nav_portals: 'Portal mapping', nav_quality: 'DCAT-AP checks', nav_export: 'DCAT export',
    k_datasets: 'Datasets harvested', k_conform: 'DCAT-AP conformant', k_findable: 'Findable by theme', k_issues: 'Open issues', k_sub_portals: 'from {n} portals',
    harvest: 'Harvest by portal', h_portal: 'Portal', h_records: 'Records', h_fields: 'Fields mapped', h_score: 'Conformance', h_issues: 'Issues', h_last: 'Last harvest', h_lang: 'Language',
    by_theme: 'Datasets by theme', unthemed: 'No theme', open_issues: 'Open issues', all: 'See all',
    q: 'Search in any language', q_try: 'Try:', concept: 'Concept found', c_labels: 'Labels by language', c_alt: 'Other labels', theme: 'Theme', licence: 'Licence', format: 'Format', portal: 'Portal', issued: 'Issued', title: 'Title', results: '{n} datasets', none: 'No dataset matches.', unmapped: 'not matched', any: 'All', text_hit: 'word search {a} → concept search {b}',
    mapping: 'Field mapping', theirs: 'Portal field', ours: 'DCAT term', level: 'DCAT-AP', sample: 'One raw record', mapped: 'Mapped value', values: 'Value mappings', v_theirs: 'Portal value', v_ours: 'Shared value',
    lv_mandatory: 'mandatory', lv_recommended: 'recommended', lv_optional: 'optional',
    i_kind: 'Issue', i_dataset: 'Dataset', i_value: 'Raw value', i_fix: 'Action',
    required: 'Mandatory field empty', date: 'Date not on the calendar', themeMiss: 'Theme not matched', licenceMiss: 'Licence not matched',
    fix_map: 'Add mapping', fix_pick: 'Choose…', fix_report: 'Ask the portal to fix', reported: 'Requested', fixed: 'Resolved', ok: 'No open issues.',
    log: 'Activity', log_map: '{portal}: "{v}" → {to} mapped', log_report: '{portal}: fix requested for {ds}',
    ex_note: 'Turtle in the DCAT-AP shape. Themes and formats become EU vocabulary identifiers and licences become licence URIs, so another catalogue reads it as is.', ex_hub: 'See DCAT in the hub',
    onto_dcat: 'DCAT · Dublin Core', onto_skos: 'skos:prefLabel · altLabel', onto_shacl: 'DCAT-AP constraints', onto_vocab: 'skos:exactMatch',
    note: 'The portals and datasets are invented. The terms and EU vocabulary identifiers are the real DCAT, Dublin Core and SKOS ones.',
  },
} as const;
