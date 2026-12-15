// "왜 온톨로지인가"와 "소개" 화면의 글. 네 언어를 모두 쓴다.
// 인라인 표기: `코드`, [링크 글](/경로). '/'로 시작하는 경로에는 화면에서 언어 경로가 붙는다.
// 수치를 인용할 때는 refs에 원문을 함께 싣고, 측정 조건(모델, 분야, 비교 대상)을 본문에 적는다.
import type { Locale } from '../src/lib/locales';
import { MCP_PAGE } from './pages-mcp';
import type { McpFigName } from '../src/components/McpFigure';

export type PageBlock =
  | { h: string; id?: string }
  | { h3: string; id?: string }
  | { p: string }
  | { ul: string[] }
  | { key: string }
  | { note: string }
  | { table: { head: string[]; rows: string[][] } }
  | { go: { href: string; title: string; note: string }[] }
  | { refs: { title: string; by: string; year: number; url: string }[] }
  | { figures: true }
  | { sources: true }
  | { art: ArtName }
  | { qa: { title: string; items: { q: string; a: string }[] } }
  | { code: string; lab?: string; copy?: boolean }
  // 같은 자리에 갈아 끼우는 내용(클라이언트별 설정 등). group이 같은 탭은 고른 것을 함께 기억한다.
  | { tabs: { group: string; items: { id: string; label: string; blocks: PageBlock[] }[] } }
  | { fig: FigName };

// 블로그 글의 그림(src/components/BlogFigure.tsx)
export type FigName = 'r2rml-modes' | 'r2rml-cdc' | 'r2rml-choose' | McpFigName;

export type ArtName = 'meaning' | 'mapping' | 'subclass' | 'vector' | 'bench' | 'pipeline' | 'quadrant';

// seoTitle: 검색 결과와 공유 카드에 쓰는 제목(h1은 title). published/updated: 구조화 데이터의 작성·수정일.
export type Page = { title: string; seoTitle?: string; lede: string; description: string; published?: string; updated?: string; keywords?: string[]; blocks: PageBlock[] };

export const PAGE_NAV: Record<Locale, { why: string; about: string }> = {
  en: { why: 'Why ontology', about: 'About' },
  'zh-Hans': { why: '为什么用本体', about: '关于' },
  ja: { why: 'なぜオントロジーか', about: 'このサイトについて' },
  ko: { why: '왜 온톨로지인가', about: '소개' },
};

const REFS = [
  { title: "A Benchmark to Understand the Role of Knowledge Graphs on Large Language Model's Accuracy for Question Answering on Enterprise SQL Databases", by: 'Juan Sequeda, Dean Allemang, Bryon Jacob', year: 2023, url: 'https://doi.org/10.48550/arxiv.2311.07509' },
  { title: 'Increasing the LLM Accuracy for Question Answering: Ontologies to the Rescue!', by: 'Dean Allemang, Juan Sequeda', year: 2024, url: 'https://doi.org/10.48550/arxiv.2405.11706' },
  { title: 'From Local to Global: A Graph RAG Approach to Query-Focused Summarization', by: 'Darren Edge et al.', year: 2024, url: 'https://doi.org/10.48550/arxiv.2404.16130' },
];

// ───────────────────────── 왜 온톨로지인가 ─────────────────────────

