# Axioth Ontology Hub

공개 온톨로지를 모으고, 서로의 접점과 유사 자료를 찾고, 그래프로 읽고, 온톨로지 개념을 배우는 웹사이트.
기획 기준 문서: `docs/ontology_hub_service_draft_v0.1.md`

## 실행

```bash
npm install
npm run ingest      # 공개 카탈로그 수집 → data/*.json (수 분 소요, 네트워크 필요)
npm run build && npm start   # 또는 npm run dev
```

`npm run ingest -- --skip-obo-files --skip-lov-files` 는 정의 파일 파싱을 건너뛰어 빠르게 끝난다. `--skip-lov` 는 LOV 단계 전체를 건너뛴다.

API 키가 필요한 수집원은 `.env.local` 에 둔다(커밋 제외). 예: `BIOPORTAL_API_KEY=...`

## 구성

| 위치 | 내용 |
| --- | --- |
| `content/seeds/curated.json` | 범용 온톨로지·어휘 시드(식별자·공식 위치·분류), 컬렉션 3개 |
| `content/learn.ts` | 개념 학습 코스 6개 수업 (ko, en) |
| `scripts/ingest/run.mjs` | 수집·파싱·관계 도출·유사도 계산 |
| `scripts/ingest/similarity.mjs` | TF-IDF 토크나이저·코사인 유사도 (인제스트와 웹 서버 공용) |
| `scripts/build-messages.py` | UI 메시지 원본 표 → `messages/{locale}.json` |
| `scripts/validate/messages.mjs` | locale 간 키·매개변수 일치 검사 (`npm run validate:messages`) |
| `data/` | 인제스트 산출물: `catalog.json`, `terms/{slug}.json`, `similar.json`, `similarity-index.json`, `ingest-log.txt` |
| `src/app/[locale]/` | 화면: 홈, 온톨로지 목록·상세, 지도, 유사 자료 찾기, 논문·표준, 저장소, 컬렉션, 비교, 학습 |

## 데이터 출처와 표시 원칙

- OBO Foundry 레지스트리(메타데이터·문헌·저장소·의존 관계), 각 온톨로지의 공식 정의 파일(Turtle, RDF/XML), Crossref(DOI 서지정보).
- Linked Open Vocabularies(LOV) 덤프: 범용 어휘 목록과 LOV가 보관한 최신 버전 파일. 네임스페이스 IRI가 같은 기존 항목과는 합친다.
- 관계는 근거가 있는 것만 등록한다: 정의 파일의 `owl:imports`, 다른 네임스페이스 용어 참조 수, 레지스트리의 의존·문헌 정보.
- 유사도는 설명·용어 라벨의 단어 겹침으로 자동 계산한 **후보**이며 확인된 관계와 화면에서 구분한다.
- 파싱하지 않은 파일은 "미확인"으로 표시하고, 수집·파싱 실패는 이유와 함께 기록한다.
- Crossref에서 확인되지 않은 DOI는 등록하지 않는다.

## 기획 문서 대비 미구현

관리자·검토 워크플로와 수정 제안 접수, PostgreSQL 저장, 적용 예제 10개, 버전별 이력, 온톨로지 설명의 네 언어 번역(현재 원문 영어 + 일부 한국어 초안), 학습 코스의 ja·zh-Hans 번역, hreflang·sitemap 세부 처리.
