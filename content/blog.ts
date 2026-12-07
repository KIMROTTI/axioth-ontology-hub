// 블로그 글. 한국어와 영어로 쓰고, 중국어·일본어 화면에서는 영어 글을 보여 준다.
// 글 블록 형식은 content/pages.ts와 같다. 검색과 AI 답변에 인용되기 좋게, 글머리에 짧은 답(key, qa)을 두고 근거 문헌을 refs에 싣는다.
import type { Locale } from '../src/lib/locales';
import { WHY_PAGES, type Page } from './pages';
import { IRI_PAGES } from './pages-iri';
import { PATTERN_PAGES } from './pages-patterns';
import { AUTO_ONTOLOGY_PAGES } from './blog-auto-ontology';

export type Post = {
  slug: string;
  published: string;
  updated: string;
  tags: string[];
  // 검색엔진과 AI가 글의 주제를 알 수 있게 구조화 데이터의 about에 싣는다.
  about: { name: string; sameAs: string }[];
  // 대표 이미지(1200×630 PNG). 원본 SVG는 같은 폴더에 둔다(scripts/build/blog-covers.mjs).
  cover: { ko: string; en: string; ja?: string; 'zh-Hans'?: string; alt: { ko: string; en: string; ja?: string; 'zh-Hans'?: string } };
  // 목록 맨 위에 크게 싣는 대표 글
  featured?: boolean;
  ko: Page;
  en: Page;
  // 중국어·일본어로도 쓴 글만 채운다. 없으면 그 언어 화면에서 영어 글을 보여 주고 색인에서 뺀다.
  'zh-Hans'?: Page;
  ja?: Page;
};

const R2RML_REFS = [
  { title: 'R2RML: RDB to RDF Mapping Language (W3C Recommendation)', by: 'Souripriya Das, Seema Sundara, Richard Cyganiak', year: 2012, url: 'https://www.w3.org/TR/r2rml/' },
  { title: 'Ontop: Answering SPARQL queries over relational databases', by: 'Diego Calvanese et al.', year: 2017, url: 'https://doi.org/10.3233/SW-160217' },
  { title: 'OWL 2 Web Ontology Language Profiles (Second Edition), OWL 2 QL', by: 'W3C', year: 2012, url: 'https://www.w3.org/TR/owl2-profiles/#OWL_2_QL' },
  { title: 'Maintaining views incrementally', by: 'Ashish Gupta, Inderpal Singh Mumick, V. S. Subrahmanian', year: 1993, url: 'https://doi.org/10.1145/170035.170066' },
  { title: 'Incremental Update of Datalog Materialisation: the Backward/Forward Algorithm', by: 'Boris Motik, Yavor Nenov, Robert Piro, Ian Horrocks', year: 2015, url: 'https://doi.org/10.1609/aaai.v29i1.9409' },
  { title: 'SPARQL 1.1 Update (W3C Recommendation)', by: 'W3C', year: 2013, url: 'https://www.w3.org/TR/sparql11-update/' },
  { title: 'SPARQL 1.1 Federated Query (W3C Recommendation)', by: 'W3C', year: 2013, url: 'https://www.w3.org/TR/sparql11-federated-query/' },
  { title: 'PostgreSQL documentation: Logical Replication', by: 'PostgreSQL Global Development Group', year: 2025, url: 'https://www.postgresql.org/docs/current/logical-replication.html' },
  { title: 'Debezium documentation', by: 'Debezium project', year: 2025, url: 'https://debezium.io/documentation/' },
];

const MAPPING = `@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <https://example.org/shop#> .

<#OrderMap>
  rr:logicalTable [ rr:tableName "orders" ] ;
  # 기본키로 IRI를 만든다: 같은 행은 언제 다시 변환해도 같은 IRI가 된다
  rr:subjectMap [ rr:template "https://example.org/order/{id}" ; rr:class ex:Order ] ;
  rr:predicateObjectMap [ rr:predicate ex:status ; rr:objectMap [ rr:column "status" ] ] ;
  rr:predicateObjectMap [
    rr:predicate ex:customer ;
    rr:objectMap [ rr:template "https://example.org/customer/{customer_id}" ]
  ] .`;