const WHY_KO: Page = {
  title: '왜 온톨로지인가',
  lede: '"RDB로 조인하면 되지 않나?" "벡터 DB나 더 좋은 모델이면 되지 않나?" 둘 다 맞을 때가 많습니다. 이 글은 언제 맞고 언제 모자라는지 나눠서 설명합니다.',
  seoTitle: '왜 온톨로지인가: RDB 조인, 벡터 DB, LLM과 무엇이 다른가',
  description: 'RDB 조인이나 벡터 검색, 더 큰 LLM이면 충분하지 않을까? 온톨로지가 필요한 경우와 필요 없는 경우를 그림과 벤치마크(GPT-4 정답률 16.7% → 54.2%)로 설명합니다.',
  published: '2026-12-01',
  updated: '2026-12-03',
  keywords: ['온톨로지', '지식 그래프', 'RDB', '벡터 DB', 'RAG', 'GraphRAG', 'LLM 정확도', '시맨틱 레이어'],
  blocks: [
    { key: '한 줄로: 온톨로지는 데이터의 뜻을 데이터 옆에 기계가 읽을 수 있게 적어 두는 방법입니다. 데이터를 만든 사람과 쓰는 사람이 다를 때, 그리고 답이 맞는지 확인해야 할 때 값을 합니다.' },
    { qa: { title: '짧은 답', items: [
      { q: 'RDB로 조인하면 되지 않나요?', a: '출처가 하나이고 한 팀이 스키마를 잘 안다면 RDB로 충분합니다. 출처가 여럿이 되면 어떤 열들이 같은 대상을 가리키는지가 스키마 밖(사람의 머릿속, 매핑 코드)에 있어 비용이 커집니다. 온톨로지는 그 뜻을 IRI와 subClassOf 같은 관계로 데이터 옆에 적어, 매핑 수를 줄이고 상위 개념으로 묻는 질의를 추론으로 풀게 합니다.' },
      { q: '벡터 DB나 더 좋은 LLM이면 되지 않나요?', a: '비슷한 문서를 찾고 요약하는 데는 벡터 검색이 싸고 좋습니다. 하지만 개수 세기, 빠짐없는 목록, 여러 단계의 관계, 부정, 정확한 식별자를 묻는 질문은 비슷한 글 찾기로 풀리지 않습니다. 더 큰 모델도 우리 데이터를 모르고 답의 근거를 보여 주지 못합니다. 실무에서는 벡터 검색, 온톨로지, 언어 모델을 함께 씁니다.' },
      { q: '온톨로지를 쓰면 LLM의 답이 얼마나 정확해지나요?', a: 'Sequeda 외(2023)의 벤치마크에서 GPT-4의 정답률은 SQL 스키마만 줬을 때 16.7%, 온톨로지로 기술한 지식 그래프에서는 54.2%였고, 온톨로지로 질의를 점검하고 고치게 하자 72.6%였습니다(Allemang, Sequeda 2024). 한 분야, 한 모델의 결과이고 저자가 관련 제품 회사 소속이므로, 정확한 배율보다 방향을 보여 주는 근거로 읽어야 합니다.' },
      { q: '온톨로지가 필요 없는 경우는 언제인가요?', a: '데이터 출처가 하나이고 만든 팀만 쓰는 경우, 관련 문서를 찾는 정도의 질문인 경우, 답이 조금 틀려도 비용이 작은 경우, 용어의 뜻을 맞출 상대가 없는 경우에는 필요 없습니다.' },
    ] } },

    { h: '"RDB로 조인하면 되지 않나?"', id: 'rdb' },
    { p: '맞습니다. 한 팀이 한 시스템을 만들고 그 팀이 스키마를 잘 안다면 RDB가 더 빠르고 싸고 익숙합니다. 온톨로지가 저장소나 조인을 대신하는 것도 아닙니다.' },
    { p: '문제는 조인의 전제입니다. 조인은 두 열이 같은 것을 가리킨다는 사실을 이미 알 때만 쓸 수 있습니다. 그런데 그 사실은 스키마에 적혀 있지 않습니다. 개발자의 머릿속, 위키 문서, 매핑 코드에 흩어져 있습니다. 출처가 하나일 때는 괜찮지만, 둘, 열, 백 개가 되면 이 숨은 지식이 비용의 대부분이 됩니다.' },
    { art: 'meaning' },
    { art: 'mapping' },
    { table: { head: ['하고 싶은 일', 'RDB에서는', '온톨로지가 있으면'], rows: [
      ['A 시스템의 `customer_id`와 B 시스템의 `client_no`가 같은 사람인지 알기', '매핑 코드에 적고, 쓰는 곳마다 다시 짠다', '같은 IRI를 쓰거나 `owl:sameAs`로 데이터에 적는다'],
      ['"심장질환" 환자를 모두 찾기 (심근경색은 심장질환의 한 종류)', '하위 코드 목록을 쿼리나 별도 테이블에서 직접 관리한다', '`rdfs:subClassOf`를 따라 추론기가 찾는다'],
      ['새 데이터 출처 붙이기', '스키마 변경과 마이그레이션', '기존 데이터는 그대로 두고 트리플과 매핑을 더한다'],
      ['다른 기관과 같은 뜻으로 데이터 주고받기', '문서와 합의서로 맞춘다', '공개 온톨로지의 같은 IRI를 함께 쓴다'],
    ] } },
    { art: 'subclass' },
    { p: '차이는 저장 방식이 아니라 뜻이 어디에 있느냐입니다. 실제로 많은 시스템은 데이터를 RDB에 둔 채 그 위에 온톨로지를 얹어 씁니다. 수천 개 연구실이 각자 다른 데이터베이스를 쓰면서도 [Gene Ontology](/cases#gene-ontology)의 같은 용어 덕분에 결과를 서로 합칠 수 있는 것이 대표적인 예입니다. 표를 그래프로 옮기는 방법은 [표에서 그래프로](/learn/tables-to-graphs) 수업에 있습니다.' },

    { h: '"벡터 DB나 더 좋은 모델이면 되지 않나?"', id: 'vector' },
    { p: '이것도 상당 부분 맞습니다. 비슷한 문서를 찾아 요약하는 일은 벡터 검색이 싸고 잘합니다. 모델도 계속 좋아집니다.' },
    { p: '다만 벡터 검색은 "비슷한 글"을 찾는 도구입니다. 업무 질문의 상당수는 비슷한 글이 아니라 세고, 빠짐없이 모으고, 관계를 따라가는 계산을 요구합니다.' },
    { art: 'vector' },
    { table: { head: ['질문 유형', '예', '벡터 검색만으로 어려운 이유'], rows: [
      ['개수·합계', '지난 분기에 해지한 기업 고객은 몇 명?', '비슷한 조각 상위 몇 개만 가져오므로 전체를 셀 수 없다'],
      ['빠짐없는 목록', '이 부품이 들어간 제품 전부', '비슷한 순서로 잘라 내므로 무엇이 빠졌는지 알 수 없다'],
      ['여러 단계의 관계', 'A사의 자회사가 납품한 프로젝트의 담당자', '연결의 각 단계가 한 조각에 같이 적혀 있지 않다'],
      ['부정·예외', '알레르기 기록이 없는 환자', '"없음"은 비슷한 글로 찾을 수 없다'],
      ['정확한 식별자', '진단 코드 `I21.4`와 `I21.9`', '표기가 비슷하면 벡터도 비슷하다'],
    ] } },
    { p: '모델을 키워도 이 문제는 그대로 남습니다. 모델은 우리 회사 데이터를 학습하지 않았습니다. 데이터를 통째로 컨텍스트에 넣으면 길이와 비용의 한계가 있고, 넣더라도 수천 행을 정확히 세는 일은 여전히 틀리기 쉽습니다. 무엇보다 답이 왜 맞는지 근거를 보여 줄 수 없습니다. 모델이 좋아지면 질문을 질의로 바꾸는 일이 더 잘될 뿐, 데이터의 뜻을 정해 주지는 않습니다.' },
    { h: '측정된 차이는 얼마나 되나', id: 'evidence' },
    { art: 'bench' },
    { p: 'Sequeda 외(2023)는 보험 업무 데이터베이스에 대한 질문으로 GPT-4를 시험했습니다. SQL 스키마만 주고 SQL을 쓰게 했을 때 정답률은 16.7%, 같은 데이터를 온톨로지로 기술한 지식 그래프에서 SPARQL을 쓰게 했을 때는 54.2%였습니다. 후속 연구(Allemang, Sequeda 2024)에서 생성된 질의를 온톨로지로 점검하고 고치게 하자 72.6%까지 올랐습니다.' },
    { note: '읽을 때 주의할 점: 한 분야, 한 모델(2023년의 GPT-4), 한 연구팀의 결과이고, 저자들은 지식 그래프 제품을 만드는 회사 소속입니다. 비교 대상도 벡터 검색이 아니라 SQL 생성입니다. 숫자 자체보다 "스키마에 뜻이 적혀 있을수록 모델이 덜 틀린다"는 방향을 보는 것이 맞습니다. 벡터 검색과의 비교로는 문서 전체를 묻는 질문에서 그래프 기반 방식이 더 포괄적인 답을 냈다는 GraphRAG 연구(Edge 외 2024)가 있는데, 이 역시 모델이 채점한 결과입니다.' },

    { h: '그래서 "대신"이 아니라 "함께"', id: 'together' },
    { art: 'pipeline' },
    { p: '각 단계를 어떻게 붙이는지는 [LLM과 지식 그래프](/learn/kg-and-llm) 수업에서 다룹니다.' },

    { h: '온톨로지가 필요 없는 경우', id: 'when-not' },
    { ul: [
      '데이터 출처가 하나이고, 그 데이터를 만든 팀만 쓴다.',
      '질문이 "이 주제와 관련된 문서를 찾아 줘" 수준이다.',
      '답이 조금 틀려도 비용이 작다.',
      '용어의 뜻을 맞출 상대(다른 팀, 다른 기관, 다른 시스템)가 없다.',
    ] },
    { art: 'quadrant' },
    { p: '반대로 출처가 여럿이고, 데이터를 쓰는 사람이 만든 사람과 다르고, 답을 검증해야 한다면 온톨로지를 고려할 때입니다. 처음부터 모두 만들 필요도 없습니다. 이미 공개된 온톨로지를 가져다 쓰는 것이 출발점입니다.' },

    { h: '다음으로', id: 'next' },
    { go: [
      { href: '/cases', title: '실제 사례', note: '검색, 의료, 문화유산, 미디어에서 무엇을 만들었고 무엇이 달라졌나' },
      { href: '/learn/what-is-an-ontology', title: '온톨로지란', note: '입문 코스의 첫 수업' },
      { href: '/ontologies', title: '공개 온톨로지 찾기', note: '내 분야에 이미 있는 것부터 확인하기' },
      { href: '/make/questions', title: '역량 질문 만들기', note: '온톨로지가 답해야 할 질문부터 정하기' },
    ] },
    { refs: REFS },

  ],
};

