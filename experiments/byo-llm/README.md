# 실측: Claude Code와 Codex를 도구 없이 한 번씩 실행하기 (2026-12-24)

`axioth serve`의 LLM 실행(ADR 0031)에 Codex와 Claude Code 드라이버를 더하기 전에, 두 도구를 프로그램에서 실행하면 어떻게 도는지를 쟀다. 설계의 추정(시작 시간, 추가 토큰, 조각 출력, 오류의 모양)을 확인하려는 것이다.

- 기계: Linux(WSL2), 20코어. Claude Code 2.1.357(구독 로그인), Codex CLI 0.178.0(ChatGPT 로그인).
- 실행 수: Claude Code 5회, Codex 4회(마지막 한 번씩은 드라이버를 쓴 뒤의 확인이다). 그 밖의 실제 호출은 없다. 한도 오류는 일부러 내지 않았다.
- 입력: 비밀이 없는 합성 글 하나. 시스템 글 한 문장("JSON만 답하라"), 사용자 글 한 문장("흔한 과일 열 가지와 한 문장씩의 설명"), 객체 안에 배열이 든 스키마 하나. 글 자체는 60토큰쯤이다.
- 방법: 새로 만든 빈 임시 폴더에서, 환경 변수는 `HOME`, `PATH`, `LANG`만 넘겨 실행하고, 표준 출력의 조각마다 시작부터의 시간을 적었다(드라이버가 실행할 방식과 같다). 스크립트와 원본 출력은 저장소에 넣지 않았다(계정과 세션 식별자가 들어 있다).
- 횟수가 적다. 아래 시간은 자릿수를 보는 값이고 평균이 아니다.

## Claude Code (`claude -p`)

공통 인자: `-p --model haiku --tools "" --strict-mcp-config --disable-slash-commands --no-session-persistence --system-prompt <글> --json-schema <스키마>`. 사용자 글은 표준 입력으로 넘겼다. 실제로 쓰인 모델은 `claude-haiku-5-5`다.

| # | 더한 인자 | 전체 | 도구가 말한 API 시간 | 입력 토큰(새로 + 캐시 씀 + 캐시 읽음) | 출력 토큰 | 결과 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `--output-format json` | 4.9초 | 2.8초 | 2 + 1,240 + 0 | 596 | 종료 코드 0. `structured_output`에 객체, `result`에 같은 JSON의 글 |
| 2 | `--output-format stream-json --verbose --include-partial-messages` | 4.1초 | 2.6초 | 2 + 374 + 867 | 583 | 첫 줄 0.17초, 첫 조각 1.0초, 마지막 조각 3.0초. 조각 93개 |
| 3 | `--output-format json --max-turns 1` | 4.4초 | | 2 + 373 + 867 | 603 | 성공. `num_turns`는 2로 보고된다 |
| 4 | `--output-format json --model axioth-no-such-model` | 2.0초 | | 0 | 0 | 종료 코드 1. 아래 "오류의 모양" |
| 5 | 2번에서 `--system-prompt`를 `--system-prompt-file <파일>`로 바꾸고 `--restricted`를 더함(`--include-partial-messages`는 뺌) | 4.8초 | 3.1초 | 2 + 375 + 867 | 616 | 성공. **훅 사건이 없다.** 드라이버가 쓰는 인자가 이것이다 |