const MAPPING_EN = MAPPING.replace('# 기본키로 IRI를 만든다: 같은 행은 언제 다시 변환해도 같은 IRI가 된다', '# IRIs come from the primary key: the same row always yields the same IRI');

const UPDATE = `PREFIX ex: <https://example.org/shop#>

# 주문 1042의 상태가 paid → refunded로 바뀐 변경 이벤트 하나
DELETE { <https://example.org/order/1042> ex:status "paid" }
INSERT { <https://example.org/order/1042> ex:status "refunded" }
WHERE  { <https://example.org/order/1042> ex:status "paid" }`;
const UPDATE_EN = UPDATE.replace('# 주문 1042의 상태가 paid → refunded로 바뀐 변경 이벤트 하나', '# one change event: order 1042 went from paid to refunded');

export const POSTS: Post[] = [
  {
    slug: 'r2rml-real-time',
    published: '2026-12-03',
    updated: '2026-12-03',
    tags: ['R2RML', 'CDC', 'SPARQL', 'OBDA', 'knowledge graph'],
    about: [{ name: 'R2RML', sameAs: 'https://www.w3.org/TR/r2rml/' }, { name: 'Change data capture', sameAs: 'https://en.wikipedia.org/wiki/Change_data_capture' }, { name: 'Knowledge graph', sameAs: 'https://en.wikipedia.org/wiki/Knowledge_graph' }],
    cover: {
      ko: '/blog/r2rml-real-time/cover-ko.png', en: '/blog/r2rml-real-time/cover-en.png',
      alt: { ko: 'RDB에서 트리플 저장소로 가는 세 갈래: 가상화(지연 0), 일괄 구체화(갱신 주기), CDC(수 초)', en: 'Three paths from a relational database to RDF: virtualisation (zero lag), batch materialisation (refresh interval), CDC (seconds)' },
    },
    ko: {
      title: 'R2RML로 RDB를 연결할 때 실시간성은 어떻게 보장하나',
      seoTitle: 'R2RML 실시간 연동: 가상화, 일괄 구체화, 변경분 반영(CDC) 비교',
      lede: '온톨로지를 만드는 회사가 운영 RDB의 데이터를 실시간으로 분석하고 싶을 때, 매번 트리플을 전부 다시 만들어 넣어야 할까요? 그렇지 않습니다. R2RML 매핑을 쓰는 방식은 세 가지이고, 실시간성은 그중 무엇을 고르느냐로 정해집니다.',
      description: 'R2RML로 RDB를 지식 그래프에 연결할 때 실시간성을 보장하는 세 가지 방식(가상화, 일괄 구체화, CDC)을 지연, 추론, 운영 DB 부하로 비교하고, 결정적 IRI와 증분 추론 같은 CDC의 전제 조건을 예제 매핑과 SPARQL로 설명합니다.',
      published: '2026-12-03',
      updated: '2026-12-03',
      keywords: ['R2RML', '실시간', 'CDC', '변경 데이터 캡처', '가상 지식 그래프', 'OBDA', 'Ontop', 'Debezium', '증분 추론', 'SPARQL UPDATE', 'RDB to RDF'],
      blocks: [
        { key: '한 줄로: 지연 0초가 필요하면 가상화(질의를 SQL로 바꿔 RDB에서 바로 실행), 추론까지 필요하면 바뀐 행만 트리플로 바꿔 넣는 CDC, 하루 늦어도 되면 일괄 구체화를 씁니다. 실무에서는 앞의 둘을 섞는 경우가 가장 많습니다.' },
        { qa: { title: '짧은 답', items: [
          { q: 'R2RML로 연결하면 데이터가 바뀔 때마다 트리플을 전부 다시 만들어야 하나요?', a: '아니요. 그건 일괄 구체화 방식이고 실시간 요구에는 맞지 않습니다. 가상화는 트리플을 아예 만들지 않고, CDC는 바뀐 행에서 나온 트리플만 지우고 넣습니다.' },
          { q: '지연이 전혀 없어야 하면 어떻게 하나요?', a: '가상화를 씁니다. Ontop 같은 엔진이 SPARQL 질의를 매핑에 따라 SQL로 바꿔 RDB에서 바로 실행하므로, 답은 늘 RDB의 현재 상태입니다. 대신 추론은 OWL 2 QL 수준까지이고 질의 부하가 운영 DB로 갑니다.' },
          { q: '추론 결과까지 실시간이어야 하면요?', a: 'CDC로 바뀐 행만 반영하고, 추론 결과도 바뀐 부분만 다시 계산합니다. RDFox처럼 증분 추론을 지원하는 엔진을 쓰거나, 영향받는 부분만 재추론하도록 직접 만듭니다. 지연은 보통 수 초입니다.' },
          { q: 'CDC를 쓰기 위한 전제는 무엇인가요?', a: '두 가지입니다. 기본키로 IRI를 만들어 같은 행이 늘 같은 IRI가 되어야 하고(결정적 IRI), 행이 지워지거나 바뀔 때 그 행에서 유도된 추론까지 거둘 방법이 있어야 합니다.' },
          { q: '고객에게 무엇부터 물어봐야 하나요?', a: '얼마나 최신이어야 하는지(0초, 수 초, 하루), 추론이 필요한지, 운영 DB에 질의 부하를 줘도 되는지 세 가지입니다.' },
        ] } },

        { h: 'R2RML은 무엇을 정하나', id: 'r2rml' },
        { p: '[R2RML](https://www.w3.org/TR/r2rml/)은 관계형 데이터베이스의 테이블과 열을 RDF 트리플로 옮기는 규칙을 적는 W3C 표준 언어입니다. 이 표준은 "어떤 행이 어떤 트리플이 되는가"만 정하고, 그 변환을 언제 하는지는 정하지 않습니다. 그래서 같은 매핑 파일을 질의할 때 쓸 수도, 주기적으로 쓸 수도, 바뀐 행에만 쓸 수도 있고, 실시간성은 이 선택에서 나옵니다.' },
        { code: MAPPING, lab: '이 매핑을 분석 도구에서 열기' },
        { fig: 'r2rml-modes' },

        { h: '1. 가상화: 트리플을 만들지 않는다', id: 'virtualisation' },
        { p: '매핑을 질의할 때만 씁니다. SPARQL 질의가 들어오면 엔진이 매핑을 보고 SQL로 바꿔 RDB에서 바로 실행합니다. 이를 가상 지식 그래프(VKG) 또는 OBDA라고 부르며, [Ontop](https://doi.org/10.3233/SW-160217), Morph-RDB, Stardog의 virtual graph가 이 방식입니다.' },
        { ul: [
          '실시간성: 가장 확실합니다. 답이 늘 RDB의 현재 상태라서 지연이 0입니다.',
          '추론의 한계: 질의를 고쳐 쓰는 방식이라 [OWL 2 QL](https://www.w3.org/TR/owl2-profiles/#OWL_2_QL) 수준까지만 됩니다. 규칙으로 새 사실을 만들어 두고 그 위에서 다시 추론하는 일(예: 이행 관계를 여러 단계 따라가 만든 분류)은 그대로 옮기기 어렵습니다.',
          '성능: 만들어지는 SQL의 품질에 달려 있습니다. 경로 질의나 여러 단계의 조인이 많으면 운영 DB에 부하가 그대로 갑니다.',
        ] },

        { h: '2. 일괄 구체화: 주기적으로 전부 다시 만든다', id: 'batch' },
        { p: 'R2RML로 테이블 전체를 트리플로 바꿔 저장소에 넣고, 밤마다 같은 일을 반복합니다. 구현이 가장 쉽고 어떤 추론 엔진이든 쓸 수 있습니다. 하지만 지연이 갱신 주기만큼이라 실시간 요구에는 맞지 않습니다. "데이터가 바뀔 때마다 트리플을 다시 만들어 넣는" 방식이 바로 이것입니다.' },

        { h: '3. 변경분 반영(CDC): 바뀐 행만 트리플로', id: 'cdc' },
        { p: '실시간 분석 요구에 보통 쓰는 방식이며 지연은 수 초 수준입니다. 순서는 다음과 같습니다.' },
        { ul: [
          'RDB의 변경 로그를 받습니다. PostgreSQL의 [논리 복제](https://www.postgresql.org/docs/current/logical-replication.html)나 [Debezium](https://debezium.io/documentation/) 같은 CDC 도구가 행 단위 변경(삽입, 수정, 삭제)을 이벤트로 내보냅니다.',
          '바뀐 행 하나에만 같은 R2RML 매핑을 적용해, 옛 행과 새 행에서 나오는 트리플을 각각 만듭니다.',
          '둘의 차이만 [SPARQL 1.1 Update](https://www.w3.org/TR/sparql11-update/)의 `DELETE … INSERT …`로 저장소에 반영합니다.',
          '추론 결과도 바뀐 부분만 다시 계산합니다.',
        ] },
        { code: UPDATE },
        { fig: 'r2rml-cdc' },
        { p: '이 방식에는 전제가 두 가지 있습니다. 첫째, IRI가 결정적이어야 합니다. 위 매핑처럼 기본키로 IRI를 만들어야(`rr:template "…/order/{id}"`) 지울 트리플을 정확히 찾을 수 있습니다. 행 번호나 무작위 값으로 IRI를 만들면 옛 트리플을 찾을 길이 없습니다.' },
        { p: '둘째, 삭제와 재추론의 범위가 어려운 부분입니다. 행 하나가 지워지거나 바뀌면 그 행에서 유도된 추론까지 거둬야 하는데, 같은 사실을 다른 근거로도 유도할 수 있다면 남겨야 합니다. 그림의 `:ActiveCustomer`처럼요. 데이터베이스 분야에서는 이를 증분 뷰 유지라고 부르며, 일단 지울 후보를 넉넉히 지운 뒤 다른 근거가 있는 것을 다시 유도하는 [DRed](https://doi.org/10.1145/170035.170066) 계열 알고리즘이 오래 쓰였습니다. RDFox는 이를 개선한 [Backward/Forward 알고리즘](https://doi.org/10.1609/aaai.v29i1.9409)을 엔진 안에서 지원합니다.' },

        { h: '세 방식 비교', id: 'compare' },
        { table: { head: ['', '가상화', '일괄 구체화', 'CDC'], rows: [
          ['지연', '0', '갱신 주기(예: 하루)', '수 초'],
          ['추론', 'OWL 2 QL까지(질의 고쳐 쓰기)', '제한 없음', '제한 없음, 증분 추론 필요'],
          ['운영 DB 부하', '질의마다 SQL 실행', '갱신할 때 전체 읽기', '변경 로그만 읽음'],
          ['구현 난이도', '중간(매핑과 SQL 튜닝)', '낮음', '높음(삭제, 재추론, 순서 보장)'],
          ['대표 도구', 'Ontop, Morph-RDB, Stardog virtual graph', 'R2RML 처리기 + 트리플 저장소', 'Debezium·논리 복제 + 매핑 + 증분 추론 엔진'],
        ] } },

        { h: '실무에서는 섞어 쓴다', id: 'hybrid' },
        { p: '가장 흔한 형태는 둘을 섞는 것입니다. 최신성이 중요한 조회는 가상화로 원천 RDB를 직접 보고, 추론이 필요한 분석은 CDC로 구체화한 저장소에서 봅니다. 둘을 한 질의에서 합쳐야 하면 [SPARQL 연합 질의](https://www.w3.org/TR/sparql11-federated-query/)의 `SERVICE`로 묶을 수 있습니다.' },
        { fig: 'r2rml-choose' },

        { h: '고객에게 먼저 물어볼 세 가지', id: 'questions' },
        { ul: [
          '얼마나 최신이어야 하나요? 0초, 수 초, 하루 중 어디인지에 따라 방식이 갈립니다.',
          '추론이 필요한가요? 상위 클래스 정도면 가상화로도 되고, 규칙으로 새 사실을 쌓아야 하면 구체화가 필요합니다.',
          '운영 DB에 질의 부하를 줘도 되나요? 안 된다면 가상화 대신 CDC로 복제한 쪽을 봅니다.',
        ] },
        { note: '이 허브의 [분석 도구](/make/check)에서 R2RML 매핑 파일을 Turtle로 붙여 넣으면 구조를 읽고 SPARQL로 살펴볼 수 있습니다. 바뀐 값만 반영하고 규칙을 다시 실행하는 흐름은 [공장 설비 모니터](/cases/plant-monitor)에서 볼 수 있습니다.' },
        { refs: R2RML_REFS },
      ],
    },
    en: {
      title: 'Keeping an R2RML-mapped database real time',
      seoTitle: 'Real-time R2RML: virtualisation vs batch materialisation vs change data capture',
      lede: 'A company building an ontology wants to analyse live data from its operational relational database. Does every change mean regenerating all the triples? No. There are three ways to use an R2RML mapping, and which one you pick decides how fresh the answers are.',
      description: 'Three ways to keep a relational database mapped with R2RML up to date in a knowledge graph (virtualisation, batch materialisation and CDC), compared on latency, reasoning and load on the production database, with the prerequisites of CDC (deterministic IRIs, incremental reasoning) shown in a mapping and a SPARQL update.',
      published: '2026-12-03',
      updated: '2026-12-03',
      keywords: ['R2RML', 'real time', 'change data capture', 'CDC', 'virtual knowledge graph', 'OBDA', 'Ontop', 'Debezium', 'incremental reasoning', 'SPARQL Update', 'RDB to RDF'],
      blocks: [
        { key: 'In one line: for zero lag use virtualisation (rewrite queries into SQL and run them on the database); when you also need reasoning, use CDC and turn only the changed rows into triples; if a day of lag is fine, batch materialisation is enough. Most production setups combine the first two.' },
        { qa: { title: 'Short answers', items: [
          { q: 'With R2RML, do all triples have to be regenerated whenever the data changes?', a: 'No. That is batch materialisation, and it does not meet real-time needs. Virtualisation creates no triples at all, and CDC deletes and inserts only the triples that come from changed rows.' },
          { q: 'What if there must be no lag at all?', a: 'Use virtualisation. An engine such as Ontop rewrites each SPARQL query into SQL through the mapping and runs it on the database, so answers always reflect its current state. Reasoning is limited to about OWL 2 QL, and the query load lands on the production database.' },
          { q: 'What if inferred results must be real time too?', a: 'Apply changes through CDC and recompute only the affected inferences, either with an engine that supports incremental reasoning, such as RDFox, or with your own targeted re-reasoning. Lag is usually a few seconds.' },
          { q: 'What does CDC require?', a: 'Two things: IRIs built from primary keys so that a row always maps to the same IRI (deterministic IRIs), and a way to withdraw inferences derived from a row when it changes or disappears.' },
          { q: 'What should we ask the customer first?', a: 'How fresh answers must be (zero, seconds, a day), whether reasoning is needed, and whether the production database may take query load.' },
        ] } },

        { h: 'What R2RML decides, and what it does not', id: 'r2rml' },
        { p: '[R2RML](https://www.w3.org/TR/r2rml/) is the W3C language for writing how tables and columns of a relational database become RDF triples. It defines which row becomes which triple, not when the conversion runs. The same mapping file can be applied at query time, on a schedule, or only to changed rows, and that choice is what sets freshness.' },
        { code: MAPPING_EN, lab: 'Open this mapping in the analyser' },
        { fig: 'r2rml-modes' },

        { h: '1. Virtualisation: create no triples', id: 'virtualisation' },
        { p: 'The mapping is used only at query time. When a SPARQL query arrives, the engine rewrites it into SQL through the mapping and runs it on the database. This is called a virtual knowledge graph (VKG) or ontology-based data access (OBDA); [Ontop](https://doi.org/10.3233/SW-160217), Morph-RDB and Stardog virtual graphs work this way.' },
        { ul: [
          'Freshness: the strongest guarantee. Answers always reflect the current database, so lag is zero.',
          'Reasoning: because it works by rewriting queries, it reaches about [OWL 2 QL](https://www.w3.org/TR/owl2-profiles/#OWL_2_QL). Materialising new facts with rules and reasoning over them again (for example, classifications built by following a transitive relation several steps) does not carry over directly.',
          'Performance: depends on the SQL produced. Path queries and multi-step joins put their full load on the production database.',
        ] },

        { h: '2. Batch materialisation: rebuild everything on a schedule', id: 'batch' },
        { p: 'R2RML turns every table into triples, the result is loaded into a store, and the job runs again every night. It is the easiest to build and works with any reasoner. But lag equals the refresh interval, so it does not meet real-time needs. This is the "regenerate the triples whenever the data changes" approach.' },

        { h: '3. Change data capture: turn only changed rows into triples', id: 'cdc' },
        { p: 'This is the usual answer to real-time analytics, with lag of a few seconds. The steps:' },
        { ul: [
          'Read the database change log. PostgreSQL [logical replication](https://www.postgresql.org/docs/current/logical-replication.html) or a CDC tool such as [Debezium](https://debezium.io/documentation/) emits row-level changes (insert, update, delete) as events.',
          'Apply the same R2RML mapping to that one row, producing the triples of the old row and of the new row.',
          'Write only the difference to the store with a [SPARQL 1.1 Update](https://www.w3.org/TR/sparql11-update/) `DELETE … INSERT …`.',
          'Recompute only the inferences that change.',
        ] },
        { code: UPDATE_EN },
        { fig: 'r2rml-cdc' },
        { p: 'Two prerequisites. First, IRIs must be deterministic. Build them from the primary key, as in the mapping above (`rr:template "…/order/{id}"`), so the triples to delete can be found exactly. IRIs made from row numbers or random values leave no way to find the old triples.' },
        { p: 'Second, the scope of deletion and re-reasoning is the hard part. When a row changes or disappears, inferences derived from it must be withdrawn, but a fact that other evidence still supports must stay, like `:ActiveCustomer` in the figure. Databases call this incremental view maintenance; the [DRed](https://doi.org/10.1145/170035.170066) family of algorithms over-deletes candidates and then re-derives those with other support. RDFox implements an improved [Backward/Forward algorithm](https://doi.org/10.1609/aaai.v29i1.9409) inside the engine.' },

        { h: 'The three compared', id: 'compare' },
        { table: { head: ['', 'Virtualisation', 'Batch materialisation', 'CDC'], rows: [
          ['Lag', 'zero', 'refresh interval (e.g. a day)', 'seconds'],
          ['Reasoning', 'up to OWL 2 QL (query rewriting)', 'unrestricted', 'unrestricted, needs incremental reasoning'],
          ['Load on production DB', 'SQL for every query', 'full read at each refresh', 'reads the change log only'],
          ['Effort', 'medium (mapping and SQL tuning)', 'low', 'high (deletes, re-reasoning, ordering)'],
          ['Typical tools', 'Ontop, Morph-RDB, Stardog virtual graphs', 'R2RML processor + triple store', 'Debezium or logical replication + mapping + incremental reasoner'],
        ] } },

        { h: 'In practice, combine them', id: 'hybrid' },
        { p: 'The most common setup mixes the two: lookups that must be current go through virtualisation to the source database, and analysis that needs reasoning runs on a store kept up to date by CDC. When one query needs both, the `SERVICE` keyword of [SPARQL federated query](https://www.w3.org/TR/sparql11-federated-query/) joins them.' },
        { fig: 'r2rml-choose' },

        { h: 'Three questions to ask first', id: 'questions' },
        { ul: [
          'How fresh must answers be? Zero, seconds or a day point to different approaches.',
          'Is reasoning needed? Superclasses are fine with virtualisation; accumulating new facts with rules needs materialisation.',
          'May the production database take query load? If not, query a CDC replica instead of virtualising.',
        ] },
        { note: 'Paste an R2RML mapping (it is Turtle) into the [analyser](/make/check) to read its structure and explore it with SPARQL. The [plant equipment monitor](/cases/plant-monitor) shows the pattern of applying only new values and re-running rules.' },
        { refs: R2RML_REFS },
      ],
    },
  },
];