const WHY_EN: Page = {
  title: 'Why ontology',
  lede: '"Why not just join tables in a relational database?" "Why not a vector database, or a better model?" Both are often right. This post sets out when they are, and when they fall short.',
  seoTitle: 'Why ontology? Joins vs vector databases vs LLMs',
  description: 'Why not just join tables, use a vector database or a bigger LLM? When an ontology is worth it and when it is not, with figures and a benchmark (GPT-4 accuracy 16.7% → 54.2%).',
  published: '2026-12-01',
  updated: '2026-12-03',
  keywords: ['ontology', 'knowledge graph', 'relational database', 'vector database', 'RAG', 'GraphRAG', 'LLM accuracy', 'semantic layer'],
  blocks: [
    { key: 'In one line: an ontology writes down what the data means, next to the data, in a form machines can read. It pays off when the people who use the data are not the people who made it, and when answers have to be checked.' },
    { qa: { title: 'Short answers', items: [
      { q: 'Why not just join tables in a relational database?', a: 'If there is one source and one team knows its schema, a relational database is enough. With many sources, the knowledge of which columns refer to the same thing lives outside the schema, in people and mapping code, and that becomes the main cost. An ontology states that meaning next to the data with IRIs and relations such as subClassOf, which cuts the number of mappings and lets a reasoner answer queries asked at a broader concept.' },
      { q: 'Why not a vector database or a better LLM?', a: 'Vector search is cheap and good at finding and summarising similar documents. But questions that count, list everything, follow several hops, ask about absence or need exact identifiers are not solved by finding similar text. A bigger model does not know your data and cannot show why its answer holds. In practice vector search, an ontology and a language model are used together.' },
      { q: 'How much more accurate are LLM answers with an ontology?', a: 'In the benchmark by Sequeda et al. (2023), GPT-4 answered 16.7% of questions correctly from the SQL schema alone and 54.2% over a knowledge graph described by an ontology; checking and repairing queries against the ontology raised this to 72.6% (Allemang and Sequeda, 2024). It is one domain and one model, by authors who sell knowledge graph software, so read it as evidence of direction rather than an exact ratio.' },
      { q: 'When do you not need an ontology?', a: 'You do not need one when there is a single data source used only by the team that made it, when questions are of the "find related documents" kind, when a slightly wrong answer costs little, or when there is no one whose terms you need to agree with.' },
    ] } },

    { h: '"Why not just join tables?"', id: 'rdb' },
    { p: 'Often you should. When one team builds one system and knows its schema, a relational database is faster, cheaper and more familiar. An ontology does not replace storage or joins either.' },
    { p: 'The catch is what a join assumes. You can only join two columns once you already know they refer to the same thing, and that knowledge is not in the schema. It lives in developers\' heads, wiki pages and mapping code. With one source that is fine. With two, ten or a hundred, that hidden knowledge becomes most of the cost.' },
    { art: 'meaning' },
    { art: 'mapping' },
    { table: { head: ['What you want to do', 'In a relational database', 'With an ontology'], rows: [
      ['Know that `customer_id` in system A and `client_no` in system B are the same person', 'Write it in mapping code, again for every consumer', 'Use the same IRI, or state it in the data with `owl:sameAs`'],
      ['Find every patient with "heart disease" (a myocardial infarction is a kind of heart disease)', 'Maintain the list of sub-codes yourself, in the query or a side table', 'A reasoner follows `rdfs:subClassOf`'],
      ['Add a new data source', 'Schema change and migration', 'Leave existing data alone and add triples and mappings'],
      ['Exchange data with another organisation in the same sense', 'Agree in documents and contracts', 'Both use the same IRIs from a public ontology'],
    ] } },
    { art: 'subclass' },
    { p: 'The difference is not how data is stored but where its meaning lives. Many systems keep their data in a relational database and lay an ontology over it. Thousands of labs run different databases and can still combine results because they use the same [Gene Ontology](/cases#gene-ontology) terms. How to turn tables into a graph is covered in [From tables to graphs](/learn/tables-to-graphs).' },

    { h: '"Why not a vector database, or a better model?"', id: 'vector' },
    { p: 'Also largely right. Finding and summarising similar documents is what vector search does cheaply and well. Models keep getting better too.' },
    { p: 'But vector search finds similar text. Many business questions do not ask for similar text: they ask you to count, to collect everything, or to follow relations.' },
    { art: 'vector' },
    { table: { head: ['Kind of question', 'Example', 'Why vector search alone struggles'], rows: [
      ['Counts and totals', 'How many business customers cancelled last quarter?', 'It returns the top few similar passages, so it cannot count the whole'],
      ['Complete lists', 'Every product that uses this part', 'It cuts off by similarity, so you cannot tell what is missing'],
      ['Several hops', 'The contact for projects delivered by subsidiaries of company A', 'No single passage states every link in the chain'],
      ['Negation and exceptions', 'Patients with no recorded allergy', '"Nothing recorded" is not something similar text can find'],
      ['Exact identifiers', 'Diagnosis codes `I21.4` and `I21.9`', 'Similar spelling gives similar vectors'],
    ] } },
    { p: 'A bigger model does not remove these problems. It has not been trained on your data. Putting all of it in the context runs into length and cost, and even then counting thousands of rows exactly is error-prone. Above all, it cannot show why an answer is right. A better model gets better at turning a question into a query; it does not decide what your data means.' },
    { h: 'How big is the measured difference?', id: 'evidence' },
    { art: 'bench' },
    { p: 'Sequeda et al. (2023) tested GPT-4 on questions over an insurance database. Given only the SQL schema and asked to write SQL, it answered 16.7% correctly. Asked to write SPARQL over a knowledge graph of the same data described by an ontology, it answered 54.2% correctly. In a follow-up (Allemang and Sequeda, 2024), checking the generated queries against the ontology and having the model repair them raised this to 72.6%.' },
    { note: 'Read with care: one domain, one model (GPT-4 as of 2023), one research group, and the authors work for a company that sells knowledge graph software. The comparison is with SQL generation, not with vector search. Take the direction rather than the numbers: the more meaning the schema states, the less the model gets wrong. For a comparison with vector search, the GraphRAG study (Edge et al., 2024) found graph-based answers more comprehensive for questions about a whole document collection, again as judged by a model.' },

    { h: 'So: together, not instead', id: 'together' },
    { art: 'pipeline' },
    { p: 'How to connect the steps is covered in [LLMs and knowledge graphs](/learn/kg-and-llm).' },

    { h: 'When you do not need one', id: 'when-not' },
    { ul: [
      'There is one data source, and only the team that made it uses it.',
      'Your questions are of the "find documents about this" kind.',
      'A slightly wrong answer costs little.',
      'There is no one (another team, organisation or system) whose terms you need to agree with.',
    ] },
    { art: 'quadrant' },
    { p: 'If instead there are many sources, the people using the data are not the people who made it, and answers must be verifiable, it is time to consider an ontology. You do not have to build it all: reusing published ontologies is the place to start.' },

    { h: 'Where to next', id: 'next' },
    { go: [
      { href: '/cases', title: 'Real cases', note: 'What was built in search, medicine, cultural heritage and media, and what changed' },
      { href: '/learn/what-is-an-ontology', title: 'What is an ontology', note: 'The first lesson of the course' },
      { href: '/ontologies', title: 'Find public ontologies', note: 'Start with what already exists in your field' },
      { href: '/make/questions', title: 'Draft competency questions', note: 'Decide first what the ontology must answer' },
    ] },
    { refs: REFS },

  ],
};

