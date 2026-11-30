# 공개 온톨로지 탐색 서비스 기획 및 개발 초안

| 항목 | 내용 |
| --- | --- |
| 문서 버전 | 0.1 |
| 작성일 | 2026-11-30 |
| 상태 | 개발 착수를 위한 서비스 초안 |
| 서비스 가칭 | Ontology Hub |
| 문서 언어 | 한국어 |
| 서비스 지원 언어 | 영어 en, 중국어 간체 zh-Hans, 일본어 ja, 한국어 ko |
| 핵심 범위 | 공개 온톨로지 정의, 논문·표준, GitHub·도구의 탐색과 연결 |

## 1. 목적과 사용 방법

공개된 온톨로지와 어휘를 찾고, 정의와 연구 근거를 이해하며, 실제 프로젝트에서 사용할 자료까지 확인할 수 있는 웹사이트를 구축한다. 핵심 이용자는 기존 온톨로지를 재사용하려는 연구자와 개발자다.

온톨로지별 상세 페이지에 공식 정의 파일, 클래스·속성 설명, 관련 논문·표준, 공식 저장소, 활용 예제, 버전과 출처를 연결한다. 영어·중국어·일본어·한국어로 탐색하고 설명을 읽을 수 있도록 UI와 콘텐츠의 다국어 구조를 초기 설계에 포함한다.

이 문서는 제품 기획, 데이터 모델, 화면, 다국어 처리, 수집·검토 절차, 개발 작업과 인수 기준의 기준 문서다. 수량과 기능은 구축 목표이며 실제 자료 수집, 번역 검수, 서비스 구현이 완료되었다는 뜻이 아니다. 작업자는 15장의 작업 순서와 16장의 완료 기준을 기준으로 구현 범위를 나눈다.

### 1.1 사용자 요청으로 확정된 사항

- 공개 온톨로지 정의들을 모으는 서비스를 기획한다.
- 온톨로지에 관련 논문과 GitHub 자료를 연결한다.
- 개발 작업을 진행할 수 있는 Markdown 문서를 제공한다.
- 영어, 중국어, 일본어, 한국어를 지원한다.
- 새로운 언어를 추가할 수 있는 로컬라이제이션 구조를 적용한다.

### 1.2 작업을 진행하기 위한 기본 가정

아래 항목은 변경 가능한 기획 기본값이며 사용자 확정 사항과 구분한다.

| 항목 | 기본값 | 변경 시 영향 |
| --- | --- | --- |
| 서비스 공개 범위 | 외부 공개, 읽기는 로그인 없이 제공 | 사내 전용 전환 시 인증·배포 정책 조정 |
| 주요 사용자 | 연구자·개발자 | 입문자 중심 전환 시 가이드 비중 확대 |
| 중국어 문자 체계 | 간체 zh-Hans | 번체는 zh-Hant를 별도 locale로 추가 |
| 기본 UI 언어 | 영어 en | 최초 진입 언어 및 UI fallback 기준 변경 |
| 등록 방식 | 운영자 편집 및 외부 제출 후 검토 | 직접 공개 기여는 별도 권한 설계 필요 |
| 초기 규모 | 온톨로지·어휘 50개, 적용 예제 10개, 컬렉션 3개 | 수집·검수·번역 작업량 변경 |
| 화면 범위 | 데스크톱·모바일 대응 웹 | 모바일 앱은 후속 검토 |
| 운영 목적 | 공개 연구·개발 지원 | 과금·상업화 기능은 후속 범위 |

## 2. 서비스 방향과 참고 사례

### 2.1 제공 가치

| 사용자 목적 | 제공 결과 |
| --- | --- |
| 필요한 자원 발견 | 분야·사용 목적에 맞는 온톨로지 후보 |
| 정의 이해 | 핵심 클래스·속성·관계와 현지화된 설명 |
| 적용 가능성 판단 | 범위·형식·버전·라이선스 표기·의존 관계 비교 |
| 연구 근거 확인 | 소개·확장·활용·평가 논문과 공식 표준 |
| 사용 시작 | 정의 파일·공식 저장소·검토된 예제로 이동 |

서비스의 핵심은 목적별 설명, 확인된 자료 연결, 실제 적용 예제다. 한국어 설명을 포함한 네 언어의 콘텐츠는 동일한 원문과 근거를 바탕으로 관리한다.

### 2.2 선행 사례와 참고할 요소

