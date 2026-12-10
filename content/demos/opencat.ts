// 공공데이터 목록 모으기 데모(OpenCat). 세 포털과 데이터셋은 지어낸 것이고, 맞추는 쪽의 용어는 실제 DCAT와 Dublin Core의 것이다.
export type Raw = Record<string, string>;
export type Portal = { id: string; name: { ko: string; en: string }; fields: Record<string, string>; date: 'iso' | 'dmy' | 'mdy'; themes: Record<string, string>; licences: Record<string, string>; records: Raw[] };
// 공통 주제(EU 데이터 주제 어휘의 이름을 따름)와 라이선스.
export const THEMES: Record<string, { ko: string; en: string }> = { TRAN: { ko: '교통', en: 'Transport' }, ENVI: { ko: '환경', en: 'Environment' }, HEAL: { ko: '보건', en: 'Health' }, EDUC: { ko: '교육', en: 'Education' } };
export const LICENCES: Record<string, string> = { 'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/' };
// 공통 프로파일의 칸과 그 용어.
export const TARGET: { key: string; term: string; required: boolean }[] = [
  { key: 'title', term: 'dct:title', required: true }, { key: 'description', term: 'dct:description', required: true }, { key: 'issued', term: 'dct:issued', required: false },
  { key: 'theme', term: 'dcat:theme', required: false }, { key: 'licence', term: 'dct:license', required: false }, { key: 'format', term: 'dct:format', required: false },
];
export const PORTALS: Portal[] = [
  { id: 'nordia', name: { ko: '노르디아 열린데이터', en: 'Nordia Open Data' }, date: 'iso',
    fields: { title: 'title', description: 'notes', issued: 'created', theme: 'category', licence: 'license_id', format: 'res_format' },
    themes: { transport: 'TRAN', environment: 'ENVI', health: 'HEAL' }, licences: { 'cc-by': 'CC-BY-4.0', 'cc-zero': 'CC0-1.0' },
    records: [
      { title: 'Bus stop locations', notes: 'All bus stops with coordinates.', created: '2025-03-14', category: 'transport', license_id: 'cc-by', res_format: 'CSV' },
      { title: 'Air quality, hourly', notes: 'PM10 and PM2.5 by station.', created: '2026-01-08', category: 'environment', license_id: 'cc-zero', res_format: 'JSON' },
      { title: 'Hospital waiting times', notes: 'Median wait by department.', created: '2025-11-30', category: 'health', license_id: 'cc-by', res_format: 'CSV' },
      { title: 'Cycle counters', notes: '', created: '2026-02-02', category: 'transport', license_id: 'cc-by', res_format: 'CSV' },
    ] },
  { id: 'meridia', name: { ko: '메리디아 정부 포털', en: 'Meridia Government Portal' }, date: 'dmy',
    fields: { title: 'titulo', description: 'descripcion', issued: 'fecha_publicacion', theme: 'tema', licence: 'licencia', format: 'formato' },
    themes: { Transporte: 'TRAN', 'Medio ambiente': 'ENVI', Educación: 'EDUC' }, licences: { 'Atribución 4.0': 'CC-BY-4.0' },
    records: [
      { titulo: 'Paradas de autobús', descripcion: 'Paradas con coordenadas.', fecha_publicacion: '02.09.2025', tema: 'Transporte', licencia: 'Atribución 4.0', formato: 'csv' },
      { titulo: 'Calidad del aire', descripcion: 'Mediciones diarias.', fecha_publicacion: '17.01.2026', tema: 'Medio ambiente', licencia: 'Atribución 4.0', formato: 'xlsx' },
      { titulo: 'Centros escolares', descripcion: 'Listado de centros.', fecha_publicacion: '31.06.2025', tema: 'Educación', licencia: 'Uso libre', formato: 'csv' },
    ] },
  { id: 'ostland', name: { ko: '오스트란트 통계청', en: 'Ostland Statistics Office' }, date: 'mdy',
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
    product: '공공데이터 목록 모으기', domain: '공공 데이터', badge: '데모, 가상 포털', close: '닫기',
    purpose: '나라마다 칸 이름과 날짜, 주제를 적는 방식이 다른 데이터 목록을 공통 용어에 맞춰 한곳에서 찾고, 맞추다 드러난 빈틈을 포털별로 보여 줍니다.',
    nav_search: '통합 검색', nav_portals: '포털과 매핑', nav_quality: '품질',
    q: '검색어', all: '전체', theme: '주제', licence: '라이선스', format: '형식', portal: '포털', issued: '공개일', title: '제목', results: '{n}건', none: '맞는 데이터셋이 없습니다.', unmapped: '맞추지 못함',
    k_datasets: '데이터셋', k_portals: '포털', k_findable: '주제로 찾을 수 있는 것', k_issues: '빈틈',
    mapping: '칸 매핑', theirs: '포털의 칸', ours: '공통 용어', sample: '원본 한 건', mapped: '맞춘 결과', on: '매핑 켬', off: '매핑 끔', offNote: '매핑을 끄면 이 포털의 데이터셋은 주제, 날짜, 라이선스로 찾을 수 없습니다.',
    i_level: '종류', i_what: '내용', i_dataset: '데이터셋', required: '필수 칸 없음', date: '날짜를 읽지 못함', themeMiss: '주제를 맞추지 못함', licenceMiss: '라이선스를 맞추지 못함',
    d_required: '{a}: 비어 있음', d_value: '"{a}"', ok: '빈틈이 없습니다.',
    note: '포털과 데이터셋은 지어낸 것입니다. 공통 용어는 실제 DCAT와 Dublin Core의 것입니다.',
  },
  en: {
    product: 'Open data catalogue harvester', domain: 'Public data', badge: 'Demo, fictional portals', close: 'Close',
    purpose: 'Dataset lists whose field names, dates and themes differ by country are matched to shared terms and searched in one place, and the gaps that matching exposes are shown per portal.',
    nav_search: 'Unified search', nav_portals: 'Portals and mapping', nav_quality: 'Quality',
    q: 'Search', all: 'All', theme: 'Theme', licence: 'Licence', format: 'Format', portal: 'Portal', issued: 'Issued', title: 'Title', results: '{n} datasets', none: 'No dataset matches.', unmapped: 'not matched',
    k_datasets: 'Datasets', k_portals: 'Portals', k_findable: 'Findable by theme', k_issues: 'Gaps',
    mapping: 'Field mapping', theirs: 'Portal field', ours: 'Shared term', sample: 'One raw record', mapped: 'After matching', on: 'Mapping on', off: 'Mapping off', offNote: 'With the mapping off, this portal\'s datasets cannot be found by theme, date or licence.',
    i_level: 'Kind', i_what: 'Detail', i_dataset: 'Dataset', required: 'Required field missing', date: 'Date not readable', themeMiss: 'Theme not matched', licenceMiss: 'Licence not matched',
    d_required: '{a} is empty', d_value: '"{a}"', ok: 'No gaps.',
    note: 'The portals and datasets are invented. The shared terms are the real DCAT and Dublin Core ones.',
  },
} as const;