const WHY_JA: Page = {
  title: 'なぜオントロジーか',
  lede: '「RDB で JOIN すればいいのでは？」「ベクトル DB や、もっと良いモデルを使えばいいのでは？」どちらも正しいことが多いです。この記事では、どんなときに正しく、どんなときに足りないのかを分けて説明します。',
  seoTitle: 'なぜオントロジーか：RDB の JOIN、ベクトル DB、LLM と何が違うのか',
  description: 'RDB の JOIN やベクトル検索、より大きな LLM で十分では？オントロジーが必要な場合と不要な場合を、図とベンチマーク（GPT-4 の正答率 16.7% → 54.2%）で説明します。',
  published: '2026-12-01',
  updated: '2026-12-03',
  keywords: ['オントロジー', 'ナレッジグラフ', 'RDB', 'ベクトル DB', 'RAG', 'GraphRAG', 'LLM の精度'],
  blocks: [
    { key: 'ひとことで言えば、オントロジーはデータの意味を、データのそばに、機械が読める形で書いておく方法です。データを作った人と使う人が違うとき、そして答えが正しいか確かめる必要があるときに効きます。' },
    { qa: { title: '要点', items: [
      { q: 'RDB で JOIN すればいいのでは？', a: 'データ源がひとつで、一つのチームがスキーマをよく知っているなら RDB で十分です。データ源が増えると、どの列が同じものを指すかという知識がスキーマの外（人の頭やマッピングのコード）にあり、それがコストの大半になります。オントロジーはその意味を IRI や subClassOf などの関係でデータのそばに書き、マッピングの数を減らし、上位概念での問い合わせを推論で解けるようにします。' },
      { q: 'ベクトル DB や、もっと良い LLM でいいのでは？', a: '似た文書を探して要約するなら、ベクトル検索が安くて優秀です。しかし、件数、漏れのない一覧、複数段の関係、否定、正確な識別子を問う質問は、似た文章を探しても解けません。大きなモデルも自社のデータを知らず、答えの根拠を示せません。実務では、ベクトル検索、オントロジー、言語モデルを一緒に使います。' },
      { q: 'オントロジーを使うと LLM の答えはどれくらい正確になるのか？', a: 'Sequeda ら（2023）のベンチマークでは、GPT-4 の正答率は SQL スキーマだけのとき 16.7%、オントロジーで記述したナレッジグラフでは 54.2% で、オントロジーでクエリを点検・修正させると 72.6% になりました（Allemang、Sequeda 2024）。ひとつの分野、ひとつのモデルの結果で、著者は関連製品の会社に所属しているため、正確な倍率ではなく方向を示す根拠として読むべきです。' },
      { q: 'オントロジーが要らないのはどんなときか？', a: 'データ源がひとつで作ったチームだけが使う場合、関連文書を探す程度の質問の場合、答えが少し間違っても損失が小さい場合、用語の意味を合わせる相手がいない場合には不要です。' },
    ] } },

    { h: '「RDB で JOIN すればいいのでは？」', id: 'rdb' },
    { p: 'その通りです。ひとつのチームがひとつのシステムを作り、スキーマをよく知っているなら、RDB のほうが速く、安く、慣れています。オントロジーが保存先や JOIN を置き換えるわけでもありません。' },
    { p: '問題は JOIN の前提です。JOIN は、二つの列が同じものを指すとすでに知っているときにしか書けません。その知識はスキーマには書かれておらず、開発者の頭の中、Wiki、マッピングのコードに散らばっています。出典がひとつなら問題ありませんが、二つ、十、百と増えると、この隠れた知識がコストの大半になります。' },
    { art: 'meaning' },
    { art: 'mapping' },
    { table: { head: ['やりたいこと', 'RDB では', 'オントロジーがあれば'], rows: [
      ['システム A の `customer_id` とシステム B の `client_no` が同じ人か知る', 'マッピングのコードに書き、使う場所ごとに書き直す', '同じ IRI を使うか、`owl:sameAs` でデータに書く'],
      ['「心疾患」の患者をすべて探す（心筋梗塞は心疾患の一種）', '下位コードの一覧をクエリや別テーブルで自分で管理する', '推論器が `rdfs:subClassOf` をたどって見つける'],
      ['新しいデータ源をつなぐ', 'スキーマ変更とマイグレーション', '既存データはそのままに、トリプルとマッピングを足す'],
      ['他の組織と同じ意味でデータをやり取りする', '文書や合意書で合わせる', '公開オントロジーの同じ IRI を共に使う'],
    ] } },
    { art: 'subclass' },
    { p: '違いは保存の仕方ではなく、意味がどこにあるかです。実際、多くのシステムはデータを RDB に置いたまま、その上にオントロジーを重ねて使っています。何千もの研究室が別々のデータベースを使いながら、[Gene Ontology](/cases#gene-ontology) の同じ用語のおかげで結果を合わせられるのが代表的な例です。表をグラフに移す方法は[表からグラフへ](/learn/tables-to-graphs)で扱います。' },

    { h: '「ベクトル DB や、もっと良いモデルでいいのでは？」', id: 'vector' },
    { p: 'これもかなりの部分で正しいです。似た文書を探して要約するのは、ベクトル検索が安くうまくこなします。モデルも良くなり続けています。' },
    { p: 'ただし、ベクトル検索は「似た文章」を探す道具です。業務の質問の多くは似た文章ではなく、数える、漏れなく集める、関係をたどるといった計算を求めます。' },
    { art: 'vector' },
    { table: { head: ['質問の種類', '例', 'ベクトル検索だけでは難しい理由'], rows: [
      ['件数・合計', '前四半期に解約した法人顧客は何社?', '似た断片の上位いくつかしか取らないので、全体を数えられない'],
      ['漏れのない一覧', 'この部品を使う製品すべて', '類似度で切るので、何が抜けたか分からない'],
      ['複数段の関係', 'A 社の子会社が納品したプロジェクトの担当者', '各段のつながりが一つの断片にまとめて書かれていない'],
      ['否定・例外', 'アレルギーの記録がない患者', '「記録なし」は似た文章では探せない'],
      ['正確な識別子', '診断コード `I21.4` と `I21.9`', '表記が似ていればベクトルも似る'],
    ] } },
    { p: 'モデルを大きくしても、この問題は残ります。モデルは自社のデータを学習していません。データを丸ごとコンテキストに入れれば長さと費用の限界があり、入れても何千行を正確に数えるのは依然として間違えやすい作業です。何より、答えがなぜ正しいのか根拠を示せません。モデルが良くなれば質問をクエリに変えるのがうまくなるだけで、データの意味を決めてはくれません。' },
    { h: '測定された差はどれくらいか', id: 'evidence' },
    { art: 'bench' },
    { p: 'Sequeda ら（2023）は、保険業務のデータベースに対する質問で GPT-4 を試しました。SQL スキーマだけを渡して SQL を書かせると正答率は 16.7%、同じデータをオントロジーで記述したナレッジグラフに SPARQL を書かせると 54.2% でした。続く研究（Allemang、Sequeda 2024）では、生成したクエリをオントロジーで点検して直させることで 72.6% まで上がりました。' },
    { note: '読むときの注意：ひとつの分野、ひとつのモデル（2023 年の GPT-4）、ひとつの研究チームの結果で、著者はナレッジグラフ製品を作る会社に所属しています。比較対象もベクトル検索ではなく SQL 生成です。数字そのものより、「スキーマに意味が書かれているほどモデルは間違えにくい」という方向を見るのが妥当です。ベクトル検索との比較では、文書全体を問う質問でグラフに基づく方法がより網羅的な答えを出したという GraphRAG の研究（Edge ら 2024）がありますが、これもモデルが採点した結果です。' },

    { h: 'だから「代わりに」ではなく「一緒に」', id: 'together' },
    { art: 'pipeline' },
    { p: '各段階のつなぎ方は[LLM とナレッジグラフ](/learn/kg-and-llm)で扱います。' },

    { h: 'オントロジーが要らない場合', id: 'when-not' },
    { ul: [
      'データ源がひとつで、作ったチームだけが使う。',
      '質問が「このテーマに関する文書を探して」程度である。',
      '答えが少し間違っても損失が小さい。',
      '用語の意味を合わせる相手（他のチーム、組織、システム）がいない。',
    ] },
    { art: 'quadrant' },
    { p: '逆に、データ源が複数あり、使う人と作った人が違い、答えを検証しなければならないなら、オントロジーを検討するときです。すべてを一から作る必要もありません。公開済みのオントロジーを再利用するのが出発点です。' },

    { h: '次に読む', id: 'next' },
    { go: [
      { href: '/cases', title: '実際の事例', note: '検索、医療、文化遺産、メディアで何を作り、何が変わったか' },
      { href: '/learn/what-is-an-ontology', title: 'オントロジーとは', note: '入門コースの最初の授業' },
      { href: '/ontologies', title: '公開オントロジーを探す', note: 'まず自分の分野にすでにあるものを確かめる' },
      { href: '/make/questions', title: 'コンピテンシー質問を作る', note: 'オントロジーが答えるべき質問から決める' },
    ] },
    { refs: REFS },

  ],
};