- **시작 시간**: 전체에서 API 시간을 뺀 값이 1.4~2.1초다.
- **추가 토큰**: 60토큰쯤의 글에 입력이 약 1,240토큰이다. `--system-prompt`로 기본 프롬프트를 바꾸고 도구를 다 꺼도 도구가 붙이는 문맥이 약 1,200토큰 남는다. 둘째 실행부터는 그 가운데 867토큰이 캐시에서 읽혔다.
- **스키마 출력은 조각으로 온다.** 구조화 출력은 `StructuredOutput`이라는 도구 호출로 구현돼 있고, 그 입력이 `input_json_delta` 조각으로 흘러온다(글 조각이 아니다). 그래서 `stop_reason`이 `tool_use`이고 `num_turns`가 2다.
- **`--tools ""`와 `--json-schema`는 함께 된다.** 시작 사건(`init`)의 `tools`는 `["StructuredOutput"]` 하나, `mcp_servers`는 비었고, 슬래시 명령은 0개였다. `--system-prompt`로 기본 프롬프트를 바꿔도 구조화 출력이 유지됐다. `--max-turns 1`로도 성공했다.
- **사용자의 훅은 돈다. `--restricted`가 막는다.** 빈 폴더에서 실행해도 사용자 설정의 `SessionStart` 훅이 실행됐다(`hook_started`, `hook_response` 사건). `--bare`는 구독 로그인을 쓰지 않으므로 쓸 수 없다. `--restricted`(사용자·프로젝트·로컬 설정 파일을 읽지 않는다)를 주면 구독 로그인은 그대로 쓰면서 훅 사건이 사라졌다(5번). 시작 사건의 `plugins`에는 여전히 8개가 보였다(무엇을 하는지는 보지 않았다).
- **시스템 글을 파일로 넘길 수 있다.** `--system-prompt-file`은 도움말의 옵션 목록에는 없고 `--bare`의 설명에만 나오지만, 5번에서 동작했다.
- **한도의 상태가 사건으로 온다.** 흐름 출력에 `rate_limit_event`가 있다: `{ status: "allowed_warning", rateLimitType: "five_hour", utilization: 0.98, resetsAt: <초 단위 시각>, … }`. 한도에 걸렸을 때의 모양은 보지 않았지만(일부러 내지 않았다), 재설정 시각이 이 꼴로 온다는 것은 확인했다.
- 임시 폴더에 남은 파일은 없었다(`--no-session-persistence`).

오류의 모양(없는 모델): 종료 코드 1. **표준 출력에 JSON이 그대로 온다**: `is_error: true`, `terminal_reason: "api_error"`, `api_error_status: 404`, `result`에 사람에게 보일 문장, `structured_output` 없음. `subtype`은 `"success"`로 온다(믿으면 안 된다). 표준 오류에는 `[claude-code:unrecognized_model] {…}` 한 줄.

## Codex (`codex exec`)

인자: `exec --skip-git-repo-check --ephemeral --ignore-user-config --sandbox read-only --output-schema <스키마 파일> -o <임시 폴더>/last.json --json -`. 시스템 글을 따로 넘기는 인자가 없어 시스템 글과 사용자 글을 이어 표준 입력으로 넘겼다. 모델은 정하지 않았다(도구의 기본값).

| # | 더한 인자 | 전체 | 입력 토큰 | 캐시된 입력 | 출력 토큰 | 결과 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | | 9.7초 | 14,291 | 0 | 235 | 종료 코드 0. `-o` 파일에 스키마에 맞는 JSON |
| 2 | (같은 실행을 한 번 더) | 8.7초 | 14,291 | 0 | 236 | 같음 |
| 3 | `-m axioth-no-such-model` | 3.2초 | | | | 종료 코드 1. 아래 "오류의 모양" |
| 4 | (드라이버로: `axioth llm test --driver codex`. `-o` 없이, 다른 짧은 글) | 7.7초 | 14,245 | 0 | 38 | 성공. 답은 `item.completed` 사건의 글에서 읽었다 |

- **시작 시간**: `thread.started`가 0.4~0.5초, `turn.started`가 1.4~1.5초에 온다. 그 뒤 답까지 약 7~8초가 걸렸다.
- **추가 토큰이 크다.** 60토큰쯤의 글에 입력이 **14,291토큰**이다. 사용자 설정을 무시하게 하고(`--ignore-user-config`) 빈 폴더에서 실행해도 그렇다. 두 번째 실행에서도 캐시된 입력은 0이었다.
- **조각으로 오지 않는다.** `--json`의 사건은 넷이다: `thread.started`, `turn.started`, `item.completed`(답 전체가 한 번에), `turn.completed`(사용량). 진행 표시에 쓸 조각이 없다.
- 표준 오류에 승인 방식에 대한 경고가 매번 찍힌다(실패가 아니다).
- `-o` 파일이 임시 폴더에 남는다. 폴더째 지우면 된다.