// 대표 글: 예전의 "왜 온톨로지인가" 화면(/why)을 옮겨 온 글. 목록 맨 앞에 고정한다.
POSTS.unshift({
  slug: 'why-ontology',
  featured: true,
  published: '2026-12-01',
  updated: '2026-12-03',
  tags: ['ontology', 'knowledge graph', 'RAG', 'GraphRAG', 'semantic layer'],
  about: [
    { name: 'Ontology (information science)', sameAs: 'https://en.wikipedia.org/wiki/Ontology_(information_science)' },
    { name: 'Knowledge graph', sameAs: 'https://en.wikipedia.org/wiki/Knowledge_graph' },
    { name: 'Retrieval-augmented generation', sameAs: 'https://en.wikipedia.org/wiki/Retrieval-augmented_generation' },
  ],
  cover: {
    ko: '/blog/why-ontology/cover-ko.png', en: '/blog/why-ontology/cover-en.png', ja: '/blog/why-ontology/cover-ja.png', 'zh-Hans': '/blog/why-ontology/cover-zh-Hans.png',
    alt: {
      ko: '세 시스템이 cust_id, client_no, user_ref로 따로 적은 고객이 정의가 붙은 하나의 개념 :Customer로 모인다',
      en: 'Three systems name the customer cust_id, client_no and user_ref; all three point to one defined concept, :Customer',
      ja: '三つのシステムが cust_id、client_no、user_ref と別々に書いた顧客が、定義付きの一つの概念 :Customer にまとまる',
      'zh-Hans': '三个系统分别用 cust_id、client_no、user_ref 记录的客户，汇合到带定义的同一个概念 :Customer',
    },
  },
  ko: WHY_PAGES.ko, en: WHY_PAGES.en, 'zh-Hans': WHY_PAGES['zh-Hans'], ja: WHY_PAGES.ja,
});