const WHY_ZH: Page = {
  title: '为什么用本体',
  lede: '“用关系数据库做连接（JOIN）不就行了？”“用向量数据库或更好的模型不就行了？”这两种说法往往都对。本文分开说明它们什么时候对、什么时候不够。',
  seoTitle: '为什么用本体：与关系数据库连接、向量数据库和 LLM 有何不同',
  description: '用关系数据库连接、向量检索或更大的 LLM 还不够吗？用图示和基准测试（GPT-4 正确率 16.7% → 54.2%）说明什么时候需要本体、什么时候不需要。',
  published: '2026-12-01',
  updated: '2026-12-03',
  keywords: ['本体', '知识图谱', '关系数据库', '向量数据库', 'RAG', 'GraphRAG', 'LLM 准确率'],
  blocks: [
    { key: '一句话：本体是把数据的含义，以机器可读的形式写在数据旁边的方法。当使用数据的人不是制作数据的人，并且答案需要核实时，它才显出价值。' },
    { qa: { title: '简要回答', items: [
      { q: '用关系数据库做连接不就行了？', a: '如果只有一个数据源，且一个团队熟悉其模式，关系数据库就够了。数据源一多，哪些列指向同一事物的知识就存在于模式之外（人的脑子里、映射代码中），并成为主要成本。本体用 IRI 和 subClassOf 等关系把这些含义写在数据旁边，从而减少映射数量，并让推理机解决按上位概念提出的查询。' },
      { q: '用向量数据库或更好的 LLM 不就行了？', a: '查找并总结相似文档，向量检索既便宜又好用。但涉及计数、完整列表、多跳关系、否定或精确标识符的问题，靠查找相似文字解决不了。更大的模型也不了解你的数据，无法说明答案的依据。实践中，向量检索、本体和语言模型是一起使用的。' },
      { q: '使用本体后，LLM 的答案能准确多少？', a: '在 Sequeda 等（2023）的基准测试中，GPT-4 只用 SQL 模式时正确率为 16.7%，在用本体描述的知识图谱上为 54.2%；依据本体检查并修正查询后升至 72.6%（Allemang、Sequeda 2024）。这是一个领域、一个模型的结果，作者任职于相关产品公司，因此应把它看作方向上的证据，而不是精确的倍数。' },
      { q: '什么时候不需要本体？', a: '只有一个数据源且只有制作它的团队在用、问题只是查找相关文档、答案稍有错误代价也很小、或者没有需要对齐术语含义的对象时，就不需要本体。' },
    ] } },

    { h: '“用关系数据库连接不就行了？”', id: 'rdb' },
    { p: '没错。如果一个团队做一个系统，并且熟悉自己的模式（schema），关系数据库更快、更便宜、也更熟悉。本体也不会取代存储或连接。' },
    { p: '问题在于连接的前提。只有事先知道两列指向同一事物，才能写出连接。而这一知识并不写在模式里，而是散落在开发者的脑子里、Wiki 页面和映射代码中。数据源只有一个时没问题；变成两个、十个、一百个时，这些隐藏的知识就成了成本的大头。' },
    { art: 'meaning' },
    { art: 'mapping' },
    { table: { head: ['想做的事', '在关系数据库中', '有了本体'], rows: [
      ['判断系统 A 的 `customer_id` 与系统 B 的 `client_no` 是否为同一个人', '写进映射代码，每个使用方再写一遍', '使用同一个 IRI，或在数据中用 `owl:sameAs` 声明'],
      ['找出所有“心脏病”患者（心肌梗死是心脏病的一种）', '自己在查询或附表中维护下级编码列表', '推理机沿 `rdfs:subClassOf` 查找'],
      ['接入新的数据源', '修改模式并迁移数据', '保留已有数据，只添加三元组和映射'],
      ['与其他机构按同一含义交换数据', '靠文档和协议对齐', '共同使用公开本体中的同一 IRI'],
    ] } },
    { art: 'subclass' },
    { p: '区别不在于怎么存储，而在于含义放在哪里。实际上，很多系统把数据留在关系数据库中，再在上面叠加本体。成千上万个实验室使用各自不同的数据库，却能借助 [Gene Ontology](/cases#gene-ontology) 的同一套术语合并结果，就是典型例子。如何把表转成图，见[从表到图](/learn/tables-to-graphs)一课。' },

    { h: '“用向量数据库或更好的模型不就行了？”', id: 'vector' },
    { p: '这在很大程度上也对。查找并总结相似文档，向量检索又便宜又好用。模型也在不断变好。' },
    { p: '但向量检索找的是“相似的文字”。很多业务问题要的不是相似的文字，而是计数、完整收集、沿关系追踪这类计算。' },
    { art: 'vector' },
    { table: { head: ['问题类型', '例子', '仅靠向量检索为何困难'], rows: [
      ['计数与合计', '上季度有多少企业客户解约?', '只取回最相似的前几段，无法对全部计数'],
      ['完整列表', '用到这个零件的所有产品', '按相似度截断，无法知道漏了什么'],
      ['多跳关系', 'A 公司的子公司交付的项目的负责人', '链条上的各个环节不会写在同一段文字里'],
      ['否定与例外', '没有过敏记录的患者', '“没有记录”无法靠相似文字找到'],
      ['精确标识符', '诊断编码 `I21.4` 与 `I21.9`', '写法相近，向量也相近'],
    ] } },
    { p: '模型再大，这些问题依然存在。模型没有学过你们公司的数据。把数据全部放进上下文，会受长度和费用限制；即使放进去，准确数清几千行依然容易出错。最重要的是，它无法说明答案为什么正确。更好的模型只会更善于把问题转成查询，并不会替你决定数据的含义。' },
    { h: '实测差距有多大', id: 'evidence' },
    { art: 'bench' },
    { p: 'Sequeda 等（2023）用保险业务数据库上的问题测试了 GPT-4。只给 SQL 模式并让它写 SQL 时，正确率为 16.7%；让它在用本体描述同一数据的知识图谱上写 SPARQL 时，正确率为 54.2%。后续研究（Allemang、Sequeda 2024）让模型依据本体检查并修正生成的查询，正确率升至 72.6%。' },
    { note: '阅读时请注意：这是一个领域、一个模型（2023 年的 GPT-4）、一个研究团队的结果，作者任职于销售知识图谱产品的公司。比较对象也是 SQL 生成，而不是向量检索。与其看具体数字，不如看方向：模式中写明的含义越多，模型出错越少。至于与向量检索的比较，GraphRAG 研究（Edge 等 2024）发现，对于涉及整个文档集合的问题，基于图的方法给出的答案更全面，但这同样是由模型评分的结果。' },

    { h: '所以是“一起用”，而不是“取而代之”', id: 'together' },
    { art: 'pipeline' },
    { p: '各步骤如何衔接，见[LLM 与知识图谱](/learn/kg-and-llm)一课。' },

    { h: '不需要本体的情况', id: 'when-not' },
    { ul: [
      '只有一个数据源，而且只有制作它的团队在用。',
      '问题停留在“帮我找和这个主题相关的文档”。',
      '答案稍有错误，代价也很小。',
      '没有需要对齐术语含义的对象（其他团队、机构或系统）。',
    ] },
    { art: 'quadrant' },
    { p: '反过来，如果数据源有多个、使用数据的人不是制作数据的人、答案需要可核实，那就是考虑本体的时候了。也不必从零做起：复用已公开的本体就是起点。' },

    { h: '接下来', id: 'next' },
    { go: [
      { href: '/cases', title: '真实案例', note: '在搜索、医疗、文化遗产、媒体领域做了什么，带来了什么变化' },
      { href: '/learn/what-is-an-ontology', title: '什么是本体', note: '入门课程的第一课' },
      { href: '/ontologies', title: '查找公开本体', note: '先看看你的领域已经有什么' },
      { href: '/make/questions', title: '起草能力问题', note: '先确定本体必须回答哪些问题' },
    ] },
    { refs: REFS },

  ],
};

// ───────────────────────── 소개 ─────────────────────────

