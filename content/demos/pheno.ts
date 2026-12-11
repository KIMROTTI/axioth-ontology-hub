// 표현형 매칭 데모(Phenomatch). 용어와 상하 관계는 실제 HPO이고(처음엔 content/sim/hpo-excerpt.json, 그 밖은 허브 데이터베이스), 환자와 참조 프로필은 지어낸 것이다. 진단 근거가 아니다.
export const PATIENTS = [
  { id: 'P-014', age: 7, terms: ['HP:0001238', 'HP:0004095', 'HP:0002315'] },
  { id: 'P-022', age: 3, terms: ['HP:0001250', 'HP:0002015', 'HP:0012757'] },
  { id: 'P-031', age: 12, terms: ['HP:0001500', 'HP:0001283', 'HP:0012373'] },
];
export const PROFILES = [
  { id: 'R-01', name: { ko: '손가락·머리 형태 프로필', en: 'Finger and head morphology profile' }, terms: ['HP:0001167', 'HP:0001172', 'HP:0000234'] },
  { id: 'R-02', name: { ko: '신경 기능 프로필', en: 'Nervous system function profile' }, terms: ['HP:0001250', 'HP:0001298', 'HP:0001311'] },
  { id: 'R-03', name: { ko: '신경 형태 프로필', en: 'Nervous system morphology profile' }, terms: ['HP:0012447', 'HP:0002011', 'HP:0002015'] },
  { id: 'R-04', name: { ko: '눈·비뇨기 프로필', en: 'Eye and urinary profile' }, terms: ['HP:0012372', 'HP:0000079'] },
];
export const TEXT = {
  ko: {
    product: '표현형 매칭', domain: '의료', badge: '데모, 가상 환자', close: '닫기',
    purpose: '환자의 증상을 표준 용어로 적어 두면, 말이 똑같지 않아도 상위 개념으로 이어지는 참조 프로필을 찾아 순위를 매깁니다.',
    nav_match: '매칭', nav_profiles: '참조 프로필', nav_terms: '용어',
    patients: '환자', age: '{n}세', phenotypes: '적힌 증상', add: '증상 더하기', search: '용어 이름이나 번호', remove: '빼기',
    ranking: '참조 프로필 순위', exact: '같은 용어', onto: '상하 관계로', score: '점수', why: '왜 이어지나', patientTerm: '환자의 증상', profileTerm: '프로필의 용어', common: '함께 속한 상위 용어', none: '이어지지 않음', same: '같은 용어',
    k_exact: '같은 용어로 후보를 찾은 환자', k_onto: 'HPO 상하 관계로 찾은 환자', k_terms: 'HPO 용어', hits: '{n}개 프로필이 걸림',
    terms_note: '실제 HPO 용어 {n}개와 그 상하 관계를 허브 데이터베이스에서 읽습니다. 번호를 누르면 HPO 사이트가 열립니다.', loading: '{t}의 상위 용어를 불러오는 중…', children: '하위 용어', parents: '상위 용어', top: '맨 위로', hub: '허브에서 HPO 보기',
    nav_clinic: '진료 대기', k_waiting: '검토 대기 환자', queue: '오늘 검토할 환자', c_exact: '같은 용어로 찾은 첫 후보', c_onto: 'HPO 상하 관계로 찾은 첫 후보', c_status: '상태', c_nothing: '찾지 못함', st_wait: '검토 대기', st_done: '검토함', mark: '검토 완료',
    vias: '매칭을 이어 준 상위 용어', depth: '깊이 {n}', o_isa: 'HPO is_a 사슬', o_lca: '가장 구체적인 공통 상위 용어',
    sample: '환자와 참조 프로필은 지어낸 것이며 실제 질환의 정의가 아닙니다. 점수는 두 용어가 함께 속한 가장 구체적인 상위 용어의 깊이로 계산한 간단한 값입니다. 진단에 쓸 수 없습니다.',
  },
  en: {
    product: 'Phenotype matching', domain: 'Healthcare', badge: 'Demo, fictional patients', close: 'Close',
    purpose: 'Record a patient\'s findings as standard terms, and reference profiles are ranked by how they connect through broader terms, even when the words are not the same.',
    nav_match: 'Matching', nav_profiles: 'Reference profiles', nav_terms: 'Terms',
    patients: 'Patients', age: 'age {n}', phenotypes: 'Recorded findings', add: 'Add a finding', search: 'Term name or number', remove: 'Remove',
    ranking: 'Reference profiles, ranked', exact: 'Same term', onto: 'Through the hierarchy', score: 'Score', why: 'Why they connect', patientTerm: 'Patient finding', profileTerm: 'Profile term', common: 'Shared broader term', none: 'no connection', same: 'same term',
    k_exact: 'Patients matched by identical terms', k_onto: 'Patients matched through HPO', k_terms: 'HPO terms', hits: '{n} profiles found',
    terms_note: 'All {n} real HPO terms and their hierarchy, read from the hub\'s database. A number opens the HPO site.', loading: 'Loading the broader terms of {t}…', children: 'Narrower terms', parents: 'Broader terms', top: 'To the top', hub: 'See HPO in the hub',
    nav_clinic: 'Clinic queue', k_waiting: 'Patients to review', queue: 'Patients to review today', c_exact: 'First candidate by identical terms', c_onto: 'First candidate through the HPO hierarchy', c_status: 'Status', c_nothing: 'none found', st_wait: 'to review', st_done: 'reviewed', mark: 'Mark reviewed',
    vias: 'Broader terms that made the matches', depth: 'depth {n}', o_isa: 'HPO is_a chain', o_lca: 'most specific shared ancestor',
    sample: 'The patients and reference profiles are invented and are not definitions of real diseases. The score is a simple value from the depth of the most specific broader term two terms share. It cannot be used for diagnosis.',
  },
} as const;
