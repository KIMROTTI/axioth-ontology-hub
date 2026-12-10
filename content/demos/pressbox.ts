// 태그로 페이지가 만들어지는 스포츠 뉴스룸 데모(Pressbox).
// 종류와 관계의 이름은 허브가 수집한 BBC 온톨로지의 것이다: Sport Ontology(sport:), Creative Work Ontology(cwork:), Core Concepts(core:). 모두 CC BY 4.0.
// 리그, 팀, 선수, 경기, 기사는 모두 지어낸 것이다.
type L = { ko: string; en: string };
export type Kind = 'league' | 'round' | 'match' | 'team' | 'player';
export type Entity = { id: string; kind: Kind; name: L; team?: string; league?: string; round?: string; home?: string; away?: string; date?: string; score?: string; color?: string };
/** 종류마다 쓰는 온톨로지의 클래스. */
export const CLASS: Record<Kind, string> = { league: 'sport:LeagueCompetition', round: 'sport:Round', match: 'sport:Match', team: 'sport:CompetitiveSportingOrganisation', player: 'sport:Person' };
export const ENTITIES: Entity[] = [
  { id: 'coast-league', kind: 'league', name: { ko: '코스트 리그', en: 'Coast League' } },
  { id: 'round-3', kind: 'round', name: { ko: '3라운드', en: 'Round 3' }, league: 'coast-league' },
  { id: 'round-4', kind: 'round', name: { ko: '4라운드', en: 'Round 4' }, league: 'coast-league' },
  { id: 'harbor', kind: 'team', name: { ko: '하버 유나이티드', en: 'Harbor United' }, league: 'coast-league', color: '#0f4c81' },
  { id: 'ridge', kind: 'team', name: { ko: '리지 시티', en: 'Ridge City' }, league: 'coast-league', color: '#7a1f2b' },
  { id: 'vale', kind: 'team', name: { ko: '베일 로버스', en: 'Vale Rovers' }, league: 'coast-league', color: '#1f6f43' },
  { id: 'dune', kind: 'team', name: { ko: '듄 애슬레틱', en: 'Dune Athletic' }, league: 'coast-league', color: '#a35c00' },
  { id: 'harbor-ridge', kind: 'match', name: { ko: '하버 대 리지', en: 'Harbor v Ridge' }, round: 'round-3', home: 'harbor', away: 'ridge', date: '2026-12-05', score: '2-1' },
  { id: 'vale-harbor', kind: 'match', name: { ko: '베일 대 하버', en: 'Vale v Harbor' }, round: 'round-4', home: 'vale', away: 'harbor', date: '2026-12-12' },
  { id: 'ridge-dune', kind: 'match', name: { ko: '리지 대 듄', en: 'Ridge v Dune' }, round: 'round-4', home: 'ridge', away: 'dune', date: '2026-12-13' },
  { id: 'oh', kind: 'player', name: { ko: '오세린', en: 'Serin Oh' }, team: 'harbor' },
  { id: 'dov', kind: 'player', name: { ko: '마렉 도브', en: 'Marek Dov' }, team: 'harbor' },
  { id: 'lund', kind: 'player', name: { ko: '이다 룬드', en: 'Ida Lund' }, team: 'ridge' },
  { id: 'santo', kind: 'player', name: { ko: '니코 산토', en: 'Nico Santo' }, team: 'vale' },
  { id: 'ito', kind: 'player', name: { ko: '켄 이토', en: 'Ken Ito' }, team: 'dune' },
];
export type Tag = { id: string; as: 'about' | 'mentions' };
export const ARTICLES: { id: string; title: L; body: L; date: string; tags: Tag[] }[] = [
  { id: 'a1', date: '2026-12-05', tags: [{ id: 'oh', as: 'about' }, { id: 'harbor-ridge', as: 'mentions' }],
    title: { ko: '오세린, 후반 두 골로 승부 뒤집어', en: 'Serin Oh turns the game with two late goals' },
    body: { ko: '오세린이 후반에만 두 골을 넣었다. 이다 룬드가 지키던 리지 시티의 수비는 70분 이후 무너졌다.', en: 'Serin Oh scored twice after the break. The Ridge City defence led by Ida Lund gave way after the 70th minute.' } },
  { id: 'a2', date: '2026-12-06', tags: [{ id: 'lund', as: 'about' }],
    title: { ko: '룬드 "수비 간격이 벌어졌다"', en: 'Lund: "We left gaps at the back"' },
    body: { ko: '이다 룬드는 경기 뒤 수비 간격을 패인으로 꼽았다. 다음 상대는 듄 애슬레틱이다.', en: 'Ida Lund blamed the spacing in defence. Dune Athletic are next.' } },
  { id: 'a3', date: '2026-12-08', tags: [{ id: 'dov', as: 'about' }],
    title: { ko: '도브 무릎 부상, 2주 결장', en: 'Dov out for two weeks with knee injury' },
    body: { ko: '마렉 도브가 훈련 중 무릎을 다쳤다. 하버 유나이티드는 베일 로버스 원정을 그 없이 치른다.', en: 'Marek Dov hurt his knee in training. Harbor United travel to Vale Rovers without him.' } },
  { id: 'a4', date: '2026-12-10', tags: [{ id: 'vale-harbor', as: 'about' }],
    title: { ko: '4라운드 미리 보기: 베일의 홈 강세', en: 'Round 4 preview: Vale strong at home' },
    body: { ko: '베일 로버스는 이번 시즌 홈에서 지지 않았다. 니코 산토가 공격을 이끈다.', en: 'Vale Rovers are unbeaten at home this season. Nico Santo leads the attack.' } },
  { id: 'a5', date: '2026-12-11', tags: [{ id: 'santo', as: 'about' }],
    title: { ko: '산토, 이달의 선수 후보', en: 'Santo shortlisted for player of the month' },
    body: { ko: '니코 산토가 이달의 선수 후보에 올랐다. 오세린도 함께 이름을 올렸다.', en: 'Nico Santo is on the shortlist for player of the month, alongside Serin Oh.' } },
  { id: 'a6', date: '2026-12-11', tags: [],
    title: { ko: '리그, 비디오 판독 규정 손본다', en: 'League to revise video review rules' },
    body: { ko: '코스트 리그가 다음 시즌부터 비디오 판독 절차를 줄이기로 했다.', en: 'Coast League will shorten its video review procedure from next season.' } },
  { id: 'a7', date: '2026-12-12', tags: [],
    title: { ko: '이토 복귀, 듄 공격에 숨통', en: 'Ito returns to give Dune an outlet' },
    body: { ko: '켄 이토가 부상에서 돌아왔다. 듄 애슬레틱은 리지 시티 원정에서 그를 선발로 쓸 전망이다.', en: 'Ken Ito is back from injury. Dune Athletic are expected to start him away at Ridge City.' } },
];
export const TEXT = {
  ko: {
    product: '태그로 만드는 뉴스룸', domain: '미디어', badge: '데모, 가상 리그', close: '닫기',
    purpose: '기자는 기사에 선수나 경기 태그만 답니다. 선수가 어느 팀 소속이고 경기에 어느 팀이 나왔는지는 모델이 알고 있어서, 팀 페이지와 경기 페이지에 기사가 저절로 모입니다.',
    g_desk: '편집', g_site: '사이트', g_model: '모형', nav_desk: '기사 데스크', nav_pages: '주제 페이지', nav_coverage: '커버리지', nav_model: '온톨로지',
    k_articles: '기사', k_tags: '단 태그', k_placed: '페이지에 실린 횟수', k_orphans: '어느 페이지에도 없는 기사',
    stories: '기사 목록', tags: '태그', about: '주제', mentions: '언급', noTags: '태그 없음', suggested: '본문에서 찾은 이름', addAbout: '주제로', addMention: '언급으로', remove: '빼기', none: '없습니다.',
    placements: '이 기사가 실리는 페이지', page: '페이지', why: '이유', direct: '태그', inferred: '관계로',
    kind_league: '리그', kind_round: '라운드', kind_match: '경기', kind_team: '팀', kind_player: '선수',
    latest: '최신 기사', fixtures: '경기', squad: '선수단', table: '참가 팀', upcoming: '예정', empty: '아직 모인 기사가 없습니다.', preview: '독자가 보는 페이지', viaTag: '{a} 태그',
    cov_note: '주제마다 태그로 직접 실린 기사와 관계로 따라 실린 기사의 수입니다. 0인 곳은 기사가 비어 있는 페이지입니다.', cov_direct: '태그로', cov_inferred: '관계로', cov_total: '합계', cov_gap: '비어 있음',
    m_note: '종류와 관계의 이름은 BBC가 공개한 온톨로지 그대로입니다. 태그가 붙으면 아래 관계를 따라 페이지가 정해집니다. 여기서는 같은 규칙을 브라우저에서 바로 계산합니다.',
    m_class: '클래스', m_prop: '속성', m_from: '어디서', m_to: '어디로', m_count: '개수', m_rules: '기사가 실리는 규칙', m_hub: '허브에서 보기',
    rule_1: '기사 cwork:about 또는 cwork:mentions 주제 → 그 주제의 페이지', rule_2: '주제가 선수 → sport:hasCompetedFor 팀의 페이지', rule_3: '주제가 경기 → sport:homeCompetitor, sport:awayCompetitor 팀의 페이지', rule_4: '주제가 경기 → sport:isMatchOf 라운드 → sport:isRoundOf 리그의 페이지', rule_5: '팀 → sport:competesIn 리그의 페이지',
    note: '리그, 팀, 선수, 경기, 기사는 모두 지어낸 것입니다.',
  },
  en: {
    product: 'Tag-driven newsroom', domain: 'Media', badge: 'Demo, fictional league', close: 'Close',
    purpose: 'A reporter only tags a story with a player or a match. The model knows which team a player belongs to and which teams played, so team and match pages fill themselves.',
    g_desk: 'Editorial', g_site: 'Site', g_model: 'Model', nav_desk: 'Story desk', nav_pages: 'Topic pages', nav_coverage: 'Coverage', nav_model: 'Ontology',
    k_articles: 'Stories', k_tags: 'Tags applied', k_placed: 'Placements on pages', k_orphans: 'Stories on no page',
    stories: 'Stories', tags: 'Tags', about: 'About', mentions: 'Mentions', noTags: 'No tags', suggested: 'Names found in the text', addAbout: 'as about', addMention: 'as mention', remove: 'Remove', none: 'None.',
    placements: 'Pages this story appears on', page: 'Page', why: 'Why', direct: 'tag', inferred: 'by relation',
    kind_league: 'League', kind_round: 'Round', kind_match: 'Match', kind_team: 'Team', kind_player: 'Player',
    latest: 'Latest stories', fixtures: 'Matches', squad: 'Squad', table: 'Teams', upcoming: 'upcoming', empty: 'No stories gathered yet.', preview: 'The page readers see', viaTag: 'tagged {a}',
    cov_note: 'For each topic, the stories placed by a tag and the stories that followed a relation. A zero is a page with no stories.', cov_direct: 'By tag', cov_inferred: 'By relation', cov_total: 'Total', cov_gap: 'empty',
    m_note: 'The kinds and relations are named as in the ontologies the BBC publishes. When a tag is added, a page is chosen by following the relations below. Here the same rules are computed directly in the browser.',
    m_class: 'Class', m_prop: 'Property', m_from: 'From', m_to: 'To', m_count: 'Count', m_rules: 'Rules that place a story', m_hub: 'See in the hub',
    rule_1: 'story cwork:about or cwork:mentions a topic → that topic\'s page', rule_2: 'topic is a player → the page of the team they sport:hasCompetedFor', rule_3: 'topic is a match → the pages of its sport:homeCompetitor and sport:awayCompetitor', rule_4: 'topic is a match → its sport:isMatchOf round → the sport:isRoundOf league\'s page', rule_5: 'team → the page of the league it sport:competesIn',
    note: 'The league, teams, players, matches and stories are all invented.',
  },
} as const;
