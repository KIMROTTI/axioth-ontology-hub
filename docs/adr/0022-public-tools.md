# 0022 공개 도구 복구와 Workspace 연결

2026-12-17 · dev 구현. ADR 0021의 로그인 링크는 유지한다.

## 조사와 결정

Hub dbf830d와 모노레포 b5cd72f의 페이지, 별칭, 사이드바, 분석기 구현을 대조했다. Hub 03155b8과 0d6a246에서 질문과 분석 주소가 바뀌었고 3482bc9에서 만들기 메뉴가 사라졌다. 실제 작업 화면은 남아 있었다. 주소와 브라우저 초안을 유지한 채 상단에 도구를 복구한다. 아래 L은 네 언어 코드다.

| Hub 공개 경로 | Workspace 경로 | 제공 범위와 경계 |
| --- | --- | --- |
| /L/make | /make/도구?locale=L | Hub는 목록을 표시한다. Workspace는 도구별 로그인 후 이동을 유지한다. |
| /L/make/flow | /build/flow | 질문, 검토, 개념과 관계, SHACL, 샘플과 SPARQL, 프로젝트 JSON. Workspace의 /tools/flow는 현재 프로젝트 목록으로 이동한다. |
| /L/make/questions | /build/questions | 역량 질문과 범위, 패널 검토, 초안과 질문 JSON 내보내기. AI와 근거 검색에는 서버 설정이 필요하다. |
| /L/make/from-data | /build/from-data | SQL DDL과 샘플로 초안, 클래스와 속성 편집, Turtle, R2RML, N-Triples, 예시 질의. 카탈로그 비교와 AI는 선택한 경우 사용한다. |
| /L/make/board | /build/board | 질문, 질의, 모델, 제약, 데이터 대조와 HTML 보고서. |
| /L/make/check | /build/check | 구조, 계층, 그래프, 품질, 문서 생성, 용어 대조와 SSSOM. tab=query, convert, sparql로 트리플 탐색, 형식 변환, SPARQL을 연다. |
| /L/make/check?local=1 | /tools/check | Workspace의 로컬 검사 기능을 Hub에 추가했다. Axioth v1 JSON은 모델과 데이터를 RDF로 읽는다. 두 번째 RDF와 클래스·속성별 이름을 대조한다. 첫 300개에 대해 최대 3개 후보를 제안한다. 매핑은 사람이 선택한다. 전체 그래프 변경점 비교는 제공하지 않는다. |
| /L/mcp | /build/mcp | 공개 카탈로그 MCP 안내. 비공개 프로젝트 권한과 무관하다. |
| /L/make/from-data | /tools/ddl, /tools/ontology, /tools/r2rml | 생성 자체는 공개한다. 저장한 프로젝트 목록과 개별 초안 미리보기는 Workspace에 유지한다. |

Hub /L/tools는 저장소 색인이다. /L/compare, /L/similar, /L/map, /L/terms, /L/kits는 공개 카탈로그의 탐색 기능으로 유지한다. 과거 /L/questions, /L/lab/questions, /L/lab, /L/lab/from-data도 연결한다. /L/lab 아래 두 데모는 사례로 이동한다. Workspace 프로젝트 안의 파일 동기화, 관계·공리·SHACL·근거, CQ와 실행 기록, 모델·매핑 저장, 설정과 Studio 진입은 프로젝트 범위에 남긴다.

## 데이터 경계

- 로컬 비교는 입력 파일을 카탈로그 분석·정렬 API로 전송하지 않는다. 일반 분석은 기존과 같이 공개 카탈로그와 대조하기 위해 분석 정보를 전송한다. 외부 파일 주소 가져오기와 AI는 별도 서버 기능이다.
- 통합 작업대의 이어가기 버튼은 누른 시점의 v1 프로젝트를 새 탭으로 전달한다. 양쪽에서 출처와 창을 확인한다. 주소, 쿼리, 서버 저장소에 초안을 넣지 않는다. 5 MiB 한도와 5분 대기를 적용한다. 받는 쪽에서 승인하면 해당 탭 초안만 교체한다. 기존 프로젝트에는 자동 저장하지 않는다.
- 그 밖의 도구는 기존 질문·프로젝트 파일, SQL 원문과 생성물, 보드 입력 파일을 사용한다. 로그인만으로 Hub 저장소를 읽지 않는다. 초안 자동 전달은 통합 작업대에 한정한다.
- 기존 Workspace 바로가기를 유지해 저장해 둔 초안과 기존 링크를 열 수 있게 한다. 공통 패키지 추출은 양쪽 파일 호환성 테스트를 먼저 확보한 뒤 검토한다.

## 확인

Hub의 pnpm validate:messages, pnpm test:cli, Next 빌드와 scripts/validate/workspace-login.mjs를 실행한다. 모노레포 apps/workspace/docs/hub-build.md에 두 서버 통합 검사 절차를 기록했다.
