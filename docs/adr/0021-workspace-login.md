# 0021. Workspace 로그인을 먼저 연결하고 만들기 주소는 단계별로 검토한다

- 상태: 제안됨
- 날짜: 2026-12-13

## 맥락

허브의 [한 흐름으로 만들기](0020-end-to-end-flow.md)는 현재 브라우저에 프로젝트를 저장한다. 다른 사이트인 Workspace에서는 이 저장소를 읽을 수 없다. 로그인만으로 프로젝트가 옮겨지지 않는다.

## 결정

1. 허브 헤더에는 [Workspace 로그인 화면](https://axioth-workspace.vercel.app/)으로 가는 **로그인** 버튼을 주 메뉴 밖 오른쪽 끝에 둔다. 탐색·비교·사례·학습과 만들기는 로그인 없이 계속 제공한다. Workspace는 저장한 언어를 우선하고, 없으면 브라우저 언어를 사용한다. 영어 브라우저에서 `?lang=ko`와 `?locale=ko`로 접속해도 영어가 표시되어 언어 매개변수는 보내지 않는다.
2. 아래 작업을 경로별로 검증한다. 새 화면에서 같은 작업을 마칠 수 있고 공유 주소의 입력과 결과가 유지될 때만 해당 경로의 이동을 검토한다.
3. 데스크톱과 모바일의 주 메뉴에서 만들기를 뺀다. 기존 주소와 각 화면의 작업 탭은 유지한다. 공개 MCP 안내는 하단에 연결한다.

| 허브 주소 | 전환 전에 확인할 사항 |
| --- | --- |
| `/make/flow` | 같은 브라우저에서 **프로젝트 내려받기**로 `*.axioth.project.json`을 저장한다. Workspace에서 파일을 열고 저장한 뒤 다시 열어 질문·모델·데이터·질의를 비교한다. |
| `/make/questions` | AI 질문 초안 작성과 `questions.json` 내보내기를 유지한다. Workspace에서 이 파일을 열어 편집할 수 있다. |
| `/make/board` | 허브에 저장한 질문과 초안을 함께 불러와 같은 점검 결과를 얻는지 확인한다. |
| `/make/from-data` | 스키마로 만든 초안과 Turtle·R2RML 내보내기 결과를 비교한다. |
| `/make/check` | Workspace에서는 직접 연 두 파일을 비교할 수 있다. 허브 전체 색인과의 용어 정렬, URL 불러오기와 공유 링크는 허브에 남긴다. |

## 결과

모든 경로 앞에 `/en`, `/ko`, `/ja`, `/zh-Hans` 중 하나가 붙는다. 기존 허브 이동 규칙을 유지한다.

| 이전 주소 | 허브 도착지 | 상태 |
| --- | --- | --- |
| `/make` | `/make/questions` | 307 |
| `/questions` | `/make/questions` | 308 |
| `/lab` | `/make/check` | 308 |
| `/lab/from-data` | `/make/from-data` | 308 |
| `/lab/medication-safety`, `/lab/plant-monitor` | 같은 이름의 `/cases/…` | 308 |

홈·온톨로지 상세 화면·강좌·블로그·공개 `/mcp` 안내에서 연결하는 도구는 허브에서 계속 열린다. 사이트맵과 `llms.txt`의 공개 링크도 유지한다. 분석기의 `?load=`, `?tab=`, `#ttl=`과 작업 간 연결인 `#step-2`, `#from-questions`는 허브에서만 처리한다.

프로젝트와 질문은 원래 허브의 같은 브라우저 프로필에서 열어 파일로 저장한다. 로그인 링크에는 문서 주소나 프로젝트 내용을 싣지 않고 참조 주소도 보내지 않는다. Workspace의 도구별 경로는 위 표의 작업과 파일 호환성을 확인하기 전에는 연결하지 않는다.

## 헤더 비교

| 화면 너비 | 변경 전 | 변경 후 (키보드 초점) |
| --- | --- | --- |
| 320px | [모바일](../images/workspace-login/before-320.png) | [모바일](../images/workspace-login/after-320.png) |
| 1440px | [데스크톱](../images/workspace-login/before-1440.png) | [데스크톱](../images/workspace-login/after-1440.png) |