// 예전에 따로 있던 화면(/patterns, /persistent-iris)을 옮겨 온 글. 옛 주소는 next.config.mjs에서 이 글로 영구 이동한다.
POSTS.push(
  {
    slug: 'ontology-design-patterns',
    published: '2026-12-03',
    updated: '2026-12-03',
    tags: ['ontology design pattern', 'n-ary relation', 'part-whole', 'QUDT', 'SKOS'],
    about: [{ name: 'Ontology design pattern', sameAs: 'https://en.wikipedia.org/wiki/Ontology_engineering' }, { name: 'Web Ontology Language', sameAs: 'https://www.w3.org/OWL/' }],
    cover: {
      ko: '/blog/ontology-design-patterns/cover-ko.png', en: '/blog/ontology-design-patterns/cover-en.png',
      alt: { ko: '관계를 노드로 만드는 n항 관계 패턴: 고용 노드가 사람, 조직, 역할, 기간을 잇는다', en: 'The n-ary relation pattern: an Employment node links a person, an organisation, a role and a period' },
    },
    ko: PATTERN_PAGES.ko, en: PATTERN_PAGES.en, 'zh-Hans': PATTERN_PAGES['zh-Hans'], ja: PATTERN_PAGES.ja,
  },
  {
    slug: 'persistent-iris',
    published: '2026-12-03',
    updated: '2026-12-03',
    tags: ['persistent identifier', 'w3id', 'PURL', 'content negotiation', 'versioning'],
    about: [{ name: 'Persistent identifier', sameAs: 'https://en.wikipedia.org/wiki/Persistent_identifier' }, { name: 'Internationalized Resource Identifier', sameAs: 'https://en.wikipedia.org/wiki/Internationalized_Resource_Identifier' }],
    cover: {
      ko: '/blog/persistent-iris/cover-ko.png', en: '/blog/persistent-iris/cover-en.png',
      alt: { ko: '영구 IRI는 그대로 두고, 리디렉션이 가리키는 호스트만 바뀐다', en: 'The persistent IRI stays the same; only the host it redirects to changes' },
    },
    ko: IRI_PAGES.ko, en: IRI_PAGES.en, 'zh-Hans': IRI_PAGES['zh-Hans'], ja: IRI_PAGES.ja,
  },
);