const ABOUT_KO: Page = {
  title: '소개',
  lede: 'Axioth Ontology Hub는 공개 온톨로지를 찾고, 서로 어떻게 이어지는지 보고, 무슨 뜻인지 읽고, 내 온톨로지를 시작하도록 돕는 사이트입니다.',
  seoTitle: 'Axioth Ontology Hub 소개: 공개 온톨로지 카탈로그와 학습 사이트',
  description: '공개 온톨로지 약 2,600개를 논문·표준·저장소와 연결해 찾고, 관계를 보고, 구조를 읽고, 역량 질문으로 설계를 시작하도록 돕는 무료 오픈소스 사이트입니다. 데이터 출처와 개인정보 처리 방식도 설명합니다.',
  blocks: [
    { key: '온톨로지는 어떤 분야의 개념과 그 관계를 기계가 읽을 수 있게 적은 것입니다. 이미 수천 개가 공개되어 있지만 여러 레지스트리에 흩어져 있고, 파일을 열어 보기 전에는 무엇이 들어 있는지 알기 어렵습니다. 이 사이트는 그것을 한곳에 모아 읽을 수 있게 만듭니다.' },
    { p: '온톨로지가 왜 필요한지부터 궁금하다면 [왜 온톨로지인가](/why)를 먼저 읽어 보세요.' },
    { h: '할 수 있는 일' },
    { go: [
      { href: '/ontologies', title: '찾기', note: '이름, 접두어, 분야로 검색하고 라이선스·저장소·파싱 상태로 좁히기' },
      { href: '/map', title: '연결 보기', note: '분야별 지도와 근거가 붙은 가져오기·재사용 관계' },
      { href: '/make/check', title: '내 온톨로지 분석', note: 'Turtle을 붙여 넣어 구조를 읽고, 이미 재사용하는 온톨로지 확인하기' },
      { href: '/make/questions', title: '설계 시작하기', note: '목적을 적으면 역량 질문 초안과 설계 결정 질문을 만들어 줌' },
      { href: '/learn', title: '배우기', note: '기초부터 활용까지 24개 수업과 용어집' },
      { href: '/cases', title: '사례 보기', note: '검색, 의료, 문화유산 등에서 실제로 쓰인 방식' },
    ] },
    { h: '누구를 위한 곳인가' },
    { ul: [
      '온톨로지를 처음 접하는 개발자와 데이터 엔지니어',
      '재사용할 온톨로지를 찾는 연구자와 데이터 관리자',
      '분야 전문가 없이 온톨로지 설계를 시작해야 하는 사람',
    ] },
    { h: '지금 담긴 것' },
    { figures: true },
    { h: '데이터는 어디서 오나' },
    { p: '공개 레지스트리에서 메타데이터와 정의 파일을 모아 파싱하고, 관계와 유사도를 계산합니다. 관계마다 어디서 나왔는지 근거를 함께 보여 줍니다. 원문으로 표시한 이름과 설명은 각 제공자의 것이며 해당 조건을 따릅니다. 마지막 수집일: {date}.' },
    { sources: true },
    { h: '하지 않는 일' },
    { ul: [
      '분석 도구에 붙여 넣은 파일은 브라우저에서 파싱합니다. 카탈로그와 대조하기 위해 네임스페이스 목록과 용어 이름만 서버로 보내며, 저장하지 않습니다.',
      '역량 질문 페이지에 적은 목적 문장은 질문 초안을 만들기 위해 언어 모델에 전달됩니다. 작업 내용은 브라우저에만 저장됩니다.',
      '유사도 점수는 자동 계산이며, 두 온톨로지가 같거나 호환된다는 뜻이 아닙니다.',
      '온톨로지의 품질을 인증하지 않습니다. 어떤 것을 쓸지는 원문과 관리 상태를 보고 직접 판단해야 합니다.',
    ] },
    { h: '만든 곳' },
    { p: '소스 코드는 MIT 라이선스로 [GitHub](https://github.com/KIMROTTI/axioth-ontology-hub)에 공개되어 있습니다. 잘못된 정보나 빠진 온톨로지가 있으면 이슈로 알려 주세요.' },
  ],
};

const ABOUT_EN: Page = {
  title: 'About',
  lede: 'Axioth Ontology Hub helps you find public ontologies, see how they connect, read what they mean, and start your own.',
  seoTitle: 'About Axioth Ontology Hub: a catalogue and course for public ontologies',
  description: 'A free, open-source site that links about 2,600 public ontologies to their papers, standards and repositories, so you can find them, see relations, read their structure and start a design. Where the data comes from and how your input is handled.',
  blocks: [
    { key: 'An ontology writes down the concepts of a field and how they relate, in a form machines can read. Thousands are already published, but they are scattered across registries, and you rarely know what is inside one until you open its file. This site gathers them in one place and makes them readable.' },
    { p: 'If you first want to know why ontologies are worth it, start with [Why ontology](/why).' },
    { h: 'What you can do' },
    { go: [
      { href: '/ontologies', title: 'Find', note: 'Search by name, prefix or field, and filter by licence, repository and parsing status' },
      { href: '/map', title: 'See connections', note: 'A map by field, and import and reuse relations with their evidence' },
      { href: '/make/check', title: 'Analyse your own', note: 'Paste Turtle to read its structure and see which ontologies it already reuses' },
      { href: '/make/questions', title: 'Start a design', note: 'Describe the purpose and get draft competency questions and design decision questions' },
      { href: '/learn', title: 'Learn', note: '24 lessons from foundations to practice, and a glossary' },
      { href: '/cases', title: 'See cases', note: 'How ontologies are used in search, medicine, cultural heritage and more' },
    ] },
    { h: 'Who it is for' },
    { ul: [
      'Developers and data engineers meeting ontologies for the first time',
      'Researchers and data stewards looking for ontologies to reuse',
      'Anyone who has to start designing an ontology without a domain expert at hand',
    ] },
    { h: 'What is in it now' },
    { figures: true },
    { h: 'Where the data comes from' },
    { p: 'Metadata and definition files are collected from public registries, parsed, and used to compute relations and similarity. Every relation shows where it comes from. Names and descriptions marked as original belong to their publishers and stay under their terms. Last collected: {date}.' },
    { sources: true },
    { h: 'What it does not do' },
    { ul: [
      'Files pasted into the analyser are parsed in your browser. Only the list of namespaces and term names is sent to the server, to match against the catalogue, and it is not stored.',
      'The purpose you write on the competency question page is sent to a language model to draft questions. Your work is kept in the browser only.',
      'Similarity scores are computed automatically and do not mean two ontologies are equivalent or compatible.',
      'It does not certify the quality of an ontology. Decide what to use from the original source and how it is maintained.',
    ] },
    { h: 'Who makes it' },
    { p: 'The source code is public on [GitHub](https://github.com/KIMROTTI/axioth-ontology-hub) under the MIT licence. If something is wrong or an ontology is missing, please open an issue.' },
  ],
};

const ABOUT_JA: Page = {
  title: 'このサイトについて',
  lede: 'Axioth Ontology Hub は、公開オントロジーを探し、つながりを見て、意味を読み、自分のオントロジーを始めるためのサイトです。',
  seoTitle: 'Axioth Ontology Hub について：公開オントロジーのカタログと学習サイト',
  description: '約 2,600 の公開オントロジーを論文・標準・リポジトリと結び付け、探す、関係を見る、構造を読む、設計を始めるを支援する無料のオープンソースサイトです。データの出どころと入力の扱いも説明します。',
  blocks: [
    { key: 'オントロジーは、ある分野の概念とその関係を機械が読める形で書いたものです。すでに何千も公開されていますが、複数のレジストリに散らばっており、ファイルを開くまで中身が分かりにくいのが現状です。このサイトはそれを一か所に集め、読めるようにします。' },
    { p: 'そもそもなぜオントロジーが必要なのか知りたい方は、まず[なぜオントロジーか](/why)をお読みください。' },
    { h: 'できること' },
    { go: [
      { href: '/ontologies', title: '探す', note: '名称・接頭辞・分野で検索し、ライセンス・リポジトリ・解析状況で絞り込む' },
      { href: '/map', title: 'つながりを見る', note: '分野別のマップと、根拠つきのインポート・再利用関係' },
      { href: '/make/check', title: '自分のものを分析する', note: 'Turtle を貼り付けて構造を読み、すでに再利用しているオントロジーを確認する' },
      { href: '/make/questions', title: '設計を始める', note: '目的を書くと、コンピテンシー質問の下書きと設計判断の質問を作る' },
      { href: '/learn', title: '学ぶ', note: '基礎から活用まで 24 の授業と用語集' },
      { href: '/cases', title: '事例を見る', note: '検索、医療、文化遺産などで実際にどう使われているか' },
    ] },
    { h: '誰のためのサイトか' },
    { ul: [
      'オントロジーに初めて触れる開発者・データエンジニア',
      '再利用できるオントロジーを探す研究者・データ管理者',
      '分野の専門家がいないままオントロジー設計を始めなければならない人',
    ] },
    { h: 'いま収録しているもの' },
    { figures: true },
    { h: 'データの出どころ' },
    { p: '公開レジストリからメタデータと定義ファイルを集めて解析し、関係と類似度を計算します。関係ごとに、どこから得たかの根拠を示します。原文と表示した名称・説明は各提供元のものであり、それぞれの条件に従います。最終収集日：{date}。' },
    { sources: true },
    { h: 'しないこと' },
    { ul: [
      '分析ツールに貼り付けたファイルはブラウザで解析します。カタログと照合するため、名前空間の一覧と用語名だけをサーバーに送り、保存はしません。',
      'コンピテンシー質問のページに書いた目的は、質問の下書きを作るために言語モデルへ送られます。作業内容はブラウザにのみ保存されます。',
      '類似度は自動計算であり、二つのオントロジーが同等または互換であることを意味しません。',
      'オントロジーの品質を認定するものではありません。何を使うかは、原典と保守状況を見てご自身で判断してください。',
    ] },
    { h: '作っているところ' },
    { p: 'ソースコードは MIT ライセンスで [GitHub](https://github.com/KIMROTTI/axioth-ontology-hub) に公開しています。誤りや足りないオントロジーがあれば Issue でお知らせください。' },
  ],
};

