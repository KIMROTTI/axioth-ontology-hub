# 설계 결정 기록 (ADR)

Axioth에서 내린 중요한 결정과 그 이유를 남긴다. 코드는 "무엇을 했는지"를 보여 주지만, 왜 그렇게 했고 무엇을 하지 않기로 했는지는 남기지 않는다.

## 목록

| 번호 | 제목 | 상태 | 날짜 |
| --- | --- | --- | --- |
| [0001](0001-record-decisions.md) | 결정을 ADR로 남긴다 | 채택됨 | 2026-12-09 |
| [0002](0002-no-database.md) | 데이터베이스 없이 미리 만든 파일로 운영한다 | 채택됨 | 2026-12-08 |
| [0003](0003-agent-first-mcp.md) | 에이전트 연결은 읽기 전용 MCP로 먼저 제공한다 | 채택됨 | 2026-12-08 |
| [0004](0004-positioning.md) | 런타임이 아니라 시맨틱 엔지니어링 도구로 자리 잡는다 | 제안됨 | 2026-12-09 |
| [0005](0005-build-order.md) | 있는 자산으로 검증할 수 있는 것부터 만든다 | 제안됨 | 2026-12-09 |
| [0006](0006-cli.md) | CLI는 공개 API를 감싸는 얇은 클라이언트로 만든다 | 제안됨 | 2026-12-09 |
| [0007](0007-one-engine.md) | 브라우저와 CI에서 같은 SPARQL·SHACL 엔진을 쓴다 | 제안됨 | 2026-12-09 |
| [0008](0008-schema-import.md) | 앱 스키마에서 의미 모델 초안을 만든다 | 제안됨 | 2026-12-09 |
| [0009](0009-package-manager.md) | 온톨로지 패키지 관리자는 조건이 맞을 때 시작한다 | 보류 | 2026-12-09 |
| [0010](0010-data-and-privacy.md) | 사용자의 스키마와 파일은 기본으로 모으지 않는다 | 채택됨 | 2026-12-09 |
| [0011](0011-question-board.md) | 직접 겪은 불편에서 시작하고, 첫 기능은 질문 보드다 | 채택됨 | 2026-12-09 |
| [0012](0012-where-features-go.md) | 질문 보드의 계산은 한 곳에 두고, 기능은 세 곳에 붙인다 | 채택됨 | 2026-12-09 |
| [0013](0013-cq-upgrade.md) | 역량 질문을 전제, 범위 문서, 품질 검사, 거꾸로 뽑기로 키운다 | 제안됨 | 2026-12-10 |
| [0014](0014-questions-to-board.md) | 역량 질문 화면과 질문 보드를 한 흐름으로 잇는다 | 채택됨 | 2026-12-10 |
| [0015](0015-make-pages.md) | 만들기의 네 화면을 "시작 둘, 점검 둘"로 정의한다 | 제안됨 | 2026-12-10 |
| [0016](0016-learn-with-ai.md) | 배우기에 "AI와 같이 배우기"를 둔다: 예시 온톨로지 하나와 선생 프롬프트 | 제안됨 | 2026-12-10 |
| [0017](0017-case-demos.md) | 사례를 목적이 있는 데모로: 누르면 사이드바가 있는 앱 하나로 뜬다 | 제안됨 | 2026-12-10 |
| [0018](0018-full-terms-on-blob.md) | 자르지 않은 용어 파일을 Blob에 온톨로지별로 두고 실행 중에 읽는다 | 0019로 대체됨 | 2026-12-10 |
| [0019](0019-terms-in-postgres.md) | 수집한 용어 전체를 Postgres(Supabase)에 둔다 | 채택됨 | 2026-12-10 |
| [0020](0020-end-to-end-flow.md) | 질문에서 질의까지를 한 작업 공간과 한 프로젝트 파일로 잇는다 | 채택됨 | 2026-12-11 |
| [0021](0021-workspace-login.md) | Workspace 로그인을 먼저 연결하고 만들기 주소는 단계별로 검토한다 | 제안됨 | 2026-12-13 |
| [0022](0022-public-tools.md) | 공개 도구 복구와 Workspace 연결 | dev 구현 | 2026-12-17 |
| [0023](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0023-public-packages.md) | 공개 패키지를 `@axioth/core`와 `axioth` 둘로 두고, CLI를 하나로 합친다 | 채택됨 | 2026-12-23 |
| [0024](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0024-read-your-database.md) | 사용자의 PostgreSQL은 사용자 컴퓨터에서 읽기 전용으로만 읽는다 | 채택됨 | 2026-12-23 |
| [0025](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0025-r2rml-executor.md) | R2RML 실행기를 직접 만들고 W3C 테스트 케이스로 확인한다 | 채택됨 | 2026-12-23 |
| [0026](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0026-local-loads.md) | 로컬 그래프는 바뀌지 않는 적재본과 포인터 하나로 둔다 | 채택됨 | 2026-12-23 |
| [0027](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0027-inference-at-load.md) | 추론은 적재할 때 한 번 돌려 파생 사실을 따로 둔다 | 채택됨 | 2026-12-23 |
| [0028](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0028-local-api.md) | 브라우저는 이 컴퓨터의 axioth에 직접 붙고, 터미널에 뜬 코드를 입력한 페이지만 읽는다 | 채택됨 | 2026-12-24 |
| [0029](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0029-cq-run-local.md) | 역량 질문의 판정은 브라우저와 로컬이 같은 코드로 하고, 추론 설정을 판정의 기준에 넣는다 | 채택됨 | 2026-12-24 |
| [0030](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0030-local-mcp.md) | 에이전트는 MCP로 모델과 로컬 그래프를 읽고, 행 값은 사람이 켠다 | 채택됨 | 2026-12-24 |
| [0031](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0031-local-llm-run.md) | 켰을 때만, 짝지은 페이지가 보낸 글 하나를 사용자의 AI로 실행한다 | 채택됨 | 2026-12-24 |
| [0032](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0032-publish-snapshot.md) | 고른 자료만, 사람이 확인한 뒤, 범위를 적어 발행한다 | 채택됨 | 2026-12-24 |
| [0033](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0033-cli-distribution.md) | CLI는 묶은 파일 하나로 나눠 주고, 판은 커밋을 말한다 | 채택됨 | 2026-12-24 |
| [0034](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0034-chatgpt-sign-in.md) | ChatGPT 요금제는 Codex 없이도, 사용자마다 발급되는 등록으로 직접 로그인해 쓴다 | 채택됨 | 2026-12-24 |
| [0035](https://github.com/axioth-ontology/axioth-engine/blob/dev/docs/adr/0035-engine-repository.md) | 프로그램과 계산 코드를 Hub에서 떼어 axioth-engine 저장소에 둔다 | 채택됨 | 2026-12-24 |

0023~0035는 `axioth` 프로그램에 관한 결정이고 [axioth-engine 저장소](https://github.com/axioth-ontology/axioth-engine/tree/dev/docs/adr)에 있다. 이 저장소의 다음 번호는 0036이고, 그 뒤로는 두 저장소가 번호를 따로 매긴다.

## 계획 한눈에 보기

0004~0009를 합친 계획이다. 각 단계는 앞 단계의 가설이 맞을 때만 진행한다.

지금 실제로 만드는 것은 0011의 질문 보드이고, 그 순서와 자리는 0012에 있다. 아래 표는 사업으로 키운다는 전제에서 세운 것이라 "제안됨"으로 남겨 두었고, 0011이 그 앞에 온다.

| 단계 | 만드는 것 | 이미 있는 자산 | 검증할 가설 | 관련 ADR |
| --- | --- | --- | --- | --- |
| 0 (완료) | 허브, 용어 검색, MCP 다섯 도구, 라벨 대조 | — | 에이전트가 IRI를 확인하러 Axioth를 부르는가 | 0002, 0003 |
| 1 | `npx axioth check`: 파일의 바깥 IRI와 주석 이름 검사 | `/api/v1/check`, 라벨 표 | 개발자가 같은 검사를 CI에서 되풀이하는가 | 0006 |
| 2 | `npx axioth test`: 역량 질문 SPARQL과 SHACL을 CI에서 실행 | 역량 질문 화면, GitHub Actions 내보내기, Oxigraph | 의미 테스트를 커밋마다 돌리는가 | 0006, 0007 |
| 3 | 스키마 가져오기: Prisma·Drizzle·SQL DDL → 재사용 후보, 초안, R2RML | "데이터로 온톨로지 만들기", `/api/draft` | 온톨로지를 모르는 개발자가 의미 모델을 원하는가 | 0008 |
| 4 | `npx axioth add`와 잠금 파일 | 상위 사슬(`brings`), 라벨 표 | 여러 프로젝트가 같은 개념 묶음을 재사용하는가 | 0009 |
| 보류 | 런타임 SDK, 팀용 클라우드 | — | 운영 환경의 의미 질의, 유료 관리 기능 수요 | 0004 |

## 쓰는 법

- 새 결정은 다음 번호로 파일을 만든다. 파일 이름은 `NNNN-짧은-영어-제목.md`.
- 상태: **제안됨**(논의 중), **채택됨**(따르고 있음), **보류**(조건이 맞을 때 다시 본다), **대체됨**(다른 ADR이 바꿈. 그 번호를 적는다).
- 채택된 ADR은 고치지 않는다. 결정을 바꿀 때는 새 ADR을 쓰고 옛 ADR의 상태를 "대체됨 → NNNN"으로 바꾼다.
- 수치와 외부 사실에는 확인한 날짜와 방법을 적는다. 확인하지 못한 것은 "확인하지 않음"이라고 쓴다.

```markdown
# NNNN. 제목

- 상태: 제안됨
- 날짜: YYYY-MM-DD

## 맥락
무엇이 문제이고, 어떤 사실과 제약이 있는가.

## 결정
무엇을 하기로 했는가. 무엇을 하지 않기로 했는가.

## 결과
좋아지는 것, 감수하는 것, 나중에 다시 볼 조건.

## 검토한 대안
고르지 않은 안과 그 이유.
```