// NVIDIA Auto Ontology가 화제가 된 뒤 쓴 글. 그쪽 저장소가 바뀌면 글의 숫자와 기능 설명을 다시 확인한다.
POSTS.push({
  slug: 'auto-ontology-vs-owl',
  published: '2026-12-07',
  updated: '2026-12-07',
  tags: ['NVIDIA Auto Ontology', 'OWL', 'semantic layer', 'text-to-SQL', 'SKOS'],
  about: [
    { name: 'NVIDIA Auto Ontology', sameAs: 'https://github.com/NVIDIA/auto-ontology' },
    { name: 'Web Ontology Language', sameAs: 'https://www.w3.org/OWL/' },
    { name: 'Semantic layer', sameAs: 'https://en.wikipedia.org/wiki/Semantic_layer' },
  ],
  cover: {
    ko: '/blog/auto-ontology-vs-owl/cover-ko.png', en: '/blog/auto-ontology-vs-owl/cover-en.png',
    alt: {
      ko: '왼쪽은 용어를 테이블의 열과 SQL로 잇는 시맨틱 레이어, 오른쪽은 개념을 IRI로 만들고 공개 어휘에 잇는 OWL 온톨로지',
      en: 'Left, a semantic layer that ties a term to table columns and SQL; right, an OWL ontology that gives the concept an IRI and links it to a public vocabulary',
    },
  },
  ko: AUTO_ONTOLOGY_PAGES.ko, en: AUTO_ONTOLOGY_PAGES.en,
});