const ABOUT_ZH: Page = {
  title: '关于',
  lede: 'Axioth Ontology Hub 帮助你查找公开本体、查看它们之间的联系、读懂其含义，并开始构建自己的本体。',
  seoTitle: '关于 Axioth Ontology Hub：公开本体目录与学习网站',
  description: '免费开源网站，把约 2,600 个公开本体与论文、标准和代码仓库关联起来，帮助你查找、查看关系、读懂结构并开始设计。并说明数据来源和输入内容的处理方式。',
  blocks: [
    { key: '本体以机器可读的形式写下某个领域的概念及其关系。已公开的本体有数千个，但分散在不同的注册库中，不打开文件就很难知道里面有什么。本站把它们汇集到一处，让它们可以被读懂。' },
    { p: '如果你想先了解为什么需要本体，请先读[为什么用本体](/why)。' },
    { h: '可以做什么' },
    { go: [
      { href: '/ontologies', title: '查找', note: '按名称、前缀或领域搜索，并按许可证、代码仓库和解析状态筛选' },
      { href: '/map', title: '查看联系', note: '按领域划分的关系图，以及附带依据的导入与复用关系' },
      { href: '/make/check', title: '分析自己的本体', note: '粘贴 Turtle，读懂其结构，并查看它已复用了哪些本体' },
      { href: '/make/questions', title: '开始设计', note: '写下用途，即可生成能力问题草稿和设计决策问题' },
      { href: '/learn', title: '学习', note: '从基础到应用的 24 节课和术语表' },
      { href: '/cases', title: '查看案例', note: '本体在搜索、医疗、文化遗产等领域的实际用法' },
    ] },
    { h: '面向谁' },
    { ul: [
      '初次接触本体的开发者和数据工程师',
      '寻找可复用本体的研究人员和数据管理员',
      '在没有领域专家的情况下必须着手设计本体的人',
    ] },
    { h: '目前收录' },
    { figures: true },
    { h: '数据从哪里来' },
    { p: '从公开注册库收集元数据和定义文件并进行解析，再计算关系和相似度。每条关系都标明来源依据。标为“原文”的名称和说明属于各发布方，适用其各自的条款。最近一次采集：{date}。' },
    { sources: true },
    { h: '不做什么' },
    { ul: [
      '粘贴到分析工具的文件在浏览器中解析。为与目录比对，只把命名空间列表和术语名称发送到服务器，且不会保存。',
      '在能力问题页面写下的用途会发送给语言模型以起草问题。你的工作内容只保存在浏览器中。',
      '相似度为自动计算结果，不代表两个本体等价或兼容。',
      '本站不认证本体的质量。使用哪一个，请查看原始来源和维护状况后自行判断。',
    ] },
    { h: '由谁制作' },
    { p: '源代码以 MIT 许可证公开在 [GitHub](https://github.com/KIMROTTI/axioth-ontology-hub)。如发现错误或缺少某个本体，欢迎提交 Issue。' },
  ],
};

// "왜 온톨로지인가", 설계 패턴, 영구 IRI 글은 블로그(content/blog.ts)로 옮겼다.
export const WHY_PAGES: Record<Locale, Page> = { en: WHY_EN, 'zh-Hans': WHY_ZH, ja: WHY_JA, ko: WHY_KO };
export const PAGES: Record<'about' | 'mcp', Record<Locale, Page>> = {
  about: { en: ABOUT_EN, 'zh-Hans': ABOUT_ZH, ja: ABOUT_JA, ko: ABOUT_KO },
  mcp: MCP_PAGE,
};

// ───────────────────────── 그림 속 글 ─────────────────────────
// src/components/WhyArt.tsx가 그리는 그림의 제목·설명·라벨. 코드와 IRI는 그림 안에 그대로 둔다.

export type ArtText = {
  meaning: { a: string; b: string; cap: string };
  mapping: { a: string; b: string; cap: string };
  subclass: { a: string; b: string; root: string; ihd: string; mi: string; angina: string; hf: string; missed: string; cap: string };
  vector: { a: string; b: string; aNote: string; bNote: string; query: string; cap: string };
  bench: { rows: [string, string, string]; axis: string; cap: string };
  pipeline: { steps: { t: string; d: string }[]; cap: string };
  quadrant: { x: string; xLo: string; xHi: string; y: string; yLo: string; yHi: string; cells: { t: string; d: string }[]; cap: string };
};