| 사례 | 확인된 제공 내용 | 적용할 요소 |
| --- | --- | --- |
| [LOV](https://lov.linkeddata.es/dataset/about) | RDF 어휘·온톨로지와 클래스·속성 탐색 | 범용 검색, 어휘 간 관계와 용어 중심 탐색 |
| [OBO Foundry의 OBI 상세](https://obofoundry.org/ontology/obi.html) | 정의 파일·대표 논문·공식 GitHub·라이선스·활용 사례 | 온톨로지 상세 페이지의 기본 구성 |
| [OntoPortal](https://ontoportal.org/) | 용어 계층, 매핑, 버전, 검색, API | 전체 정의 탐색으로 확장할 때 재사용 검토 |
| [OLS](https://github.com/EBISPOT/ols4) | 온톨로지·용어 접근, API, 공개 구현 | 용어 검색과 계층 탐색의 구현 참고 |
| [DBpedia Archivo](https://www.dbpedia.org/resources/archivo/) | 발견·수집·버전 보관·검사 결과 | 버전별 정의와 확인 상태 관리 |
| [H–SeTIS](https://h-setis.cnr.it/) | 문화유산 분야 의미 자원과 관련 문헌 | 분야별 큐레이션과 자료 유형 분류 |
| [OntoUML/UFO Catalog](https://github.com/OntoUML/ontouml-models) | 개념 모델·다이어그램·RDF 표현·참고문헌 | 모델, 표현 파일, 근거 문헌의 연결 |

OBO Foundry 등에서 정의·논문·저장소 연결이 이미 제공된다. 신규 서비스의 차별화는 다국어 해설, 목적별 비교, 관계의 근거, 재사용 예제의 일관성에 둔다. 위 사례의 기능 확인은 공식 문서와 저장소를 기준으로 하며, 각 서비스를 설치·성능 검증했다는 의미는 아니다.

논문과 구현 연결은 [Hugging Face Paper Pages](https://huggingface.co/docs/hub/paper-pages)와 [Papers with Code 재구축 프로젝트](https://github.com/huggingface/paperswithcode)도 참고할 수 있다. 후자는 [제작자의 2026년 재출시 안내](https://huggingface.co/blog/nielsr/paperswithcode-launch)가 있는 별도 재구축 프로젝트로 구분한다.

## 3. 수집 대상과 초기 범위

### 3.1 자료 유형

| 유형 코드 | 의미 | 초기 처리 |
| --- | --- | --- |
| ontology | 클래스·속성·공리 등을 정의한 온톨로지 | 중심 자원 |
| vocabulary | 특정 목적의 어휘 또는 정보모델 | 중심 자원 |
| concept_scheme | 분류체계·시소러스 등 | 메타데이터·공식 링크 등록 |
| shapes | SHACL 등의 제약 정의 | 관련 자원으로 연결 |
| paper | 학술 논문 | 서지정보와 원문 링크 |
| standard | 표준·공식 명세 | 명세·버전·상태와 링크 |
| repository | GitHub 등 소스 저장소 | 역할과 공식성 근거 표시 |
| tool | 파서·검증기·에디터 등 | 지원 대상·사용 목적 표시 |
| example | 적용 예제 | 사용 버전·코드·설명·검증 기록 |

자료 유형과 파일 형식은 별도 필드로 관리한다. Turtle이라는 형식만으로 온톨로지·제약 규칙·실제 인스턴스 데이터를 동일 유형으로 취급하지 않는다. 개념 모델이나 데이터셋을 등록할 때에도 온톨로지 정의와 구분한다.

### 3.2 P0 필수 범위

- 온톨로지·어휘 중심의 목록, 검색, 필터, 상세 페이지.
- 논문·표준 및 저장소·도구 탐색과 자원 간 연결.
- 선택한 2~4개 온톨로지 비교.
- 분야별 컬렉션 3개.
- 관리자 편집, 검토, 공개, 보관 처리 및 수정 제안 접수.
- DOI·저장소 메타데이터 보완과 외부 링크 상태 확인.
- 승인된 파일의 제한적 RDF 파싱과 기본 클래스·속성 목록.
- 네 언어 UI, 콘텐츠 번역 관리, 누락 번역 처리, 다국어 검색.
- 초기 온톨로지·어휘 50개 및 적용 예제 10개.

50개는 중복 URL이나 논문·저장소를 합산한 개수가 아니라 독립적인 온톨로지·어휘 카탈로그 항목 수다. 동일 자원의 네 언어판과 여러 버전을 각각 한 개로 세지 않는다. 실제로 없는 논문이나 저장소를 수량 충족을 위해 추가하지 않는다.

### 3.3 P1 확장 후보

- 전체 클래스·속성에 대한 통합 검색과 확장된 계층 탐색.
- 상세 버전 차이, 의존 관계 시각화, 매핑 탐색.
- 로그인 이용자의 개인 컬렉션과 변경 알림.
- 공개 API, JSON-LD·RDF 메타데이터 내보내기.
- 근거를 제시하는 자연어 검색과 추천.
- 중국어 번체 및 추가 언어.

### 3.4 초기 범위 밖

전체 온톨로지 통합 추론, 자동 공리 생성, 자동 동치 판정, 임의 SPARQL 실행 환경, 논문 PDF·저장소 전체 미러링, 결제·구독, 완전한 공동 온톨로지 편집기는 별도 과제로 다룬다.

## 4. 사용자와 핵심 이용 흐름

### 4.1 역할

| 역할 | 허용 작업 |
| --- | --- |
| 방문자 | 검색·열람·비교·외부 자료 이동·자료 및 수정 제안 |
| 편집자 | 초안 작성·메타데이터 수정·번역 초안·검토 요청 |
| 검토자·관리자 | 관계와 번역 검토·공개·보관·수집 작업 관리 |

초기에는 편집자와 검토자를 같은 운영자가 맡을 수 있다. 공개 변경의 수행자와 시각은 기록한다. 일반 이용자 계정과 소셜 기능은 P0의 필수 조건으로 두지 않는다.

### 4.2 대표 흐름

1. 목적 기반 탐색: 검색어 입력 → 후보 목록 → 범위·형식·자료 유무 확인 → 비교 → 정의 파일·근거 문헌·저장소로 이동.
2. 논문에서 정의 찾기: 논문 제목 또는 DOI 검색 → 연결된 온톨로지 확인 → 논문이 설명하는 버전 확인 → 정의와 예제 확인.
3. 저장소에서 근거 찾기: 저장소 검색 → 공식 정의·도구·예제 역할 확인 → 연결된 온톨로지와 문헌 확인.
4. 분야별 학습: 컬렉션 선택 → 각 자원의 역할 확인 → 적용 예제 → 필요 자원 선택.
5. 자료 등록: URL·IRI·DOI 제출 → 메타데이터 후보 생성 → 운영자 검토 → 필요한 번역 준비 → 공개.

## 5. 메뉴와 화면 설계

### 5.1 메뉴와 경로

아래 경로의 locale은 en, zh-Hans, ja, ko 중 하나다. 자원 slug는 언어와 독립적으로 유지한다.

| 화면 | 경로 예 | 주요 내용 |
| --- | --- | --- |
| 홈 | /ko | 통합 검색·컬렉션·최근 확인 자원·대표 예제 |
| 온톨로지 탐색 | /ko/ontologies | 이름·개념·목적 검색과 필터 |
| 온톨로지 상세 | /ko/ontologies/prov-o | 개요·정의·문헌·파일·예제·관계 |
| 논문·표준 | /ko/publications | 서지정보·문헌 유형·연결 자원 |
| 문헌 상세 | /ko/publications/{slug} | 원제·인용·관계·대상 버전 |
| 저장소·도구 | /ko/tools | 저장소 및 소프트웨어 탐색 |
| 저장소·도구 상세 | /ko/tools/{slug} | 역할·지원 자원·공식성 근거 |
| 컬렉션 | /ko/collections | 목적별 자원 묶음 |
| 컬렉션 상세 | /ko/collections/{slug} | 목적·구성 자원·선정 이유 |
| 활용 가이드·예제 | /ko/guides | 읽기·활용·질의 예제 |
| 예제 상세 | /ko/guides/{slug} | 버전·코드·실행 조건·설명 |
| 비교 | /ko/compare?ids={ids} | 2~4개 자원의 항목별 비교 |
| 자료 등록 | /ko/submit | URL·DOI·IRI·설명·등록 유형 |
| 관리자 | /ko/admin | 초안·관계·번역·수집·검토 관리 |

### 5.2 첫 화면과 검색 결과

첫 화면은 검색과 목적별 탐색을 중심으로 구성한다. 검색창 아래에 온톨로지, 논문·표준, 저장소·도구를 선택하는 탭을 둔다. 컬렉션, 최근 확인 자원, 대표 예제를 이어서 표시한다.

검색 결과 카드는 이름·약칭, 한 문장 설명, 분야·목적, 자료 유형, 파일 형식, 라이선스 확인 상태, 문헌·저장소·예제 유무, 최근 확인일을 표시한다. 등록 자료 수와 같은 수치는 실제 데이터에서 계산한다.

필터는 분야, 사용 목적, 자료 유형, 파일 형식, 라이선스 표기, 공식 저장소 유무, 문헌·예제 유무, 자원 원문 언어, 번역 제공 언어로 구성한다. 기본 정렬은 관련성이고 이름·최근 등록·최근 확인 정렬을 추가한다.

### 5.3 상세 페이지

| 영역 | 필수 정보 | 동작 |
| --- | --- | --- |
| 상단 | 이름·약칭·요약·IRI·유형·관리 주체 | 원문·비교·공식 자료 진입 |
| 개요 | 목적·범위·주요 활용 상황·공식 사이트 | 원문과 번역 구분 |
| 정의 | 클래스·속성·설명·대표 관계 | 목록 검색·페이지 나눔·원문 이동 |
| 논문·표준 | 제목·저자·연도·DOI·관계 유형 | 문헌 원문·인용정보 이동 |
| 파일·저장소 | 버전·형식·파일 위치·저장소 역할 | 공식 다운로드·저장소 이동 |
| 사용 예제 | 상황·사용 용어·RDF·질의·검증 환경 | 예제 상세·코드 복사 |
| 관계·이력 | imports·확장·매핑·변경·출처 | 관련 자원·근거 확인 |

자료가 없는 영역은 미등록 또는 미확인 상태를 표시한다. 아직 실행하지 않은 파싱·검증을 성공 배지로 표시하지 않는다. 지원하지 않는 파일 형식은 원문 링크와 지원 상태를 안내한다.

### 5.4 비교

목적·범위, 핵심 정의, 표현 언어, 파일 형식, 의존 관계, 대상 파일의 라이선스 표기, 대표 근거, 문서·예제, 버전·확인일을 비교한다. 대체 후보와 함께 사용할 자원을 구분할 수 있는 설명을 제공한다. 서로 다른 역할의 자원을 단일 품질 점수로 평가하지 않는다.

## 6. 기능 요구사항

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| FR-01 | 이름·약칭·설명·IRI·DOI·검토된 별칭으로 자원 검색 | P0 |
| FR-02 | 분야·목적·유형·형식·언어·자료 유무 필터 | P0 |
| FR-03 | 온톨로지 상세와 원문·번역·확인 상태 표시 | P0 |
| FR-04 | 논문·표준 및 저장소·도구 목록·상세 | P0 |
| FR-05 | 관계 유형·근거·확인 상태를 가진 다대다 연결 | P0 |
| FR-06 | 2~4개 자원 비교와 비교 상태 유지 | P0 |
| FR-07 | 운영자가 편집하는 분야별 컬렉션 | P0 |
| FR-08 | 버전·출처·실행 조건이 있는 적용 예제 | P0 |
| FR-09 | 관리자 초안·검토·공개·보관 및 수정 제안 | P0 |
| FR-10 | 메타데이터 보완·외부 링크·파일 상태 확인 | P0 |
| FR-11 | 지원 파일의 제한적 파싱과 클래스·속성 추출 | P0 |
| FR-12 | 네 언어 UI·콘텐츠·검색·fallback·번역 상태 | P0 |
| FR-13 | 전체 용어 검색·상세 계층·버전 차이 | P1 |
| FR-14 | 사용자 컬렉션·알림·공개 API·RDF 내보내기 | P1 |

## 7. 다국어 및 로컬라이제이션

### 7.1 지원 언어

| 언어 | locale | 선택 메뉴 표기 | 메시지 파일 |
| --- | --- | --- | --- |
| 영어 | en | English | messages/en.json |
| 중국어 간체 | zh-Hans | 简体中文 | messages/zh-Hans.json |
| 일본어 | ja | 日本語 | messages/ja.json |
| 한국어 | ko | 한국어 | messages/ko.json |

중국어는 간체를 초기 기본값으로 가정한다. zh-Hant를 추후 독립적으로 추가할 수 있어야 한다. zh-Hans는 간체 문자 체계를 지정하는 BCP 47 언어 태그다. 언어 선택에는 국가 깃발 대신 언어 이름을 사용한다. 근거: [W3C 언어 태그 안내](https://www.w3.org/International/articles/language-tags/).

### 7.2 번역 범위와 출시 기준

| 대상 | P0 공개 기준 |
| --- | --- |
| UI 전체 | 주요 공개 화면과 관리자 핵심 흐름의 메뉴·버튼·입력·오류·빈 결과·로딩·권한 안내를 네 언어로 제공 |
| 온톨로지·어휘 50개 | 사이트가 작성하는 짧은 소개와 사용 목적을 네 언어로 검토 완료 |
| 핵심 자원 10개 | 범위·핵심 개념·적용 설명을 네 언어로 검토 완료 |
| 적용 예제 10개 | 예제의 상황·설명·실행 안내를 네 언어로 제공; 코드와 식별자는 공유 |
| 컬렉션 3개 | 제목·설명·자원 선정 이유를 네 언어로 제공 |
| 외부 원문 전체 | 논문 전문·표준 전문·모든 용어 정의의 전문 번역은 P0 대상 밖 |

자체 콘텐츠 번역 수량은 기획 목표다. 개발 중 미리보기와 이후 추가되는 자료에는 fallback을 적용할 수 있지만, 이를 위 초기 콘텐츠의 번역 완료로 집계하지 않는다. UI만 번역한 상태를 전체 P0 완료로 처리하지 않는다.

### 7.3 UI 메시지

- UI 문자열은 메시지 키로 관리하고 화면 컴포넌트에 특정 언어의 문장을 직접 넣지 않는다.
- 기준 메시지 키와 각 locale의 키 집합이 같아야 한다.
- 변수 이름과 메시지 형식의 유효성을 CI에서 확인한다.
- 문장을 문자열 조각으로 이어 붙이지 않고 매개변수·복수형을 지원하는 메시지 포맷을 사용한다.
- 운영 중 예외적인 누락은 영어로 대체하고, 원시 메시지 키는 사용자 화면에 노출하지 않는다.
- API는 기계 판독 가능한 오류 코드와 매개변수를 반환하고 UI가 안내 문구를 현지화한다.
- 추가 locale은 등록 설정·메시지 파일·번역 데이터 추가로 확장한다. 화면별 조건문으로 언어를 분기하지 않는다.

분야·사용 목적·자료 유형·관계 유형·검토 상태 등 통제된 메타데이터는 언어 독립적인 코드·ID로 저장하고, 표시 라벨과 검색 별칭을 언어별로 관리한다. API 필터는 코드·ID를 사용하며 언어 전환이 필터 값을 바꾸지 않는다. 라이선스 식별자·파일 형식·표준 약어는 유지하고 설명만 현지화한다. 표시 라벨은 기존 메시지 사전이나 공통 분류 사전으로 관리할 수 있으며 유형별 별도 테이블을 요구하지 않는다.

### 7.4 콘텐츠 번역과 공식 원문

같은 온톨로지를 언어별로 네 개의 자원으로 만들지 않는다. 공통 자원 ID에 언어별 표시 콘텐츠를 연결한다.

| 정보 | 처리 원칙 |
| --- | --- |
| 공식 이름·논문 원제 | 원문 보존; 번역 제목은 별도 보조 표시 |
| 공식 다국어 라벨·정의 | 제공자·언어 태그·버전·출처와 함께 저장 |
| 사이트 소개·해설 | 언어별 콘텐츠와 검토 상태 관리 |
| 번역된 용어 설명 | 공식 정의와 구분하고 번역 출처 표시 |
| IRI·namespace·DOI | 언어 전환에 관계없이 유지 |
| 클래스·속성 코드 | 동일 식별자 유지; 현지화된 표시명만 별도로 제공 |
| 버전·release tag·commit SHA | 원문 유지 |
| RDF·OWL·SHACL 원본과 해시 | 번역으로 수정하지 않음 |

예를 들어 odrl:Permission에 언어별 표시명을 연결할 수 있지만 식별자 자체는 유지한다. RDF 언어 태그가 있는 리터럴은 원래 언어와 값의 조합을 보존한다. 근거: [RDF 1.1 Concepts](https://www.w3.org/TR/rdf11-concepts/).

### 7.5 언어 선택과 라우팅

권장 경로는 /en/ontologies/odrl, /zh-Hans/ontologies/odrl, /ja/ontologies/odrl, /ko/ontologies/odrl이다.

1. 명시적인 URL locale이 최우선이다.
2. locale 없는 진입은 저장된 언어 선택 → 브라우저 언어 → 기본 영어 순서로 결정한다.
3. 사용자의 언어 선택은 저장한다. 이후 직접 입력한 다른 locale URL을 강제로 되돌리지 않는다.
4. 언어를 바꿔도 자원 ID, 선택 버전, 탭, 검색어, 필터, 비교 대상을 유지한다.
5. 검색어를 언어 변경과 함께 자동 번역하거나 삭제하지 않는다.
6. API 응답, 서버 렌더링, 캐시 키에 locale을 반영한다.

브라우저 언어는 BCP 47 태그를 정규화하고 선호 순서에 따라 지원 locale과 대응한다. 영어·일본어·한국어의 지역 변형은 각각 en·ja·ko로 처리하며 en-AU 등 예시에 없는 지역 변형에도 같은 규칙을 적용한다. 중국어는 문자 체계를 우선한다. 명시적 zh-Hans 계열은 zh-Hans로 대응하고, 문자 체계가 없는 zh-CN·zh-SG와 일반 zh에는 이 초안의 간체 기본값을 적용한다. 명시적 zh-Hant 계열 또는 문자 체계가 없는 zh-TW·zh-HK·zh-MO만 요청된 경우 번체를 지원하는 것처럼 처리하지 않으며, 다음으로 지원되는 선호 언어나 영어로 진입하고 선택 메뉴를 제공한다. locale URL의 표기는 en, zh-Hans, ja, ko로 통일한다.

Next.js를 사용할 경우 App Router의 locale별 경로와 메시지 로딩 방식을 따른다. 특정 버전의 코드를 이 문서에서 고정하지 않는다. 근거: [Next.js Internationalization](https://nextjs.org/docs/app/guides/internationalization).

### 7.6 번역 누락 시 처리

| 대상 | 표시 순서 |
| --- | --- |
| UI 메시지 | 선택 언어 → 영어 |
| 공식 용어 라벨·정의 | 해당 언어의 공식 값 → 해당 원문 버전에 대한 승인된 사이트 번역 → 영어 공식 값 → 사용 가능한 원문 |
| 사이트 소개·예제 | 선택 언어의 현재 원문 기준 게시본 → 현재 영어 게시본 → 게시 승인된 현재 사이트 원문 → 미등록 안내 |
| 어떤 값도 없는 항목 | 해당 UI 언어의 미등록·미확인 안내 |

모든 fallback 후보는 공개 가능한 콘텐츠로 제한한다. 초안·반려·비공개 내용은 fallback에 사용하지 않는다. 공식 라벨·정의와 사이트 번역은 선택된 자원 버전 또는 확인된 대응 버전에 속해야 하며, 대응이 확인되지 않은 값을 해당 버전의 정의처럼 표시하지 않는다.

fallback 시 실제 표시 언어와 원문·사이트 번역 여부를 안내한다. 영어로 표시하면서 한국어 번역이 완료된 것처럼 표시하지 않는다. 기계 번역 초안과 오래된 번역은 정식 최신 번역으로 기본 노출하지 않는다. 이전 번역을 참고하도록 제공할 경우 이전 버전 기준임을 표시한다.

### 7.7 번역 메타데이터와 갱신

최소한 entity_id, field_key, locale, text, source_locale, source_revision 또는 source_hash, provenance_kind, review_status, content_state, reviewed_by, reviewed_at을 보존한다.

- provenance_kind: official, editorial_human, machine_assisted 중 하나.
- review_status: unreviewed, reviewed 중 하나.
- content_state: draft, published, stale 중 하나.
- 기계 도움을 받아 작성한 번역은 검토 완료 후 게시할 수 있다. 작성 방식과 검토 상태를 서로 다른 필드로 남긴다.
- 원문 개정 시 관련 번역을 stale로 전환하고 갱신 대상으로 표시한다.
- 검토자가 새 원문과의 정합성을 확인해야 다시 현재 게시본으로 처리한다.
- 원문 revision은 번역의 실제 기준 필드에 대응해야 한다. 무관한 GitHub README 변경만으로 모든 번역을 갱신 대상으로 만들지 않는다.

### 7.8 다국어 검색

화면 언어, 자원의 원문 언어, 번역 제공 언어를 별도 설정으로 관리한다. 한국어 화면에서도 영어·일본어 자료를 검색할 수 있어야 한다.

P0 통합 검색 대상은 자원 수준의 원래 이름·약칭·공식 다국어 라벨, 운영자가 선정한 핵심 개념과 검토된 번역·별칭, IRI·DOI, 분야·목적·편집 설명이다. 파싱한 클래스·속성 전체의 검색은 각 자원의 상세 화면 내부에 한정하고, 여러 자원에 걸친 전체 용어 통합 검색은 P1로 둔다. 같은 자원의 여러 언어 라벨이 일치해도 결과는 자원 ID 기준으로 중복 제거한다.

공백 분리만으로 중국어·일본어를 처리하지 않는다. 초기에는 작은 카탈로그에 맞춰 검토된 별칭과 부분 일치·문자 n-gram을 조합하고 대표 질의로 품질을 확인한다. 별도 검색엔진은 이 방식으로 해결되지 않는 검색 요구가 확인될 때 추가한다.

정규화는 검색용 복제 필드에 적용하며 원문과 IRI에는 적용하지 않는다. NFC/NFD, 전각·반각, 한국어 띄어쓰기 변형 등을 선정된 검색 사례에서 검증한다. 한·중·일 IME 조합을 확정하는 Enter가 검색 제출로 처리되지 않도록 한다.

### 7.9 날짜·숫자·레이아웃

- 숫자, 날짜, 상대 시간, 복수형, 정렬은 locale을 지원하는 표준 Intl API 또는 이에 기반한 라이브러리를 사용한다.
- UI 언어와 시간대는 분리한다. 언어 선택만으로 이용자의 국가나 시간대를 확정하지 않는다.
- 수집·검토 시각은 UTC로 저장하고, 선택한 시간대가 없으면 UTC를 명시하여 표시한다.
- 연도·날짜만 있는 발행정보는 시각으로 변환하지 않는다. 알려진 정밀도만 표시한다.
- 서버와 클라이언트의 locale·시간대 설정을 일치시킨다.
- HTML 문서의 lang과 원문 블록의 lang을 실제 언어에 맞게 지정한다.
- 한·중·일 글꼴과 줄바꿈을 지원하고, 고정 높이로 번역된 문구를 자르지 않는다.
- 키보드 조작, 포커스 표시, 입력 라벨과 오류 안내를 모든 언어에서 제공한다.

관련 표준: [ECMA-402 Internationalization API](https://tc39.es/ecma402/).

### 7.10 검색엔진 노출

실제 게시된 번역 페이지마다 현지화된 title·description·Open Graph와 자기 URL의 canonical을 제공한다. 대응되는 언어판에는 상호 hreflang을 제공하고 기본 진입 페이지에 x-default를 사용할 수 있다. 언어판 URL을 일괄 영어 canonical로 지정하지 않는다.

언어별 색인 가능 여부는 사이트가 작성하는 제목·요약·주요 설명의 해당 언어 게시 상태를 기준으로 판단한다. 외부 논문 원제, 공식 명칭, IRI, 원본 정의와 코드가 원문으로 유지된다는 이유로 미번역 페이지로 판정하지 않는다.

메뉴만 현지화되고 사이트 작성 주요 설명이 모두 fallback인 페이지는 초기 운영 기본값으로 해당 언어의 sitemap·hreflang에서 제외하고 noindex 처리한다. 이는 사이트의 중복 콘텐츠 관리 선택이며 모든 fallback 페이지에 대한 검색엔진의 일률적 의무로 해석하지 않는다. 해당 언어의 주요 설명이 게시되면 색인 대상에 포함한다.

근거: [Google Search Central의 언어별 페이지 안내](https://developers.google.com/search/docs/specialty/international/localized-versions).

## 8. 데이터와 관계 모델

### 8.1 논리 모델

| 객체 | 주요 필드·역할 |
| --- | --- |
| Resource | ID, slug, 유형, 원문 이름, 식별자, 원문 언어, 분야·목적, 공식 URL, 공개 상태 |
| LocalizedContent | 대상·필드·locale, 번역문, 원문 revision, 작성 방식, 검토·게시 상태 |
| ResourceRelation | 출발·도착 자원, 관계 유형, 근거 URL·설명, 확인 상태·일시, 대상 버전 |
| Release | 자원 ID, 버전 표기, version IRI, release tag, commit SHA, 발행정보 |
| Distribution | 자원 ID, 선택적 릴리스 ID, 파일 URL·포맷·라이선스 표기·수집 이력 참조 |
| Collection | 공통 ID, 언어별 제목·설명, 자원 목록·순서·선정 이유 |
| ReviewEvent | 대상, 작업, 변경 내용, 수행자, 시각, 근거 |
| Submission | 신규·수정 제안, 입력 링크·설명, 검토 상태 |

이 표는 논리 객체 목록이다. 각 필드나 상태를 별도 물리 테이블로 분리하는 요구가 아니다. 공통 자원 구조와 유형별 검증 스키마를 우선 적용하고, 데이터베이스 구조를 변경할 때 이유와 영향을 기록한다. 번역과 버전 때문에 동일 자원을 복제하지 않는다.

온톨로지 메타데이터는 [MOD](https://github.com/FAIR-IMPACT/MOD)의 이름·식별자·버전·언어·주제·배포·관련 자료 항목을 참고한다. P0에서 MOD 전체 구현을 요구하지 않는다.

### 8.2 관계 유형과 방향

아래 semantic_resource는 ontology, vocabulary, concept_scheme, shapes 유형의 묶음이며 별도 자료 유형 코드는 아니다.

| 출발 유형 → 도착 유형 | 관계 코드 | 의미 |
| --- | --- | --- |
| paper → semantic_resource | introduces | 해당 자원을 제안·소개 |
| paper → semantic_resource | uses | 해당 자원을 활용 |
| paper → semantic_resource | evaluates | 해당 자원을 평가 |
| standard → semantic_resource | specifies | 공식 명세로 정의 |
| repository → semantic_resource | official_source_of | 공식 정의를 관리·배포 |
| repository → tool, example | source_of | 도구·예제의 소스 제공 |
| tool → semantic_resource | supports | 해당 자원을 지원 |
| example → semantic_resource | demonstrates | 사용 방법을 설명 |
| shapes → ontology, vocabulary, concept_scheme | constrains | 해당 모델을 사용하는 데이터의 제약 제공 |
| ontology, vocabulary → ontology, vocabulary | imports | 원문에 있는 명시적 import |
| semantic_resource → semantic_resource | extends | 근거가 있는 확장 관계 |
| ontology, vocabulary, concept_scheme → ontology, vocabulary, concept_scheme | maps_to | 근거가 있는 매핑 |
| semantic_resource → semantic_resource | part_of | 상위 자원·온톨로지 네트워크의 구성 |

한 논문에 여러 온톨로지가 연결되고 한 저장소에서 여러 정의 파일을 제공할 수 있어야 한다. 관계 유형마다 허용되는 출발·도착 자료 유형을 검증한다. 단순한 이름 유사성은 관계 후보로만 저장하며 공식성·동치·호환성으로 확정하지 않는다.

### 8.3 버전·식별·출처

- 지속 식별자, 파일 다운로드 URL, 특정 버전 식별자를 구분한다.
- DOI 표기 형식과 저장소 식별자는 각 체계에 맞춰 정리한다. 온톨로지 IRI를 임의 소문자화하거나 http와 https를 자동 병합하지 않는다.
- 표기되지 않은 버전은 미확인 상태로 남긴다. 수집 시각을 공식 릴리스 버전으로 만들지 않는다.
- source_updated_at, last_checked_at, last_successful_fetch_at을 구분한다.
- 저장소 최근 커밋일과 온톨로지 배포일을 구분한다.
- 논문이 설명하는 버전과 최신 정의의 버전이 다를 수 있음을 표시한다.
- 클래스·속성 수를 표시한다면 파일 내 직접 정의 기준인지 import 포함 기준인지 명시한다.

## 9. 수집·파싱·검토

### 9.1 수집원

| 수집원 | 역할 |
| --- | --- |
| 기존 온톨로지 포털 | 후보와 공식 출처 발견 |
| 공식 사이트·정의 파일 | IRI, 설명, 버전, 배포, 라이선스 표기 확인 |
| GitHub API·README·CITATION.cff | 저장소 정보·인용·정의 파일 위치와 관계 후보 |
| Crossref | DOI 기반 서지정보 보완 |
| OpenAlex | 관련 문헌·저자·주제 탐색 |
| 운영자·외부 제출 | 신규 자원과 오류 보완 |

공식 문서: [Crossref API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/), [OpenAlex Works](https://help.openalex.org/data/works/), [GitHub CITATION 파일](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-citation-files).

### 9.2 처리 흐름

등록 입력 → 메타데이터 수집 → 중복·유형 확인 → 관계 후보 생성 → 운영자 검토 → 현지화 콘텐츠 검토 → 공개 → 변경 점검 순서로 처리한다.

자동 수집값과 운영자 편집값을 구분한다. 수집기는 공개 설명·검토된 관계·번역을 덮어쓰지 않고 변경 제안으로 기록한다. 일시적인 링크 실패만으로 자원을 자동 삭제하지 않는다.

공개 상태는 draft, in_review, published, rejected, archived로 관리한다. 수집·번역·관계 확인 상태는 각각 별도로 저장한다. 자료에 논문이 없다는 이유만으로 반려하지 않으며 공식 명세로 근거를 제공할 수 있다.

이미 공개된 자원을 수정할 때는 기존 게시본을 유지한 채 새 revision을 검토한다. 승인 시 새 게시본으로 교체하고 이전 게시본은 이력으로 보존한다. 검토 중이라는 이유로 기존 공개 페이지가 사라지거나 미승인 내용이 섞이지 않아야 한다. 사이트 해설 번역은 실제 기준이 된 게시 콘텐츠와 필드의 revision에 연결한다.

### 9.3 정의 파일 처리 범위

P0의 기본 파싱 대상은 승인된 Turtle 및 RDF/XML로 직렬화된 RDF/OWL 파일이다. 확장자만으로 형식을 확정하지 않고 실제 파싱 결과를 기록한다. XML 외부 엔터티 접근을 차단할 수 없는 파서는 사용하지 않는다.

추출 대상은 ontology IRI, version IRI, 라벨·설명·언어 태그, 명시적 클래스·속성, 직접적인 상하위 관계, imports 선언, 라이선스 표기다. 원격 imports를 자동 적재하거나 OWL 추론을 수행하는 것은 P0 범위가 아니다. JSON-LD·OBO·OWL Functional Syntax 등은 별도 지원이 구현되기 전까지 링크와 지원 상태만 제공한다.

파일별로 원래 URL, 최종 URL, 수집 시각, 해시, 크기, 파악한 형식, 파서 버전, 처리 상태를 기록한다. 처리 상태는 not_checked, fetched, parsed, failed, unsupported, blocked로 구분한다. 파싱 성공은 해당 파일을 읽었다는 의미이며 논리적 일관성이나 모델의 적절성을 보증하지 않는다.

Distribution은 자원에 직접 연결하고 공식 Release 연결은 선택값으로 둔다. 공식 버전이 없는 파일도 수집 관측 시각과 해시로 구분할 수 있다. 수집·파싱 결과는 시도별 기록으로 보존하며 최신 시도의 상태와 마지막 성공 결과를 구분한다. URL의 내용이 바뀌거나 다음 수집이 실패해도 이전 파일의 해시·검사 결과를 덮어쓰지 않는다.

구현 참고: [RDFLib의 RDF 읽기·쓰기](https://rdflib.readthedocs.io/en/stable/intro_to_parsing/), [RDFLib 보안 안내](https://rdflib.readthedocs.io/en/stable/security_considerations/).

### 9.4 URL 수집과 실행 경계

수집 대상은 HTTP(S)로 제한하고, DNS 해석과 리다이렉트마다 로컬·사설·링크 로컬 등 내부 주소 접근을 차단한다. 타임아웃, 최대 응답 크기, 리다이렉트 횟수, 동시성을 설정한다. 원격 RDF import·JSON-LD context·XML 외부 엔터티를 자동으로 따라가지 않는다. README나 저장소에 적힌 코드·설치 명령을 수집 과정에서 실행하지 않는다.

예제 검증은 출처와 코드를 검토한 예제를 대상으로 고정된 환경에서 별도 수행하고, 검증한 버전·시각·기대 결과를 기록한다. 자동 수집과 코드 실행을 같은 작업으로 묶지 않는다.

## 10. 공개·라이선스·확인 상태

공개 접근 가능 여부와 재사용 라이선스는 별도 정보다. [GitHub의 라이선스 안내](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)에서도 공개 저장소와 오픈소스 라이선스의 의미를 구분한다.

| 적용 대상 | 관리 내용 |
| --- | --- |
| 온톨로지 정의 파일 | 파일 또는 배포판에 명시된 조건과 근거 |
| 저장소 코드 | 코드에 적용되는 라이선스 |
| 논문·표준 본문 | 원문 접근 위치와 재사용 조건 |
| 외부 메타데이터 | 제공자 이용조건과 출처 표시 |
| 사이트 해설·번역·예제 | 운영자가 정할 공개·재사용 정책 |

라이선스 미확인은 unknown으로 표시한다. 저장소 루트의 라이선스를 모든 논문·정의·이미지에 자동 적용하지 않는다. 초기 서비스는 허용된 메타데이터와 공식 링크 중심으로 제공하며, 파일의 재배포·미러링은 해당 조건이 확인된 범위에서 별도로 활성화한다.

표시 배지는 공식 출처 확인, 정의 파일 확인, 파싱 성공, 라이선스 표기 확인, 문헌 연결 확인으로 나누고 각각 대상·시각·근거를 제공한다. 별점이나 다운로드 수를 논리적 정확성 또는 재사용 적합성의 보증으로 제시하지 않는다.

## 11. 초기 콘텐츠 후보

### 11.1 컬렉션

| 컬렉션 | 목적 | 초기 후보 |
| --- | --- | --- |
| 권리·이용정책·출처 | 이용조건·개인정보·데이터 처리 이력 표현 | ODRL, PROV-O, DPV, DCAT |
| 보안·디지털 수사 | 증거·사건·사이버 정보 표현 | CASE, UCO |
| 음악·문화유산 | 음악 활동과 문화유산 설명 | Music Ontology, ArCo |

### 11.2 등록 후보와 근거

아래는 조사한 후보 목록이다. 실제 카탈로그 공개 전 관계·버전·대상 파일의 라이선스를 확인해야 한다.

| 후보 | 정의·공식 문서 | 문헌·표준 | 저장소 |
| --- | --- | --- | --- |
| ODRL | [어휘 명세](https://www.w3.org/TR/odrl-vocab/) | W3C Recommendation | [w3c/poe](https://github.com/w3c/poe), 표준화 자료 |
| PROV-O | [공식 명세](https://www.w3.org/TR/prov-o/) | W3C Recommendation | [w3c/prov](https://github.com/w3c/prov) |
| DCAT | [DCAT 3](https://www.w3.org/TR/vocab-dcat-3/) | W3C Recommendation | [w3c/dx-dcat](https://github.com/w3c/dx-dcat) |
| DPV | [공식 문서](https://w3id.org/dpv/) | [DPV Version 2.0 논문](https://doi.org/10.1007/978-3-031-77847-6_10) | [w3c-cg/dpv](https://github.com/w3c-cg/dpv) |
| Music Ontology | [정의 저장소](https://github.com/motools/musicontology) | [The Music Ontology](https://zenodo.org/records/1415966) | [motools/musicontology](https://github.com/motools/musicontology) |
| ArCo | [기관 저장소](https://github.com/ICCD-MiBACT/ArCo) | [설계·검증 논문](https://doi.org/10.3233/SW-200422) | [ICCD-MiBACT/ArCo](https://github.com/ICCD-MiBACT/ArCo) |
| CASE | [공식 사이트](https://caseontology.org/) | [관련 연구](https://www.nist.gov/publications/advancing-coordinated-cyber-investigations-and-tool-interoperability-using-community) | [casework/CASE](https://github.com/casework/CASE) |
| UCO | [공식 저장소](https://github.com/ucoProject/UCO) | CASE 관계와 별도로 문헌 확인 | [ucoProject/UCO](https://github.com/ucoProject/UCO) |

DPV 문헌의 대상 버전과 현재 배포판을 구분한다. CASE와 UCO는 별도 자원으로 등록한다. ArCo는 상위 온톨로지 네트워크·개별 모듈·인스턴스 데이터셋의 관계를 구분한다. 50개 목록은 위 후보를 시작점으로 추가 수집·검토한다.

## 12. 구현 구조 제안

### 12.1 기본 구성

| 구성 | 역할 | 초기 선택 방향 |
| --- | --- | --- |
| 웹 애플리케이션 | 탐색·비교·관리자·다국어 화면 | TypeScript 기반 React/Next.js를 기본 후보로 검토 |
| 관계형 DB | 자원·관계·번역·버전·검토 이력 | PostgreSQL |
| 수집 작업 | API 조회·링크 점검·파일 분석 | Python 배치 작업 |
| RDF 처리 | 지원 파일 파싱·메타데이터 추출 | RDFLib |
| 검색 | 이름·식별자·별칭·설명 검색 | DB 검색·별칭·부분 일치부터 시작 |
| 파일 관리 | 자체 예제·허용된 자료·검사 기록 | 배포 환경에 맞는 저장소 |

기존 코드베이스가 있다면 그 구조와 사용 버전을 먼저 확인한다. 신규 프레임워크·서비스 도입은 필요가 확인된 범위로 제한한다. 웹 API는 초기 웹 애플리케이션에서 제공할 수 있고, 별도 API 서버·메시지 브로커·벡터 DB를 일괄 필수로 두지 않는다.

PostgreSQL의 문자열 유사도 기능은 [pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html)을 참고한다. 한국어·중국어·일본어 검색 품질은 별도 대표 질의로 검증한다. 원문 전체에 대한 SPARQL 서비스가 필요해지면 [Fuseki](https://jena.apache.org/documentation/fuseki2/) 도입을 검토한다.

### 12.2 API 계약 초안

| 기능 | 예시 | 요구사항 |
| --- | --- | --- |
| 검색 | GET /api/resources?kind=ontology&q=...&locale=ko | 페이지 나눔·필터·중복 제거 |
| 상세 | GET /api/resources/{id}?locale=ja | 공통 메타데이터·선택 언어·fallback 정보 |
| 관계 | GET /api/resources/{id}/relations | 유형·근거·대상 버전·확인 상태 |
| 비교 | GET /api/compare?ids=...&locale=en | 2~4개 자원 제한 |
| 컬렉션 | GET /api/collections/{id}?locale=zh-Hans | 설명·순서·선정 이유 |
| 제출 | POST /api/submissions | 입력 검증·요청 빈도 제한·초안 처리 |
| 관리자 변경 | 인증된 관리자 API | 권한 확인·변경 이력·공개 상태 검증 |

공개 API 응답에는 내부 운영자 메모·인증정보를 포함하지 않는다. API 경로 자체는 locale에 독립적으로 유지하되, 표시 콘텐츠를 반환하는 요청에는 locale을 전달한다. 번역된 필드에는 실제 반환 언어와 fallback 여부를 제공한다.

### 12.3 구현 산출물 위치 예

| 위치 | 내용 |
| --- | --- |
| docs/service-draft.md | 이 문서를 프로젝트 기준 문서로 배치 |
| docs/data-model.md | 확정한 엔터티·관계·제약 |
| docs/api.md | 실제 API 계약 |
| docs/decisions.md | 범위·설계 변경 이유 |
| messages/{locale}.json | UI 메시지 |
| content/seeds/ | 검토한 초기 메타데이터 |
| scripts/ingest/ | 수집·정규화 작업 |
| scripts/validate/ | 데이터·메시지·관계 검증 |

이 경로들은 후속 구현 시의 배치 예시다. 본 문서 제공만으로 코드나 운영 서비스가 생성된 것으로 처리하지 않는다.

## 13. AI 활용 범위

AI는 소개·번역 초안, 태그 후보, 관련 문헌 후보, 비교 설명 초안에 활용할 수 있다. 생성 결과에는 사용한 출처와 검토 상태를 남긴다.

공식 저장소 판정, 라이선스 확정, 원문 정의 변경, 의미적 동치·호환성 확정은 자동 생성 결과만으로 공개하지 않는다. 기계 번역을 검토 없이 공식 번역으로 표시하지 않는다. 초기 단계에서 별도 AI 추천 시스템 구축을 P0 필수 조건으로 두지 않는다.

## 14. 품질과 운영

- 주요 화면에 로딩·빈 결과·실패·미확인·미번역 상태를 제공한다.
- 외부 수집은 페이지 요청과 분리하여 사용자가 검색할 때마다 외부 사이트를 호출하지 않는다.
- 목록·용어·관계는 페이지 나눔 또는 제한된 범위로 제공한다.
- 작업 실패는 재시도 대상·실패 이유·최근 성공 시각을 기록한다.
- 공개된 내용과 편집 중인 내용이 섞여 노출되지 않도록 한다.
- 핵심 자원 변경과 공개 작업은 되돌릴 수 있는 이력을 남긴다.
- 외부 API 조건·호출 제한을 확인하고 캐시·간격·재시도를 설정한다.
- 링크 점검과 버전 점검의 주기는 운영 환경과 제공자 조건에 맞춰 설정한다.
- 사용자 평가에는 목적에 맞는 후보 탐색 시간, 자료 연결 오류, 비교 이해도, 예제 적용 가능성을 사용한다.

처리량이나 응답 시간은 배포 환경과 데이터 규모가 정해진 후 대표 질의·파일로 측정하여 목표를 정한다. 측정하지 않은 성능이나 정확도를 문서의 달성값으로 기록하지 않는다.

## 15. 개발 작업 순서

| 작업 ID | 작업 | 산출물·완료 조건 | 선행 작업 |
| --- | --- | --- | --- |
| W-01 | 범위·데이터 구조 확정 | 유형·관계·기본 가정·10개 대표 레코드 초안 | 없음 |
| W-02 | i18n 기반과 공통 화면 | 네 locale 라우팅·선택·메시지·fallback·lang 처리 | W-01 |
| W-03 | 자원·관계·번역 저장과 관리자 | 검토·공개·보관·번역 상태 및 이력 | W-01 |
| W-04 | 검색·상세·비교·컬렉션 | FR-01~07의 주요 흐름과 빈·실패 상태 | W-02, W-03 |
| W-05 | 수집·정규화·제한적 파싱 | 관계 후보·파일별 검사 기록·차단·실패 처리 | W-03 |
| W-06 | 초기 자원과 문헌·저장소 검토 | 중복 없는 온톨로지·어휘 50개와 연결 근거 | W-01, W-03 |
| W-07 | 자체 설명·예제·네 언어 콘텐츠 | 50개 전체의 짧은 소개·사용 목적, 핵심 자원 10개의 상세 설명, 예제 10개, 컬렉션 3개의 현지화 | W-06 |
| W-08 | 인수 확인 | 16장 기준 확인·오류 수정·예제 검증 | W-04~07 |
| W-09 | 운영 준비 | 배포 설정·백업·작업 주기·운영 안내 | W-08 |

W-02와 W-03은 병렬 진행할 수 있다. W-06의 수집·검토도 기본 스키마가 정해지면 화면 구현과 병행한다. 일정은 대표 자원 10개의 정리·번역 작업량과 구현 인력을 확인한 뒤 산정한다. 네 언어 콘텐츠 검수는 별도 작업량으로 계획한다.

### 최초 작업 묶음

- [ ] 이 문서의 확정 사항과 기본 가정을 프로젝트 문서에 반영한다.
- [ ] 자원 유형, 관계 유형, 번역 상태, 파일 검사 상태를 정의한다.
- [ ] ODRL·PROV-O·DPV 등을 포함한 대표 레코드 10개를 준비한다.
- [ ] 네 locale과 영어 기본 메시지 키를 먼저 구성한다.
- [ ] 다국어 검색 결과 및 온톨로지 상세 화면을 대표 레코드로 구현한다.
- [ ] 문헌·저장소 관계의 근거 표시와 언어 전환을 확인한다.
- [ ] 위 흐름이 확인된 뒤 수집 자동화와 콘텐츠 50개로 확대한다.

## 16. 인수 기준

### 16.1 서비스·데이터

| ID | 확인 기준 |
| --- | --- |
| AC-01 | 독립적인 온톨로지·어휘 50개가 있으며 URL·버전·언어판 중복을 수량에 포함하지 않는다. |
| AC-02 | 공개 자원은 공식 출처·식별자·유형·범위·확인 상태를 표시하며 미확인 값은 구분한다. |
| AC-03 | 한 논문·저장소가 여러 온톨로지와 연결되고 각 관계의 유형·근거·시각을 확인할 수 있다. |
| AC-04 | 논문이 없는 표준 어휘도 공식 명세를 근거로 등록할 수 있다. |
| AC-05 | 검색·필터·상세·2~4개 비교·컬렉션·원문 이동이 연결되어 동작한다. |
| AC-06 | 파싱 상태는 특정 파일·버전·해시·파서·시점에 연결된다. 미실행 검사를 성공으로 표시하지 않는다. |
| AC-07 | 자동 수집 결과가 공개된 편집값·승인 관계·번역을 직접 덮어쓰지 않는다. |
| AC-08 | 공개·보관·수정 제안·관리자 권한·변경 이력이 확인된다. |
| AC-09 | 적용 예제 10개는 대상 버전·실행 조건·기대 결과·검증 기록을 갖는다. |
| AC-10 | 내부 주소·과도한 응답·허용되지 않은 외부 참조가 차단되며 실패 이유가 기록된다. |

### 16.2 로컬라이제이션

| ID | 확인 기준 |
| --- | --- |
| L10N-01 | en, zh-Hans, ja, ko의 주요 공개 화면과 관리자 핵심 흐름에 UI 메시지가 제공된다. |
| L10N-02 | 키 누락·매개변수 불일치·메시지 형식 오류를 검출하고 CI에서 실패 처리한다. |
| L10N-03 | 언어 전환 후 자원·버전·탭·검색어·필터·비교 대상이 유지된다. |
| L10N-04 | 언어 전환이 IRI·DOI·코드·원본 파일·해시를 바꾸지 않는다. |
| L10N-05 | 공식 원문·공식 다국어 정의·사이트 번역·기계 도움 번역의 출처와 검토 상태를 구분한다. |
| L10N-06 | 번역 누락 시 정책대로 대체하고 실제 표시 언어를 안내한다. |
| L10N-07 | 원문 개정 후 기존 번역은 stale로 전환되며 현재 번역으로 자동 표시되지 않는다. |
| L10N-08 | 각 언어의 대표 검색어 최소 5개에서 기대 자원이 검색된다. 화면 언어와 원문 언어 필터가 독립적이다. |
| L10N-09 | 한·중·일 IME 조합 확정용 Enter로 검색이 조기 제출되지 않는다. |
| L10N-10 | 선정한 Unicode·전각·반각·띄어쓰기 변형에서 검색을 확인하고 원본 값은 유지한다. |
| L10N-11 | 숫자·날짜·0/1/복수 안내를 확인하며 날짜만 있는 발행일이 시간대 때문에 바뀌지 않는다. |
| L10N-12 | 모바일·데스크톱에서 네 언어의 메뉴·비교표·상세·오류 문구가 잘리지 않는다. |
| L10N-13 | lang·title·description·canonical·hreflang가 실제 페이지 언어와 번역 상태에 맞는다. |
| L10N-14 | locale별 캐시와 렌더링이 다른 언어의 응답을 잘못 반환하지 않는다. |
| L10N-15 | 7.2절의 자체 콘텐츠 번역 목표를 충족하며 fallback을 번역 완료로 집계하지 않는다. |

## 17. 다국어 UI 메시지 예시

다음은 메시지 키와 번역 구조를 보여주는 시작 예시다. 전체 메시지 사전이나 네 언어 콘텐츠의 검수 완료본을 의미하지 않는다. 실제 구현에서는 locale별 파일로 나누고 선택한 메시지 라이브러리의 형식에 맞춰 사용한다.

```json
{
  "en": {
    "nav.ontologies": "Ontologies",
    "nav.publications": "Papers & Standards",
    "nav.tools": "Repositories & Tools",
    "nav.collections": "Collections",
    "search.placeholder": "Search ontologies, concepts, papers, or repositories",
    "search.noResults": "No results found",
    "resource.original": "View original",
    "resource.compare": "Compare",
    "resource.licenseUnknown": "License not verified",
    "translation.fallback": "A translation in your selected language is not available. Showing content in {language}.",
    "translation.stale": "This translation is based on an earlier version.",
    "submit.resource": "Suggest a resource"
  },
  "zh-Hans": {
    "nav.ontologies": "本体",
    "nav.publications": "论文与标准",
    "nav.tools": "代码仓库与工具",
    "nav.collections": "专题合集",
    "search.placeholder": "搜索本体、概念、论文或代码仓库",
    "search.noResults": "未找到结果",
    "resource.original": "查看原文",
    "resource.compare": "对比",
    "resource.licenseUnknown": "许可证尚未核实",
    "translation.fallback": "暂无所选语言的译文，当前显示{language}内容。",
    "translation.stale": "此译文基于较早版本。",
    "submit.resource": "推荐资源"
  },
  "ja": {
    "nav.ontologies": "オントロジー",
    "nav.publications": "論文・標準",
    "nav.tools": "リポジトリ・ツール",
    "nav.collections": "コレクション",
    "search.placeholder": "オントロジー、概念、論文、リポジトリを検索",
    "search.noResults": "検索結果がありません",
    "resource.original": "原文を表示",
    "resource.compare": "比較",
    "resource.licenseUnknown": "ライセンス未確認",
    "translation.fallback": "選択した言語の翻訳がないため、{language}の内容を表示しています。",
    "translation.stale": "この翻訳は以前のバージョンに基づいています。",
    "submit.resource": "資料を提案"
  },
  "ko": {
    "nav.ontologies": "온톨로지",
    "nav.publications": "논문·표준",
    "nav.tools": "저장소·도구",
    "nav.collections": "컬렉션",
    "search.placeholder": "온톨로지, 개념, 논문 또는 저장소 검색",
    "search.noResults": "검색 결과가 없습니다",
    "resource.original": "원문 보기",
    "resource.compare": "비교",
    "resource.licenseUnknown": "라이선스 미확인",
    "translation.fallback": "선택한 언어의 번역이 없어 {language} 콘텐츠를 표시합니다.",
    "translation.stale": "이 번역은 이전 버전을 기준으로 작성되었습니다.",
    "submit.resource": "자료 제안"
  }
}
```

language 매개변수에는 현재 UI 언어로 표시한 언어 이름을 전달한다. 결과 수와 같은 메시지는 단수·복수 처리가 필요한 locale을 지원하도록 별도 정의한다.

## 18. 후속 결정과 변경 관리

아래 사항은 미확정 선택 항목이며, 1.2절의 기본값으로 초기 설계와 구현을 진행할 수 있다.

| 항목 | 현재 기준 | 확정이 필요한 시점 |
| --- | --- | --- |
| 서비스 이름·도메인·브랜드 | Ontology Hub 가칭 | 외부 공개 전 |
| 중국어 번체 | 초기 간체, 번체 추가 가능 | 대상 사용자 범위 확대 시 |
| 사이트 자체 콘텐츠 라이선스 | 미정 | 자체 예제·번역 재사용 정책 공개 전 |
| 로그인·배포 환경 | 기존 환경 확인 후 선택 | 관리자·배포 구성 착수 시 |
| 수집·점검 주기 | 제공자 조건과 운영량에 맞춤 | 자동 작업 활성화 전 |
| 예산·개발 인력·일정 | 미정 | 대표 자원 10개 작업량 확인 후 |
| 사업화·과금 | P0 범위 밖 | 공개 서비스 검증 이후 |

범위·데이터 모델·언어 정책·인수 기준을 변경하면 문서 버전과 변경 이유를 기록한다. 확인되지 않은 기능을 완료로 기록하지 않고 작업 상태는 개발 작업 목록에서 별도로 관리한다.

## 19. 참고 논문과 공식 문서

### 19.1 카탈로그 설계 연구

- [Linked Open Vocabularies (LOV): A gateway to reusable semantic vocabularies on the Web](https://doi.org/10.3233/SW-160213): 어휘 검색·관계·이력·큐레이션.
- [A maturity model for catalogues of semantic artefacts](https://doi.org/10.1038/s41597-024-03185-4): 카탈로그의 메타데이터·품질·가용성·운영 평가.
- [A FAIR catalog of ontology-driven conceptual models](https://doi.org/10.1016/j.datak.2023.102210): 모델과 자료의 탐색·재사용 구조.
- [DBpedia Archivo: A Web-Scale Interface for Ontology Archiving Under Consumer-Oriented Aspects](https://doi.org/10.1007/978-3-030-59833-4_2): 수집·버전 보관·검사 결과.
- [Ontology Repositories and Semantic Artefact Catalogues with the OntoPortal Technology](https://doi.org/10.1007/978-3-031-47243-5_3): 온톨로지 포털의 기능과 기반 기술.

### 19.2 구현과 현지화 참고

- [OBO Foundry 사이트 소스](https://github.com/OBOFoundry/OBOFoundry.github.io)
- [MOD 메타데이터 모델](https://github.com/FAIR-IMPACT/MOD)
- [GitHub 저장소 API](https://docs.github.com/en/rest/repos/repos)
- [GitHub 콘텐츠 API](https://docs.github.com/en/rest/repos/contents)
- [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)
- [OpenAlex Works](https://help.openalex.org/data/works/)
- [W3C 언어 태그](https://www.w3.org/International/articles/language-tags/)
- [RDF 언어 태그와 식별자](https://www.w3.org/TR/rdf11-concepts/)
- [ECMA-402 Internationalization API](https://tc39.es/ecma402/)
- [Next.js 다국어 경로](https://nextjs.org/docs/app/guides/internationalization)
- [Google Search의 언어별 페이지](https://developers.google.com/search/docs/specialty/international/localized-versions)

## 20. 변경 이력

| 버전 | 날짜 | 변경 내용 |
| --- | --- | --- |
| 0.1 | 2026-11-30 | 선행 사례와 서비스 기획을 작업용 문서로 통합. 영어·중국어 간체·일본어·한국어의 현지화 구조, 범위, 개발 순서와 인수 기준 추가. |
