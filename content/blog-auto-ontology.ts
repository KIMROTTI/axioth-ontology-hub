// 블로그 글: NVIDIA Auto Ontology가 말하는 온톨로지와 OWL 온톨로지의 차이.
// 저장소 내용은 2026-12-07의 main(63383ad)을 읽고 적었다. 숫자와 기능이 바뀌면 updated와 함께 고친다.
import type { Page } from './pages';

const REFS = [
  { title: 'NVIDIA Auto Ontology (GitHub repository, README and docs/architecture.md)', by: 'NVIDIA', year: 2026, url: 'https://github.com/NVIDIA/auto-ontology' },
  { title: 'Apache Ossie converters', by: 'Apache Software Foundation', year: 2026, url: 'https://github.com/apache/ossie-converters' },
  { title: 'BIRD-Interact: interactive text-to-SQL benchmark', by: 'BIRD team', year: 2025, url: 'https://bird-interact.github.io/' },
  { title: 'BEAVER: an enterprise text-to-SQL benchmark', by: 'BEAVER team', year: 2025, url: 'https://beaverbench.github.io/' },
  { title: 'OWL 2 Web Ontology Language Document Overview (Second Edition)', by: 'W3C', year: 2012, url: 'https://www.w3.org/TR/owl2-overview/' },
  { title: 'SKOS Simple Knowledge Organization System Reference', by: 'W3C', year: 2009, url: 'https://www.w3.org/TR/skos-reference/' },
  { title: "A Benchmark to Understand the Role of Knowledge Graphs on Large Language Model's Accuracy for Question Answering on Enterprise SQL Databases", by: 'Juan Sequeda, Dean Allemang, Bryon Jacob', year: 2023, url: 'https://doi.org/10.48550/arxiv.2311.07509' },
];

const TURTLE = `@prefix :       <https://example.org/shop#> .
@prefix owl:    <http://www.w3.org/2002/07/owl#> .
@prefix rdfs:   <http://www.w3.org/2000/01/rdf-schema#> .
@prefix skos:   <http://www.w3.org/2004/02/skos/core#> .
@prefix schema: <https://schema.org/> .

:Product a owl:Class ;
  rdfs:label "제품"@ko , "Product"@en ;
  skos:altLabel "item"@en , "stock item"@en ;
  skos:definition "판매하는 물품"@ko ;
  # 공개 어휘와는 뜻을 들이지 않고 연결만 한다
  skos:closeMatch schema:Product .

:OrderLine a owl:Class ;
  owl:disjointWith :Product .

:product a owl:ObjectProperty ;
  rdfs:domain :OrderLine ;
  rdfs:range  :Product .`;

const TURTLE_EN = TURTLE
  .replace('rdfs:label "제품"@ko , "Product"@en', 'rdfs:label "Product"@en')
  .replace('skos:definition "판매하는 물품"@ko', 'skos:definition "A good offered for sale"@en')
  .replace('# 공개 어휘와는 뜻을 들이지 않고 연결만 한다', '# link to the public vocabulary without taking on its meaning');

