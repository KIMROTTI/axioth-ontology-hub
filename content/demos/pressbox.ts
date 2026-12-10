// 태그로 페이지가 만들어지는 스포츠 뉴스룸 데모(Pressbox). 리그, 팀, 선수, 경기, 기사는 모두 지어낸 것이다.
type L = { ko: string; en: string };
export type Entity = { id: string; kind: 'team' | 'player' | 'match'; name: L; team?: string; home?: string; away?: string; date?: string };
export const ENTITIES: Entity[] = [
  { id: 't-harbor', kind: 'team', name: { ko: '하버 유나이티드', en: 'Harbor United' } },
  { id: 't-ridge', kind: 'team', name: { ko: '리지 시티', en: 'Ridge City' } },
  { id: 't-vale', kind: 'team', name: { ko: '베일 로버스', en: 'Vale Rovers' } },
  { id: 'p-oh', kind: 'player', name: { ko: '오세린', en: 'Serin Oh' }, team: 't-harbor' },
  { id: 'p-marek', kind: 'player', name: { ko: '마렉 도브', en: 'Marek Dov' }, team: 't-harbor' },
  { id: 'p-lund', kind: 'player', name: { ko: '이다 룬드', en: 'Ida Lund' }, team: 't-ridge' },
  { id: 'p-santo', kind: 'player', name: { ko: '니코 산토', en: 'Nico Santo' }, team: 't-vale' },
  { id: 'm-1', kind: 'match', name: { ko: '하버 대 리지 (3라운드)', en: 'Harbor v Ridge (round 3)' }, home: 't-harbor', away: 't-ridge', date: '2026-12-05' },
  { id: 'm-2', kind: 'match', name: { ko: '베일 대 하버 (4라운드)', en: 'Vale v Harbor (round 4)' }, home: 't-vale', away: 't-harbor', date: '2026-12-12' },
];
export const ARTICLES: { id: string; title: L; date: string; tags: string[] }[] = [
  { id: 'a1', title: { ko: '오세린, 후반 두 골로 승부 뒤집어', en: 'Serin Oh turns the game with two late goals' }, date: '2026-12-05', tags: ['p-oh', 'm-1'] },
  { id: 'a2', title: { ko: '룬드 "수비 간격이 벌어졌다"', en: 'Lund: "We left gaps at the back"' }, date: '2026-12-06', tags: ['p-lund'] },
  { id: 'a3', title: { ko: '도브 무릎 부상, 2주 결장', en: 'Dov out for two weeks with knee injury' }, date: '2026-12-08', tags: ['p-marek'] },
  { id: 'a4', title: { ko: '4라운드 미리 보기: 베일의 홈 강세', en: 'Round 4 preview: Vale strong at home' }, date: '2026-12-10', tags: ['m-2'] },
  { id: 'a5', title: { ko: '산토, 이달의 선수 후보', en: 'Santo shortlisted for player of the month' }, date: '2026-12-11', tags: ['p-santo'] },
  { id: 'a6', title: { ko: '리그, 비디오 판독 규정 손본다', en: 'League to revise video review rules' }, date: '2026-12-11', tags: [] },
];
export const TEXT = {
  ko: {
    product: '태그로 만드는 뉴스룸', domain: '미디어', badge: '데모, 가상 리그', close: '닫기',
    purpose: '기자는 기사에 선수나 경기 태그만 답니다. 선수가 어느 팀 소속이고 경기에 어느 팀이 나왔는지는 모델이 알고 있어서, 팀 페이지와 경기 페이지에 기사가 저절로 모입니다.',
    nav_desk: '기사', nav_pages: '주제 페이지', nav_model: '모델',
    k_articles: '기사', k_tags: '단 태그', k_placed: '페이지에 실린 횟수', k_orphans: '어느 페이지에도 없는 기사',
    tags: '태그', addTag: '태그 달기', noTags: '태그 없음', title: '제목', date: '날짜', appearsOn: '실리는 페이지', direct: '직접', inferred: '관계로',
    team: '팀', player: '선수', match: '경기', squad: '선수단', fixtures: '경기', articles: '기사 {n}건', why: '실린 이유', tagged: '이 주제의 태그', viaPlayer: '{a} 태그, 소속 팀', viaMatch: '{a} 태그, 출전 팀', viaTeamPlayer: '{a} 태그', empty: '아직 모인 기사가 없습니다.',
    m_note: '모델에는 세 가지 종류와 세 가지 관계가 있습니다. 태그는 기사와 주제를 잇는 관계 하나입니다.', m_class: '종류', m_rel: '관계', m_from: '어디서', m_to: '어디로', m_count: '개수',
    r_playsFor: '소속', r_home: '홈 팀', r_away: '원정 팀', r_about: '다룸', article: '기사',
    note: '리그, 팀, 선수, 경기, 기사는 모두 지어낸 것입니다.',
  },
  en: {
    product: 'Tag-driven newsroom', domain: 'Media', badge: 'Demo, fictional league', close: 'Close',
    purpose: 'A reporter only tags a story with a player or a match. The model knows which team a player belongs to and which teams played, so team and match pages fill themselves.',
    nav_desk: 'Stories', nav_pages: 'Topic pages', nav_model: 'Model',
    k_articles: 'Stories', k_tags: 'Tags applied', k_placed: 'Placements on pages', k_orphans: 'Stories on no page',
    tags: 'Tags', addTag: 'Add a tag', noTags: 'No tags', title: 'Headline', date: 'Date', appearsOn: 'Appears on', direct: 'directly', inferred: 'by relation',
    team: 'Team', player: 'Player', match: 'Match', squad: 'Squad', fixtures: 'Matches', articles: '{n} stories', why: 'Why it is here', tagged: 'tagged with this topic', viaPlayer: 'tagged {a}, their team', viaMatch: 'tagged {a}, a team in it', viaTeamPlayer: 'tagged {a}', empty: 'No stories gathered yet.',
    m_note: 'The model has three kinds of thing and three relations. A tag is one more relation, from a story to a topic.', m_class: 'Kind', m_rel: 'Relation', m_from: 'From', m_to: 'To', m_count: 'Count',
    r_playsFor: 'plays for', r_home: 'home team', r_away: 'away team', r_about: 'about', article: 'Story',
    note: 'The league, teams, players, matches and stories are all invented.',
  },
} as const;