오류의 모양(없는 모델): 종료 코드 1. **표준 출력의 JSONL에** `{"type":"error","message":"The '…' model is not supported when using Codex with a ChatGPT account."}`와 `{"type":"turn.failed","error":{"message":…}}`가 온다. `-o` 파일은 비어 있다.

## 설계의 추정과 견준 것

| 설계의 추정·미확인 | 실측 |
| --- | --- |
| CLI를 실행하면 호출당 몇 초가 더 든다 | Claude Code는 1.4~2.1초가 더 든다. Codex는 전체가 9~10초였고, 그 가운데 도구의 준비가 약 1.5초다(나머지가 모델의 시간인지 도구의 시간인지는 가르지 못했다) |
| CLI가 붙이는 자체 문맥만큼 토큰을 더 쓴다(양은 미확인) | Claude Code 약 1,200토큰(대부분 캐시된다), **Codex 약 14,000토큰(캐시되지 않았다. 가둔 뒤에는 7,872, 아래)**. Workspace의 AI 채팅 입력이 약 7,000토큰이므로 Codex로는 입력이 세 배쯤 된다 |
| `claude -p --json-schema`가 조각 출력을 주는지(미확인) | 준다. 도구 입력의 조각(`input_json_delta`)으로 |
| `codex exec --output-schema`가 조각 출력을 주는지(미확인) | 주지 않는다. 답이 한 번에 온다 |
| `--tools ""`와 `--json-schema`를 함께 쓸 때 필요한 `--max-turns`(미확인) | 1로도 된다. 주지 않아도 된다 |
| `--system-prompt`로 기본 프롬프트를 바꿔도 구조화 출력이 유지되는지(미확인) | 유지된다 |
| 한도 오류의 모양(미확인) | 한도에 걸리지 않아 보지 못했다. Claude Code는 한도의 상태와 재설정 시각을 `rate_limit_event`로 준다는 것만 확인했다 |
| Claude Code는 `--bare` 없이 사용자의 `~/.claude` 설정(훅 포함)을 읽는다 | 그렇다. `SessionStart` 훅이 실제로 돌았다. 설계에 없던 `--restricted`가 이것을 막는다 |

## 덧붙임: Codex를 가둔 뒤 (2026-12-24)

위의 인자(`--sandbox read-only`)로는 모델이 시킨 명령이 작업 폴더 밖의 파일을 읽을 수 있었다(ADR 0031). 드라이버는 이제 Codex를 bubblewrap 안에서 돌린다. 아래는 진짜 Codex 0.178.0을 빈 사용자 폴더, 가짜 로그인, 외부망이 끊긴 네트워크 공간, 가짜 모델 서버에 붙여 본 것이다. 실제 모델 호출은 0회다.

| 본 것 | 결과 |
| --- | --- |
| 옛 인자, 가두지 않음 | 0600 파일, `auth.json`, 그림 파일이 도구의 결과로 모델에 갔다. `~/.codex/AGENTS.md`도 요청에 실렸다 |
| 지금 인자, 가둠 | 모두 가지 않는다. 모델을 gpt-5.4로 고정한 시험에서 모델에 간 도구는 `message_user` 하나였다(기본 모델은 아래 "기본 모델의 도구"). 첫 요청의 크기가 약 41,000자에서 22,000자로 줄었다(토큰은 재지 않았다) |
| 도구를 모두 켜고 가둠 | 파일이 가지 않는다(권한 프로필이 있어도, 없어도) |
| 주소를 바꾸지 않은 드라이버, 가짜 DNS와 TLS로 `chatgpt.com`을 흉내 냄 | 격리 안에서 이름 풀이, 인증서 확인, ChatGPT 꼴의 로그인, 응답 읽기까지 된다 |
| 로그인 파일을 쓰기도 되게 붙였을 때의 갱신 | 갱신 요청은 나가고 저장은 실패한다(`Resource busy`). 사용자의 로그인이 풀릴 수 있어, 격리 안의 갱신을 막고 파일을 읽기 전용으로 붙였다 |
| 만료된 로그인 | 로그인 파일은 그대로다. 끝나는 방식은 아래 "만료된 로그인" |

