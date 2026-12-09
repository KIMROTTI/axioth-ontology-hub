# 0004. 런타임이 아니라 시맨틱 엔지니어링 도구로 자리 잡는다

- 상태: 제안됨
- 날짜: 2026-12-09
- 입력: 다른 AI와 나눈 경쟁 서비스 논의(2026-12-09). 아래 사실은 Axioth 쪽에서 다시 확인한 것만 적었다.

## 맥락

"온톨로지의 Prisma" 같은 개발자용 SDK를 만들자는 구상이 있었다. 범위를 시맨틱 웹 밖으로 넓히면 이미 경쟁자가 많다.

### 확인한 경쟁 현황

GitHub 별 수는 인지도의 대리 지표일 뿐이며, 사용자 수나 매출이 아니다. 2026-12-09에 GitHub API로 확인했다.

| 저장소 | 별 | 한 줄 설명(저장소 기준) | Axioth와 겹치는 곳 |
| --- | ---: | --- | --- |
| run-llama/llama_index | 53,204 | 문서 처리·검색 플랫폼 | AI의 지식 접근 |
| prisma/orm | 47,851 | TypeScript ORM | 데이터 모델 정의 |
| microsoft/graphrag | 36,978 | 그래프 기반 RAG | 비정형 데이터의 그래프화 |
| drizzle-team/drizzle-orm | 36,648 | TypeScript ORM | 데이터 모델 정의 |
| topoteretes/cognee | 33,901 | 에이전트용 AI 메모리 | 지식 모델링·검색 |
| getzep/graphiti | 33,412 | 에이전트용 실시간 지식 그래프 | 관계·시간 맥락 |
| hasura/graphql-engine | 32,123 | 데이터 위의 GraphQL API | 데이터 접근 |
| cube-js/cube | 21,361 | AI·BI용 시맨틱 레이어 | 지표의 의미 정의 |
| neo4j/neo4j | 17,545 | 그래프 데이터베이스 | 관계 모델링 |
| semantica-agi/semantica | 14,996 | 그래프 기반 시맨틱 레이어(Python) | 온톨로지 전반 |
| typedb/typedb | 4,548 | 타입 기반 데이터베이스 | 논리 모델링 |
| terminusdb/terminusdb | 3,503 | 버전 관리되는 지식 그래프 DB | 지식 관리 |
| ontop/ontop | 1,057 | RDB를 가상 RDF 그래프로 질의 | DB에 의미 연결 |
| linkml/linkml | 731 | 선언형 모델링 언어 | 의미 모델 설계 |
| INCATools/ontology-development-kit | 410 | 온톨로지 수명 주기 관리 | 의존성·모듈 추출 |
| ontodev/robot | 339 | OBO 도구 | 모듈 추출·검사 |
| nicia-ai/typegraph | 102 | TypeScript 내장 지식 그래프 | 개발자용 온톨로지 SDK |

직접 겹치는 두 곳은 README로 기능을 확인했다:

- **Semantica**: OWL·SHACL·SKOS, Datalog·Rete·SPARQL 추론, MCP 서버, CLI, REST API를 이미 제공한다(`pip install semantica`).
- **TypeGraph**: Zod로 노드·엣지를 정의하고 SQLite·PostgreSQL에 저장하며 `subClassOf`, `implies`, `inverseOf`, `disjointWith`를 지원한다(npm, Drizzle 기반).

### Axioth가 이미 가진 것

| 자산 | 위치 |
| --- | --- |
| 공개 온톨로지 약 2,300개의 용어, 이름 색인, 재사용 그래프 | 허브, `data/` |
| IRI → 이름 표 약 160만 행과 이름 대조 검사 | `describe_iris`, `check_iris` |
| MCP 서버와 HTTP API | `/api/mcp`, `/api/v1/*` |
| 역량 질문 → SPARQL 테스트, GitHub Actions 내보내기 | `/make/questions`, `src/lib/cqci.ts` |
| 브라우저 SPARQL(Oxigraph)·SHACL 검사 | `src/lib/rdfrun.ts` |
| SQL DDL → 온톨로지 초안, R2RML, 예시 RDF, 재사용 후보 | `/make/from-data`, `/api/draft` |

## 결정

Axioth는 **이미 있는 코드베이스와 온톨로지에 의미 레이어를 붙이고 검증하는 개발 도구**로 자리 잡는다. 한 줄로: "온톨로지를 배우거나 새 데이터베이스를 들이지 않고, 지금 코드에 의미를 붙이고 검사한다."

만드는 것:

- 공개 온톨로지에서 개념을 찾아 재사용하게 돕는 것(허브, MCP, 앞으로 `axioth add`)
- 의미가 맞는지 검사하는 것(`check_iris`, 앞으로 `axioth check`, `axioth test`)
- 앱 스키마에서 의미 모델 초안을 만드는 것(앞으로 스키마 가져오기)

만들지 않는 것:

- **런타임 SDK·그래프 저장소**: TypeGraph, TypeDB, Neo4j와 정면으로 겹친다.
- **GraphRAG·AI 메모리**: LlamaIndex, GraphRAG, Cognee, Graphiti가 크고 빠르다.
- **자체 추론기·질의 엔진**: Oxigraph, Ontop(R2RML로 SQL 위에서 SPARQL), 기존 추론기를 쓴다.
- **범용 시맨틱 레이어 플랫폼**: Semantica, Cube, Hasura/PromptQL과 겹친다.

소개할 때는 온톨로지 용어보다 개발자가 얻는 것을 말한다: "데이터 모델을 처음부터 설계하지 않는다", "비즈니스 규칙이 지켜지는지 CI에서 검사한다", "DB를 바꾸지 않고 의미를 연결한다".

## 결과

- Axioth만 가진 자산(정의 파일에서 직접 뽑은 용어·이름·재사용 그래프)을 중심에 둔다. SDK 자체는 차별점이 되기 어렵다는 판단이다.
- 공개 데이터라서 색인 자체는 해자가 아니다. 쌓을 수 있는 것은 "어떤 스키마에 어떤 표준 개념이 연결되는가" 같은 사용 패턴인데, 이는 동의를 받은 경우에만 모은다(0010).
- 다시 볼 조건: 단계 1~3(0005)에서 반복 사용이 확인되지 않으면 방향을 다시 정한다.

## 검토한 대안

| 자리 | 판단 |
| --- | --- |
| 온톨로지의 Prisma(타입 SDK) | TypeGraph, Semantica가 이미 있다. Axioth 자산 활용이 낮다. |
| 온톨로지의 LangChain(GraphRAG 프레임워크) | 경쟁이 가장 많다. 자산 활용이 낮다. |
| 온톨로지의 npm(패키지 관리) | 자산과 잘 맞지만 수요를 확인하지 못했다. 0009에서 조건부로 둔다. |
| 온톨로지의 SonarQube(CI 검사) | 자산과 잘 맞고 반복 사용이 생긴다. 단계 1~2로 먼저 검증한다. |
| 시맨틱 컴파일러(스키마 → 의미 레이어) | 온톨로지를 모르는 개발자로 넓힐 수 있다. 단계 3으로 검증한다. |

## 확인하지 않은 것

- 각 경쟁 제품의 실제 설치 난이도, 성능, 활성 사용자, 유료 전환율.
- 일반 개발자가 의미 모델에 돈을 낼 의사. 위 자리 평가(수요, 경쟁 강도)는 측정이 아니라 가설이다.
- 다음 단계 전에 Semantica, TypeGraph, Ontop을 같은 PostgreSQL 모델(예: 카페 주문)에 적용해 비교해 보는 것을 권한다.