export const ART_TEXT: Record<Locale, ArtText> = {
  ko: {
    meaning: { a: '뜻이 사람과 코드에 있을 때', b: '뜻이 데이터에 있을 때', cap: '두 열이 같은 고객을 가리킨다는 사실이 왼쪽에서는 매핑 코드에만 있고, 오른쪽에서는 데이터가 같은 IRI를 가리키는 것으로 드러납니다.' },
    mapping: { a: '출처끼리 직접 맞추면 10개', b: '공통 온톨로지에 맞추면 5개', cap: '출처가 n개면 서로 직접 맞추는 매핑은 n(n−1)/2개로 늘어나지만, 공통 온톨로지에 맞추면 n개면 됩니다.' },
    subclass: { a: 'RDB: 코드 목록을 직접 관리', b: '온톨로지: 하위 개념을 따라 찾음', root: '심장질환', ihd: '허혈성 심장질환', mi: '심근경색', angina: '협심증', hf: '심부전', missed: '빠뜨림', cap: '"심장질환"으로 물으면 추론기가 rdfs:subClassOf를 따라 아래 개념을 모두 포함합니다. 목록을 손으로 관리하면 새 코드가 생기거나 하나를 빠뜨려도 쿼리는 조용히 틀린 답을 냅니다.' },
    vector: { a: '벡터 검색: 가장 비슷한 k개', b: '그래프: 관계를 따라 전부', aNote: '관련 7개 중 3개', bNote: '7개 모두, 개수도 정확', query: '질문', cap: '파란 점이 질문과 실제로 관련된 항목입니다. 벡터 검색은 질문과 가까운 순서로 잘라 내므로 표현이 다른 항목을 놓치고, 몇 개를 놓쳤는지도 알 수 없습니다.' },
    bench: { rows: ['SQL 스키마만 주고 SQL 생성', '온톨로지로 기술한 지식 그래프에서 SPARQL 생성', '+ 온톨로지로 질의를 점검하고 고침'], axis: '정답률 (%)', cap: 'GPT-4, 보험 업무 데이터베이스. Sequeda 외 2023, Allemang·Sequeda 2024. 아래 주의 사항을 함께 읽으세요.' },
    pipeline: { steps: [
      { t: '질문', d: '"지난 분기 해지한 기업 고객은 몇 명?"' },
      { t: '벡터 검색', d: '질문에 나온 대상과 관련 문서를 찾는다' },
      { t: '온톨로지·그래프', d: '관계를 따라가고, 세고, 거른다' },
      { t: '언어 모델', d: '답을 문장으로 쓰고 근거 트리플을 붙인다' },
    ], cap: '각 도구가 잘하는 일만 맡깁니다.' },
    quadrant: { x: '데이터 출처', xLo: '하나', xHi: '여럿', y: '답을 검증할 필요', yLo: '낮음', yHi: '높음', cells: [
      { t: 'RDB와 SQL', d: '한 팀이 아는 스키마에서 정확한 답' },
      { t: '온톨로지를 고려할 때', d: '여러 출처의 뜻을 맞추고 답의 근거를 보여야 함' },
      { t: '스프레드시트, 단순한 앱', d: '온톨로지는 과합니다' },
      { t: '벡터 검색과 요약', d: '관련 문서를 찾아 읽는 것으로 충분' },
    ], cap: '대략적인 기준입니다. 경계에 있다면 공개 온톨로지를 재사용하는 작은 시도부터 시작해 보세요.' },
  },
  en: {
    meaning: { a: 'Meaning in people and code', b: 'Meaning in the data', cap: 'On the left, the fact that two columns refer to the same customer lives only in mapping code. On the right, it shows in the data: both point to the same IRI.' },
    mapping: { a: 'Source to source: 10 mappings', b: 'Through a shared ontology: 5', cap: 'With n sources, direct mappings grow as n(n−1)/2. Mapping each to a shared ontology takes n.' },
    subclass: { a: 'Relational: maintain the code list', b: 'Ontology: follow the subclasses', root: 'Heart disease', ihd: 'Ischaemic heart disease', mi: 'Myocardial infarction', angina: 'Angina', hf: 'Heart failure', missed: 'missed', cap: 'Ask for "heart disease" and a reasoner follows rdfs:subClassOf to include everything below it. With a hand-kept list, a new code or one forgotten entry makes the query quietly wrong.' },
    vector: { a: 'Vector search: the k nearest', b: 'Graph: follow relations to all', aNote: '3 of 7 relevant', bNote: 'All 7, and an exact count', query: 'query', cap: 'Blue dots are the items actually relevant to the question. Vector search cuts off by closeness, so it misses items worded differently, and cannot tell you how many it missed.' },
    bench: { rows: ['SQL schema only, write SQL', 'Knowledge graph described by an ontology, write SPARQL', '+ check and repair queries against the ontology'], axis: 'Accuracy (%)', cap: 'GPT-4 on an insurance database. Sequeda et al. 2023; Allemang and Sequeda 2024. Read the caveats below.' },
    pipeline: { steps: [
      { t: 'Question', d: '"How many business customers cancelled last quarter?"' },
      { t: 'Vector search', d: 'Find the things and documents the question mentions' },
      { t: 'Ontology and graph', d: 'Follow relations, count and filter' },
      { t: 'Language model', d: 'Write the answer and attach the triples behind it' },
    ], cap: 'Each tool does only what it is good at.' },
    quadrant: { x: 'Data sources', xLo: 'one', xHi: 'many', y: 'Need to verify answers', yLo: 'low', yHi: 'high', cells: [
      { t: 'Relational database and SQL', d: 'Exact answers over a schema one team knows' },
      { t: 'Time to consider an ontology', d: 'Align meaning across sources and show why answers hold' },
      { t: 'Spreadsheet or a simple app', d: 'An ontology is overkill' },
      { t: 'Vector search and summaries', d: 'Finding and reading related documents is enough' },
    ], cap: 'A rough guide. If you are on the border, start small by reusing a public ontology.' },
  },
  ja: {
    meaning: { a: '意味が人とコードにあるとき', b: '意味がデータにあるとき', cap: '二つの列が同じ顧客を指すという事実は、左ではマッピングのコードにしかありません。右ではデータが同じ IRI を指すことで表れます。' },
    mapping: { a: 'データ源どうしを直接合わせると 10 個', b: '共通のオントロジーに合わせると 5 個', cap: 'データ源が n 個なら、直接合わせるマッピングは n(n−1)/2 個に増えますが、共通のオントロジーに合わせれば n 個で済みます。' },
    subclass: { a: 'RDB：コード一覧を自分で管理', b: 'オントロジー：下位概念をたどる', root: '心疾患', ihd: '虚血性心疾患', mi: '心筋梗塞', angina: '狭心症', hf: '心不全', missed: '漏れ', cap: '「心疾患」で問い合わせると、推論器が rdfs:subClassOf をたどって下の概念をすべて含めます。一覧を手で管理すると、新しいコードが増えたり一つ漏れたりしても、クエリは黙って間違った答えを返します。' },
    vector: { a: 'ベクトル検索：近い順に k 個', b: 'グラフ：関係をたどってすべて', aNote: '関連 7 件中 3 件', bNote: '7 件すべて、件数も正確', query: '質問', cap: '青い点が質問に実際に関係する項目です。ベクトル検索は近さで切り取るため、言い回しの違う項目を取りこぼし、いくつ漏れたかも分かりません。' },
    bench: { rows: ['SQL スキーマだけで SQL を生成', 'オントロジーで記述したナレッジグラフで SPARQL を生成', '+ オントロジーでクエリを点検・修正'], axis: '正答率（%）', cap: 'GPT-4、保険業務のデータベース。Sequeda ら 2023、Allemang・Sequeda 2024。下の注意点も併せてお読みください。' },
    pipeline: { steps: [
      { t: '質問', d: '「前四半期に解約した法人顧客は何社？」' },
      { t: 'ベクトル検索', d: '質問に出てくる対象と関連文書を見つける' },
      { t: 'オントロジーとグラフ', d: '関係をたどり、数え、絞り込む' },
      { t: '言語モデル', d: '答えを文章にし、根拠のトリプルを添える' },
    ], cap: 'それぞれの道具に得意なことだけを任せます。' },
    quadrant: { x: 'データ源', xLo: 'ひとつ', xHi: '複数', y: '答えを検証する必要', yLo: '低い', yHi: '高い', cells: [
      { t: 'RDB と SQL', d: '一つのチームが知るスキーマで正確な答え' },
      { t: 'オントロジーを検討するとき', d: '複数の源の意味を合わせ、答えの根拠を示す必要がある' },
      { t: '表計算や簡単なアプリ', d: 'オントロジーは過剰です' },
      { t: 'ベクトル検索と要約', d: '関連文書を探して読めば十分' },
    ], cap: 'おおまかな目安です。境界にいるなら、公開オントロジーの再利用から小さく始めてみてください。' },
  },
  'zh-Hans': {
    meaning: { a: '含义在人和代码里', b: '含义在数据里', cap: '左边，两列指向同一客户这一事实只存在于映射代码中；右边，它通过数据指向同一个 IRI 直接体现出来。' },
    mapping: { a: '数据源两两对齐：10 个映射', b: '对齐到共同本体：5 个', cap: '有 n 个数据源时，两两直接映射会增至 n(n−1)/2 个；对齐到共同本体只需 n 个。' },
    subclass: { a: '关系数据库：自己维护编码列表', b: '本体：沿下级概念查找', root: '心脏病', ihd: '缺血性心脏病', mi: '心肌梗死', angina: '心绞痛', hf: '心力衰竭', missed: '遗漏', cap: '以“心脏病”查询时，推理机沿 rdfs:subClassOf 把下面的概念全部包括进来。手工维护列表时，只要新增编码或漏掉一项，查询就会悄无声息地给出错误答案。' },
    vector: { a: '向量检索：最相近的 k 个', b: '图：沿关系找出全部', aNote: '7 个相关项中找到 3 个', bNote: '7 个全部，计数也准确', query: '问题', cap: '蓝点是与问题真正相关的项。向量检索按相近程度截断，会漏掉措辞不同的项，也无法知道漏了多少。' },
    bench: { rows: ['只给 SQL 模式，生成 SQL', '在用本体描述的知识图谱上生成 SPARQL', '+ 依据本体检查并修正查询'], axis: '正确率（%）', cap: 'GPT-4，保险业务数据库。Sequeda 等 2023；Allemang、Sequeda 2024。请同时阅读下方的注意事项。' },
    pipeline: { steps: [
      { t: '问题', d: '“上季度有多少企业客户解约？”' },
      { t: '向量检索', d: '找到问题中提到的对象和相关文档' },
      { t: '本体与图', d: '沿关系追踪、计数、筛选' },
      { t: '语言模型', d: '把答案写成文字，并附上依据三元组' },
    ], cap: '每种工具只做它擅长的事。' },
    quadrant: { x: '数据源', xLo: '一个', xHi: '多个', y: '核实答案的需要', yLo: '低', yHi: '高', cells: [
      { t: '关系数据库与 SQL', d: '在一个团队熟悉的模式上得到精确答案' },
      { t: '该考虑本体了', d: '需要对齐多个来源的含义，并说明答案依据' },
      { t: '电子表格或简单应用', d: '本体有些多余' },
      { t: '向量检索与摘要', d: '找到并阅读相关文档就够了' },
    ], cap: '这只是粗略的参考。如果处在边界上，不妨从复用公开本体这样的小尝试开始。' },
  },
};