export const AUTO_ONTOLOGY_PAGES: { ko: Page; en: Page } = {
  ko: {
    title: 'NVIDIA Auto Ontology의 "온톨로지"는 OWL 온톨로지와 무엇이 다른가',
    seoTitle: 'NVIDIA Auto Ontology와 OWL 온톨로지 비교: 시맨틱 레이어와 공유 어휘',
    lede: 'NVIDIA가 공개한 Auto Ontology가 화제입니다. 그런데 이 도구가 만드는 "온톨로지"는 OWL로 적는 온톨로지와 목적도 형식도 다릅니다. 둘이 각각 무엇을 하고, 언제 무엇을 쓰는지 정리했습니다.',
    description: 'NVIDIA Auto Ontology는 회사 DB 위에 질문을 SQL로 바꾸기 위한 시맨틱 레이어를 자동으로 만듭니다. OWL 온톨로지와 저장 형식, 추론, 공개 표준 재사용을 비교하고 함께 쓰는 방법을 설명합니다.',
    published: '2026-12-07',
    updated: '2026-12-07',
    keywords: ['NVIDIA Auto Ontology', '온톨로지', 'OWL', '시맨틱 레이어', 'text-to-SQL', 'MCP', 'Apache Ossie', 'SKOS', '지식 그래프'],
    blocks: [
      { key: '한 줄로: Auto Ontology는 회사 데이터베이스 하나 위에, 에이전트가 질문을 정확한 SQL로 바꾸도록 돕는 시맨틱 레이어를 자동으로 만듭니다. OWL 온톨로지는 개념의 뜻을 논리로 적고 공개 표준과 연결해, 시스템과 조직을 넘어 공유합니다. 둘은 경쟁하기보다 서로를 보완합니다.' },
      { qa: { title: '짧은 답', items: [
        { q: 'Auto Ontology는 무엇인가요?', a: 'NVIDIA가 2026년 11월에 Apache-2.0으로 공개한 라이브러리입니다. 스키마, 메타데이터, 쿼리 이력을 읽어 초안을 만들고, 전문가가 검수한 뒤, MCP·CLI·API로 에이전트에 제공합니다. 첫 용도는 text-to-SQL입니다.' },
        { q: 'OWL이나 RDF로 저장하나요?', a: '아니요. 개념(term), 열 속성, SQL 속성(계산식), 조인 관계를 Postgres에 저장하고 pgvector로 검색합니다. 다른 도구와 주고받을 때는 Apache Ossie YAML을 씁니다.' },
        { q: '그럼 온톨로지가 아닌가요?', a: '넓은 뜻(개념과 관계에 대한 공유된 명세)으로는 온톨로지입니다. 다만 논리 공리와 추론, 전 세계에서 통하는 IRI는 없습니다. 한 회사의 데이터베이스에 맞춘 의미 계층에 가깝습니다.' },
        { q: '무엇을 써야 하나요?', a: '질문을 SQL로 정확히 바꾸는 것이 목적이고 데이터가 한 회사 안에 있으면 Auto Ontology가 바로 맞습니다. 여러 조직이나 표준과 데이터를 잇고, 뜻을 논리로 검사하고, 다른 곳에서 재사용하게 하려면 OWL 온톨로지가 필요합니다.' },
      ] } },

      { h: '왜 지금 화제인가', id: 'why-now' },
      { p: 'NVIDIA는 2026년 11월 [Auto Ontology](https://github.com/NVIDIA/auto-ontology)를 오픈소스로 공개했고, 12월 7일 기준 GitHub 스타가 약 19,500개입니다. README는 "답이 빨라도 매출 숫자가 틀리면 소용없다"는 에이전트의 신뢰성 문제에서 시작하고, 대화형 text-to-SQL 벤치마크 [BIRD-Interact](https://bird-interact.github.io/)와 [BEAVER](https://beaverbench.github.io/)에서 1위라고 밝힙니다.' },
      { p: '온톨로지가 LLM의 데이터 질의 정확도를 높인다는 연구는 전부터 있었습니다. 예를 들어 [Sequeda 외(2023)](https://doi.org/10.48550/arxiv.2311.07509)는 기업 SQL 데이터베이스 질의응답에서 지식 그래프를 거치면 GPT-4의 정답률이 16.7%에서 54.2%로 올랐다고 보고했습니다. Auto Ontology는 이 아이디어를 바로 설치해 쓸 수 있게 만든 셈입니다.' },

      { h: 'Auto Ontology가 만드는 것', id: 'what-it-builds' },
      { p: 'README는 온톨로지가 답해야 할 질문 여섯 가지를 들고, 각각을 다음 요소로 채웁니다.' },
      { table: { head: ['질문', '요소', 'Auto Ontology에서'], rows: [
        ['무슨 뜻인가', '개념(Term)', '고객, 송장 항목 같은 용어와 설명, 동의어'],
        ['어디에 있나', '매핑', '용어의 속성을 실제 테이블과 열에 연결'],
        ['무엇과 이어지나', '관계', '테이블 간 조인. 선언된 키에 더해, 데이터로 확인한 추론 관계'],
        ['어떻게 계산하나', '지표', '검토된 SQL 계산식. 같은 지표를 늘 같은 방식으로 계산'],
        ['어디서 왔나', '계보', '용어와 속성의 원천 테이블과 열, 답마다 실행한 SQL'],
        ['믿고 써도 되나', '인증', '전문가가 검수한 이름, 설명, 속성에 표시'],
      ] } },
      { p: '만드는 과정은 두 단계입니다. 먼저 테이블마다 값을 샘플링하고, 언어 모델이 외래키 후보와 열 설명, 용어 이름과 동의어를 제안합니다. 이어서 테이블 사이를 보며 외래키를 잇는데, 언어 모델이 고른 후보를 실제 값으로 다시 확인합니다. 외래키 열의 값이 대상 키의 값에 들어 있는지 보고, 두 열을 조인했을 때 행이 나와야 저장합니다.' },

      { h: 'OWL 온톨로지와 무엇이 다른가', id: 'compare' },
      { table: { head: ['', 'Auto Ontology', 'OWL 온톨로지'], rows: [
        ['목적', '질문을 정확한 SQL로 바꾸기', '개념의 뜻을 정하고 시스템·조직 사이에서 공유하기'],
        ['범위', '연결한 데이터베이스', '한 분야나 여러 조직'],
        ['저장 형식', 'Postgres 테이블 + pgvector, 교환은 Ossie YAML', 'RDF(Turtle, RDF/XML 등), W3C 표준'],
        ['식별자', '시스템 안의 ID', '전역 IRI(웹 주소)'],
        ['뜻의 표현', '자연어 설명, 동의어, SQL 계산식', '클래스 계층, 정의역·치역, 서로소 같은 논리 공리'],
        ['추론', '없음. 언어 모델이 검색 결과를 읽고 판단', '추론기로 숨은 사실과 모순을 찾음'],
        ['공개 표준 재사용', '공개 코드에서 찾을 수 없음', 'Schema.org, FIBO, SKOS 등과 연결하거나 재사용'],
        ['만드는 방식', '스키마에서 자동 초안, 전문가가 인증', '주로 사람이 설계, 도구가 보조'],
      ] } },
      { p: '마지막 두 줄이 가장 큰 차이입니다. 2026년 12월 7일의 공개 코드에서 Schema.org나 FIBO 같은 공개 어휘가 나오는 곳은 지표를 제안하는 프롬프트의 예시 한 줄뿐이었고, 용어를 공개 어휘에 연결하는 단계는 찾을 수 없었습니다. 한 회사 안에서는 충분하지만, 다른 회사나 공공 데이터와 뜻을 맞추려면 그 연결을 따로 만들어야 합니다.' },

      { h: '같은 개념을 OWL로 적으면', id: 'owl-example' },
      { p: 'Auto Ontology에서 "제품(Stock Item)"은 설명과 동의어가 붙은 용어이고, 실제 테이블의 열과 계산식에 연결됩니다. OWL에서는 같은 개념을 전역 IRI로 만들고, 공개 어휘와의 관계와 논리 제약(여기서는 주문 항목과 제품이 서로 겹치지 않는다는 서로소)을 함께 적습니다.' },
      { code: TURTLE },
      { p: '`skos:closeMatch`는 두 개념이 가깝다고 연결만 하고, 상대 어휘의 공리는 들여오지 않습니다. 여러 출처의 용어를 섞을 때 설계의 일관성을 지키면서 다른 시스템과 통하게 하는 방법입니다.' },

      { h: '함께 쓰는 법', id: 'together' },
      { ul: [
        '공유할 개념은 OWL로 정의합니다. 회사 밖과 맞춰야 하는 용어(고객, 제품, 거래)는 공개 어휘에 연결해 둡니다.',
        '데이터베이스 접근은 Auto Ontology에 맡깁니다. 용어 설명과 동의어를 OWL 정의에서 가져오면, 두 계층이 같은 뜻을 씁니다.',
        '교환 형식을 확인합니다. Auto Ontology는 Ossie로 내보낼 때 용어를 개념(ontology.yaml)과 매핑(mapping.yaml)으로 따로 냅니다. 이것을 OWL과 오가게 하는 변환은 아직 직접 만들어야 합니다.',
      ] },

      { h: '온톨로지를 만드는 사람이 빌려 올 만한 것', id: 'ideas' },
      { ul: [
        '값으로 확인한 관계: 이름만 보고 외래키를 추측하지 않고, 실제 값이 겹치는지와 조인 결과로 확인합니다. 연속된 ID처럼 우연히 겹치는 경우도 따로 다룹니다.',
        '답할 수 있는지 먼저 검사: 질문에 나온 개념이 온톨로지에 얼마나 있는지 비율로 보여 주고, 빠진 개념을 알려 줍니다. 역량 질문으로 온톨로지를 검증하는 방식과 같은 생각입니다.',
        '자동 초안과 인증의 구분: 기계가 제안한 것과 전문가가 확인한 것을 나눠 표시하고, 다시 생성해도 사람이 고친 것은 지킵니다.',
      ] },
      { note: '이 허브의 [데이터에서 만들기](/make/from-data)는 SQL 스키마에서 OWL 초안과 R2RML 매핑을 만들고, 용어마다 공개 온톨로지의 재사용 후보를 찾아 "가까운 것", "하위 클래스", "같은 것" 가운데 하나로 연결합니다. [역량 질문 만들기](/make/questions)에서는 온톨로지가 답해야 할 질문을 먼저 정할 수 있습니다.' },
      { refs: REFS },
    ],
  },
  en: {
    title: 'How the "ontology" in NVIDIA Auto Ontology differs from an OWL ontology',
    seoTitle: 'NVIDIA Auto Ontology vs OWL ontologies: semantic layer and shared vocabulary',
    lede: 'NVIDIA\'s Auto Ontology is getting a lot of attention. The "ontology" it builds, though, differs from one written in OWL in both purpose and form. Here is what each does, and when to use which.',
    description: 'NVIDIA Auto Ontology generates a semantic layer over a company database so agents can turn questions into SQL. This post compares it with OWL ontologies on storage, reasoning and reuse of public standards, and shows how to use them together.',
    published: '2026-12-07',
    updated: '2026-12-07',
    keywords: ['NVIDIA Auto Ontology', 'ontology', 'OWL', 'semantic layer', 'text-to-SQL', 'MCP', 'Apache Ossie', 'SKOS', 'knowledge graph'],
    blocks: [
      { key: 'In one line: Auto Ontology generates a semantic layer over one company\'s databases so an agent can turn questions into correct SQL. An OWL ontology states what concepts mean in logic and links them to public standards, so the meaning can be shared across systems and organisations. The two complement each other more than they compete.' },
      { qa: { title: 'Short answers', items: [
        { q: 'What is Auto Ontology?', a: 'A library NVIDIA released under Apache-2.0 in November 2026. It drafts an ontology from schemas, metadata and query history; experts review it; and it serves the result to agents over MCP, CLI and API. Its first use case is text-to-SQL.' },
        { q: 'Does it store OWL or RDF?', a: 'No. It stores terms, column attributes, SQL attributes (calculations) and joins in Postgres, searched with pgvector. For exchange with other tools it uses Apache Ossie YAML.' },
        { q: 'So is it not an ontology?', a: 'In the broad sense, a shared specification of concepts and relations, it is. It has no logical axioms, no reasoning and no globally resolvable IRIs, though. It is closer to a semantic layer fitted to one company\'s databases.' },
        { q: 'Which should I use?', a: 'If the goal is turning questions into correct SQL over data inside one company, Auto Ontology fits directly. If you need to connect data across organisations or standards, check meaning with logic, or let others reuse your concepts, you need an OWL ontology.' },
      ] } },

      { h: 'Why it is in the news', id: 'why-now' },
      { p: 'NVIDIA open-sourced [Auto Ontology](https://github.com/NVIDIA/auto-ontology) in November 2026; by 7 December it had about 19,500 GitHub stars. Its README starts from agent reliability ("a revenue metric answered faster is worth nothing if the number is wrong") and reports first place on the interactive text-to-SQL benchmarks [BIRD-Interact](https://bird-interact.github.io/) and [BEAVER](https://beaverbench.github.io/).' },
      { p: 'Research had already shown that ontologies make LLM queries over data more accurate. [Sequeda et al. (2023)](https://doi.org/10.48550/arxiv.2311.07509), for example, found that going through a knowledge graph raised GPT-4\'s accuracy on enterprise SQL question answering from 16.7% to 54.2%. Auto Ontology packages that idea into something you can install.' },

      { h: 'What Auto Ontology builds', id: 'what-it-builds' },
      { p: 'The README lists six questions an ontology must answer and fills each with an element.' },
      { table: { head: ['Question', 'Element', 'In Auto Ontology'], rows: [
        ['What does it mean?', 'Concept (term)', 'A term such as Customer or Invoice Line, with a description and synonyms'],
        ['Where is it?', 'Mapping', 'Ties each term\'s attributes to real tables and columns'],
        ['What is connected?', 'Relationship', 'Joins between tables: declared keys, plus inferred links confirmed against the data'],
        ['How do I calculate it?', 'Metric', 'Reviewed SQL, so every answer computes a measure the same way'],
        ['Where does it come from?', 'Lineage', 'Source tables and columns of each term, and the SQL behind each answer'],
        ['Should I use it?', 'Certification', 'Marks names, descriptions and attributes an expert has reviewed'],
      ] } },
      { p: 'It builds in two passes. Per table, it samples values, and a language model proposes foreign key candidates, column descriptions, term names and synonyms. Across tables, it links foreign keys and re-checks the model\'s picks against the data: the foreign key column\'s values must be contained in the target key\'s values, and joining the two must return rows before the link is stored.' },

      { h: 'How it differs from an OWL ontology', id: 'compare' },
      { table: { head: ['', 'Auto Ontology', 'OWL ontology'], rows: [
        ['Purpose', 'Turn questions into correct SQL', 'Fix what concepts mean and share them across systems and organisations'],
        ['Scope', 'The connected databases', 'A field, or several organisations'],
        ['Storage', 'Postgres tables + pgvector; Ossie YAML for exchange', 'RDF (Turtle, RDF/XML and others), a W3C standard'],
        ['Identifiers', 'IDs inside the system', 'Global IRIs (web addresses)'],
        ['How meaning is stated', 'Text descriptions, synonyms, SQL calculations', 'Class hierarchies, domains and ranges, disjointness and other axioms'],
        ['Reasoning', 'None; a language model reads search results and decides', 'A reasoner finds implied facts and contradictions'],
        ['Reuse of public standards', 'Not found in the public code', 'Links to or reuses Schema.org, FIBO, SKOS and others'],
        ['How it is built', 'Drafted from schemas, certified by experts', 'Mostly designed by people, with tool support'],
      ] } },
      { p: 'The last two rows are the biggest difference. In the public code as of 7 December 2026, public vocabularies such as Schema.org and FIBO appear only as one example in the prompt that suggests metrics; we found no step that links terms to a public vocabulary. That is enough inside one company, but matching meaning with another company or with public data needs that link built separately.' },

      { h: 'The same concept in OWL', id: 'owl-example' },
      { p: 'In Auto Ontology, a product (Stock Item) is a term with a description and synonyms, tied to real columns and calculations. In OWL the same concept gets a global IRI, and its relations to public vocabularies and its logical constraints (here, that an order line and a product never overlap) are written down with it.' },
      { code: TURTLE_EN },
      { p: '`skos:closeMatch` only links two concepts as close; it does not bring in the other vocabulary\'s axioms. It is a way to stay interoperable when mixing terms from many sources while keeping your own design coherent.' },

      { h: 'Using them together', id: 'together' },
      { ul: [
        'Define shared concepts in OWL. Link the terms that must match the outside world (customer, product, transaction) to public vocabularies.',
        'Leave database access to Auto Ontology. If term descriptions and synonyms come from the OWL definitions, both layers use the same meaning.',
        'Check the exchange format. When exporting to Ossie, Auto Ontology writes the terms as concepts (ontology.yaml) and a separate mapping (mapping.yaml). Moving between that and OWL still takes a converter you write yourself.',
      ] },

      { h: 'Ideas worth borrowing for ontology builders', id: 'ideas' },
      { ul: [
        'Relations confirmed by values: do not guess a foreign key from a name; check that real values overlap and that the join returns rows. Handle chance overlaps, such as consecutive IDs, separately.',
        'Check answerability first: show what share of the concepts in a question the ontology covers, and name the missing ones. It is the same idea as validating an ontology with competency questions.',
        'Separate drafts from certified elements: mark what a machine proposed apart from what an expert confirmed, and keep human edits when regenerating.',
      ] },
      { note: 'This hub\'s [From data](/make/from-data) turns an SQL schema into an OWL draft and an R2RML mapping, finds reuse candidates in public ontologies for each term, and links them as a close match, a subclass or the same thing. [Competency questions](/make/questions) helps you decide first what the ontology must answer.' },
      { refs: REFS },
    ],
  },
};