### 진짜 모델로 한 번 (재검토, 같은 날)

가둔 드라이버로 기본 모델에 짧은 글 하나: **6.0초, 입력 7,872토큰, 출력 15토큰.** 위의 14,291, 14,245와는 인자도 모델에 간 도구도 다르다. 아래처럼 도구를 더 비우기 전의 수이고, 그 뒤의 토큰은 재지 않았다.

### 기본 모델의 도구 (실제 모델 호출 0회)

모델을 고정하지 않으면 Codex 0.178.0은 gpt-6.3-astra를 고른다. 가짜 모델 서버가 받은 첫 요청:

| 인자 | 모델에 간 도구 | 요청의 크기 |
| --- | --- | --- |
| 기능만 끔(`--disable` 15개) | `exec`, `wait`, `request_user_input_async`, `send_message_to_user_async`, `list_agent_models`, 하위 에이전트의 도구 여섯(`spawn_agent` 등) | 41,390자 |
| 거기에 `agents.enabled=false` | 앞의 넷. MCP 자원 읽기는 목록에 없어도 부르면 답한다 | 33,703자 |
| 거기에 도구 칸을 비운 모델 목록(`model_catalog_json`) | `request_user_input` 하나. 다른 것은 불러도 `unsupported call` | 23,606자 |

모델 목록을 주면 Codex는 서버에 목록(`/models`)을 묻지 않는다. 목록은 `codex debug models --bundled`가 네트워크 없이 낸다(약 1MB, 0.04초).

### 만료된 로그인 (실제 모델 호출 0회)

모델 서버가 401을 내면 Codex는 로그인을 갱신하려 하고, 실패하면 다섯 번까지 다시 한다. 갱신할 주소가 `http://127.0.0.1:9/`이면 그 포트를 듣는 프로그램이 갱신 토큰을 평문으로 받는다. http가 아닌 주소(`axioth-no-login-renewal:/`)이면 요청을 만들다가 실패하고(`builder error`), 어디에도 연결하지 않는다. 드라이버는 이 글이 처음 보일 때 끊어 1초 안팎에 `signed_out`으로 끝낸다.

## 드라이버 인터페이스에 반영한 것

- 응답의 `usage`에 도구가 알려 준 수를 그대로 싣는다(`inputTokens`, `outputTokens`, `cachedInputTokens`). 사용자가 쓴 글보다 훨씬 큰 수가 나올 수 있으므로, 페이지가 그대로 보일 수 있어야 한다.
- 프로그램을 실행하는 길(`process.mjs`의 `runCommand`)은 종료 코드가 0이 아니어도 던지지 않고 표준 출력과 함께 돌려준다. 두 도구 모두 실패의 내용이 표준 출력에 있다.
- 한도 오류에 재설정 시각을 실을 자리를 뒀다(`upstream_limit`의 `resetsAt`).
- 모델을 정하지 않는 실행이 있을 수 있다(도구의 기본값). 지금 Codex 드라이버는 목록의 맨 앞을 적어 준다. 드라이버의 `defaultModel`은 `null`일 수 있고, 그때 응답의 `model`도 `null`이다.
- 시스템 글을 따로 받지 않는 도구가 있다(Codex). 드라이버가 시스템 글과 사용자 글을 이어 넘긴다. 계약은 그대로 `system`과 `user`를 따로 받는다.
- 조각 출력은 도구마다 다르다(Claude Code는 있고 Codex는 없다). 이번에는 넣지 않았고, `stream: true`는 거절한다.

## 재지 못한 것

- 한도에 걸렸을 때, 로그아웃된 상태일 때의 출력.
- 품질: SPARQL을 쓰는 실제 프롬프트로는 돌리지 않았다.
- 큰 입력(7,000토큰쯤)에서의 시간, 다른 모델에서의 시간.
- Codex의 도구를 모두 비운 뒤의 입력 토큰(요청의 글자 수가 준 것만 보았다). 기본값이 아닌 모델의 시간과 토큰.
- 여러 번의 평균과 편차.
- Windows와 macOS.