export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug);
// 화면 언어로 쓴 글이 있으면 그것을, 없으면 한국어(ko 화면)나 영어를 쓴다.
export const postLang = (post: Post, locale: Locale): Locale => (post[locale] ? locale : locale === 'ko' ? 'ko' : 'en');
export const postPage = (post: Post, locale: Locale): Page => post[postLang(post, locale)]!;
export const postLocales = (post: Post): Locale[] => (['en', 'ko', 'zh-Hans', 'ja'] as Locale[]).filter((l) => post[l]);
export const postCover = (post: Post, locale: Locale) => { const l = post.cover[locale] ? locale : locale === 'ko' ? 'ko' : 'en'; return { url: post.cover[l]!, alt: post.cover.alt[l] ?? post.cover.alt.en }; };
// 목록 순서: 대표 글을 맨 앞에, 나머지는 새 글부터.
export const orderedPosts = () => [...POSTS].sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.published.localeCompare(a.published));
// 읽는 시간: 영어는 분당 220단어, 한·중·일은 분당 500자로 어림한다.
export function postMinutes(post: Post, locale: Locale) {
  const text = postPage(post, locale).blocks.map((b) => ('p' in b ? b.p : 'ul' in b ? b.ul.join(' ') : 'key' in b ? b.key : 'qa' in b ? b.qa.items.map((x) => x.q + x.a).join(' ') : 'table' in b ? b.table.rows.flat().join(' ') : 'h' in b ? b.h : '')).join(' ');
  const l = postLang(post, locale);
  return Math.max(2, Math.round(l === 'en' ? text.split(/\s+/).length / 220 : text.replace(/\s/g, '').length / 500) + 1);
}
// 글의 날짜는 하루 단위이므로 시각대 표기 없이 그 언어의 긴 날짜 형식으로 쓴다.
export const postDate = (d: string, locale: Locale) => new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
