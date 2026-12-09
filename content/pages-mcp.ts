// "AI 에이전트에 연결하기(MCP)" 화면의 글. 네 언어를 모두 쓴다. 형식은 content/pages.ts와 같다.
// 구성은 다른 MCP 서버 문서들의 공통 구성을 따랐다: 빠른 시작 → 클라이언트별 연결 → 연결 확인 →
// 도구 레퍼런스 → 작업 흐름 → 예시 프롬프트 → 문제 해결 → 데이터와 제한. 그림은 src/components/McpFigure.tsx.
// 클라이언트 설정은 2026-12-09에 확인했다. Claude Code·Codex·MCP Inspector는 실제로 연결해 보았고, 나머지는 각 공식 문서를 따랐다.
// 도구 이름·매개변수는 src/app/api/mcp/route.ts와 맞춘다. 응답 예시는 실제 응답을 줄인 것이다.
import type { Page, PageBlock } from './pages';

const URL_ = 'https://www.axioth.com/api/mcp';

// ───────── 클라이언트 설정 (언어와 무관) ─────────
const CC_ADD = `claude mcp add --transport http axioth ${URL_}`;
const CC_SCOPE = `# 모든 프로젝트에서 / every project
claude mcp add --transport http --scope user axioth ${URL_}

# 팀과 함께 (.mcp.json) / shared with your team
claude mcp add --transport http --scope project axioth ${URL_}`;
const CC_JSON = `{
  "mcpServers": {
    "axioth": { "type": "http", "url": "${URL_}" }
  }
}`;
const CODEX_ADD = `codex mcp add axioth --url ${URL_}`;
const CODEX_TOML = `# ~/.codex/config.toml
[mcp_servers.axioth]
url = "${URL_}"`;
const CURSOR_JSON = `{
  "mcpServers": {
    "axioth": { "url": "${URL_}" }
  }
}`;
const VSCODE_JSON = `{
  "mcpServers": {
    "axioth": { "type": "http", "url": "${URL_}", "tools": ["*"] }
  }
}`;
const GEMINI_ADD = `gemini mcp add --transport http axioth ${URL_}`;
const GEMINI_JSON = `{
  "mcpServers": {
    "axioth": { "httpUrl": "${URL_}" }
  }
}`;
const INSPECTOR = `npx @modelcontextprotocol/inspector --cli ${URL_} --transport http --method tools/list`;

// ───────── 도구 예시 (실제 응답을 줄임) ─────────
const EX_SEARCH = `search_terms({ "name": "aubergine", "limit": 1 })

→ {
  "results": [{
    "iri": "http://purl.obolibrary.org/obo/FOODON_00003618",
    "label": "eggplant",
    "matchedSynonym": "aubergine",
    "kind": "class",
    "definition": "A berry fruit of an eggplant (Solanum virginianum)",
    "ontology": { "slug": "foodon", "prefix": "FOODON", "foundations": ["bfo"] },
    "brings": {
      "superChain": [
        { "label": "eggplant food product" }, { "label": "plant fruit as vegetable food product" },
        … { "label": "food product" }, { "label": "material entity" }, …
      ]
    }
  }],
  "longerNames": [ … ]
}`;
const EX_DESCRIBE = `describe_iris({ "iris": ["FOODON:00003618", "foaf:Person", "GO:0006338"] })

→ { "results": [
  { "iri": "http://purl.obolibrary.org/obo/FOODON_00003618", "found": true,
    "label": "eggplant", "synonyms": ["aubergine", "brinjal", "egg plant"],
    "definition": "A berry fruit of an eggplant (Solanum virginianum)", "deprecated": false },
  { "iri": "http://xmlns.com/foaf/0.1/Person", "found": true, "label": "Person", … },
  { "iri": "http://purl.obolibrary.org/obo/GO_0006338", "found": null,
    "lookElsewhere": "https://www.ebi.ac.uk/ols4/search?q=…" }
] }`;
const EX_CHECK = `check_iris({ "iris": [
  "http://purl.obolibrary.org/obo/foodon.owl",
  { "iri": "FOODON:00001262", "label": "vegetable food product" },
  "http://xmlns.com/foaf/0.1/Persn"
] })

→ {
  "checked": [
    { "ontology": "foodon", "complete": true, "problems": [] },
    { "ontology": "foaf", "complete": true, "problems": [
      { "iri": "http://xmlns.com/foaf/0.1/Persn", "didYouMean": "http://xmlns.com/foaf/0.1/Person" } ] }
  ],
  "ontologies": [{ "iri": "http://purl.obolibrary.org/obo/foodon.owl", "ontology": "foodon" }],
  "labelMismatches": [{
    "iri": "http://purl.obolibrary.org/obo/FOODON_00001262",
    "yourLabel": "vegetable food product",
    "actualLabel": "botanical fruit food product",
    "similar": false }]
}`;
const EX_ONTO = `search_ontologies({ "query": "provenance", "limit": 3 })
get_ontology({ "slug": "prov-o" })`;

const code = (c: string): PageBlock => ({ code: c });

// 언어별 글. 블록 구성은 아래 build()가 정한다.
type L = {
  title: string; seoTitle: string; lede: string; description: string;
  key: string; toc: string[];
  h: { quick: string; clients: string; verify: string; tools: string; flow: string; prompts: string; trouble: string; limits: string; api: string };
  quick: [string, string];
  cc: [string, string, string]; codex: [string, string]; cursor: string; vscode: string; claudeApp: [string, string]; gemini: [string, string]; other: [string, string];
  verify: string;
  params: [string, string, string, string];
  tools: { terms: string; termsParams: string[][]; describe: string; describeParams: string[][]; check: string; checkParams: string[][]; ontologies: string; ontologiesParams: string[][] };
  flow: [string, string];
  prompts: string[];
  trouble: { q: string; a: string }[];
  limits: string[];
  api: string;
  go: { href: string; title: string; note: string }[];
};

function build(l: L): Page {
  const H = (h3: string, id?: string): PageBlock => ({ h3, id });
  const T = (rows: string[][]): PageBlock => ({ table: { head: [...l.params], rows } });
  return {
    title: l.title, seoTitle: l.seoTitle, lede: l.lede, description: l.description,
    published: '2026-12-08', updated: '2026-12-09',
    blocks: [
      { key: l.key },
      { fig: 'mcp-how' },
      { ul: l.toc },

      { h: l.h.quick, id: 'quick-start' },
      { p: l.quick[0] }, code(CC_ADD), code(CODEX_ADD), { p: l.quick[1] },

      { h: l.h.clients, id: 'clients' },
      H('Claude Code', 'claude-code'), { p: l.cc[0] }, code(CC_SCOPE), { p: l.cc[1] }, code(CC_JSON), { p: l.cc[2] },
      H('Codex (CLI · IDE)', 'codex'), { p: l.codex[0] }, code(CODEX_TOML), { p: l.codex[1] },
      H('Cursor', 'cursor'), { p: l.cursor }, code(CURSOR_JSON),
      H('VS Code (GitHub Copilot)', 'vscode'), { p: l.vscode }, code(VSCODE_JSON),
      H(l.claudeApp[0], 'claude-app'), { p: l.claudeApp[1] },
      H('Gemini CLI', 'gemini-cli'), { p: l.gemini[0] }, code(GEMINI_ADD), { p: l.gemini[1] }, code(GEMINI_JSON),
      H(l.other[0], 'other'), { p: l.other[1] },

      { h: l.h.verify, id: 'verify' },
      { p: l.verify }, code(INSPECTOR),

      { h: l.h.flow, id: 'numeric-iris' },
      { p: l.flow[0] }, { fig: 'mcp-loop' },
      { p: l.flow[1] }, { fig: 'mcp-catch' },

      { h: l.h.tools, id: 'tools' },
      H('search_terms'), { p: l.tools.terms }, T(l.tools.termsParams), code(EX_SEARCH),
      H('describe_iris'), { p: l.tools.describe }, T(l.tools.describeParams), code(EX_DESCRIBE),
      H('check_iris'), { p: l.tools.check }, T(l.tools.checkParams), code(EX_CHECK),
      H('search_ontologies · get_ontology'), { p: l.tools.ontologies }, T(l.tools.ontologiesParams), code(EX_ONTO),

      { h: l.h.prompts, id: 'prompts' },
      ...l.prompts.map((x) => code(x)),

      { qa: { title: l.h.trouble, items: l.trouble } },

      { h: l.h.limits, id: 'limits' },
      { ul: l.limits },

      { h: l.h.api, id: 'http-api' },
      { p: l.api },
      { table: { head: ['MCP', 'HTTP'], rows: [
        ['`search_terms`', '`GET /api/v1/terms?q=aubergine`'],
        ['`describe_iris`', '`GET /api/v1/describe?iri=FOODON:00003618` · `POST /api/v1/describe {"iris": [...]}`'],
        ['`check_iris`', '`GET /api/v1/check?iri=…` · `POST /api/v1/check {"iris": [...]}`'],
        ['`search_ontologies` · `get_ontology`', '`GET /api/v1/ontologies?q=…` · `GET /api/v1/ontologies/{slug}`'],
      ] } },
      { go: l.go },
    ],
  };
}

const KO: L = {
  title: 'AI 에이전트에 연결하기 (MCP)',
  seoTitle: 'Axioth MCP 서버: Claude Code·Codex·Cursor에서 온톨로지 용어와 IRI 확인하기',
  lede: '코딩 에이전트가 IRI를 지어내지 않고 Axioth에 묻게 합니다. 숫자 IRI는 이름과 함께 쓰고, 틀린 번호는 스스로 잡습니다.',
  description: 'Axioth Ontology Hub MCP 서버 연결 방법(Claude Code, Codex, Cursor, VS Code, Claude 앱, Gemini CLI), 연결 확인, 도구 레퍼런스와 응답 예시, 예시 프롬프트, 문제 해결.',
  key: `읽기 전용 · 키와 가입 불필요 · Streamable HTTP · ${URL_}`,
  toc: ['[빠른 시작](#quick-start)', '[클라이언트별 연결](#clients): Claude Code, Codex, Cursor, VS Code, Claude 앱, Gemini CLI', '[연결 확인](#verify)', '[숫자 IRI를 쓰는 방법](#numeric-iris)', '[도구 레퍼런스](#tools)', '[예시 프롬프트](#prompts)', '[문제 해결](#short-answers)', '[데이터와 제한](#limits)'],
  h: { quick: '빠른 시작', clients: '클라이언트별 연결', verify: '연결 확인', tools: '도구 레퍼런스', flow: '숫자 IRI를 쓰는 방법', prompts: '예시 프롬프트', trouble: '문제 해결', limits: '데이터와 제한', api: '같은 기능의 HTTP API' },
  quick: [
    'Claude Code는 위, Codex는 아래 명령 한 줄이면 됩니다.',
    '에이전트에게 "axioth로 FOODON:00003618이 뭔지 알려 줘"라고 해 보세요. eggplant와 동의어 aubergine이 나오면 연결된 것입니다.',
  ],
  cc: [
    '기본은 지금 프로젝트에서만 쓰입니다. 다른 범위는 `--scope`로 정합니다.',
    '`project` 범위는 프로젝트 루트의 `.mcp.json`에 적힙니다. 저장소에 올리면 팀원도 같은 서버를 씁니다.',
    '`/mcp` 또는 `claude mcp list`로 상태를 봅니다.',
  ],
  codex: [
    'Codex CLI와 IDE 확장은 `~/.codex/config.toml`을 함께 씁니다. 명령 대신 직접 적어도 됩니다.',
    '`codex mcp list` 또는 Codex 안의 `/mcp`로 확인합니다. 도구가 모두 읽기 전용(`readOnlyHint`)이라 호출할 때마다 승인을 묻지 않고, `codex exec`에서도 바로 쓰입니다.',
  ],
  cursor: '모든 프로젝트에는 `~/.cursor/mcp.json`, 한 프로젝트에는 `.cursor/mcp.json`에 적습니다.',
  vscode: 'GitHub Copilot의 `~/.copilot/mcp-config.json`이나 저장소 루트의 `.mcp.json`에 적습니다. `type`은 `"http"`여야 합니다. 명령 팔레트의 Chat: Open Customizations → MCP Servers → Add Server로 추가해도 됩니다.',
  claudeApp: [
    'Claude 앱 (데스크톱 · 웹)',
    '[커넥터 화면](https://claude.ai/customize/connectors)에서 사용자 지정 커넥터 추가를 고르고 주소를 넣은 뒤 "로그인 없음"을 고릅니다. 무료 요금제는 하나까지, Team·Enterprise는 조직 소유자가 조직 설정에서 추가합니다.',
  ],
  gemini: [
    '`--transport http`를 빼면 로컬 프로그램으로 여기므로 꼭 넣습니다.',
    '`settings.json`에는 `url`이 아니라 `httpUrl`을 씁니다.',
  ],
  other: ['그 밖의 클라이언트', 'Streamable HTTP를 지원하면 위 주소로 연결됩니다. 인증은 "없음"을 고릅니다.'],
  verify: '클라이언트와 상관없이 MCP Inspector로 확인할 수 있습니다. 도구 다섯 개가 나오면 정상입니다.',
  params: ['매개변수', '형식', '필수', '설명'],
  tools: {
    terms: '이름으로 클래스·속성을 찾습니다. 라벨, IRI 끝 이름, 정확한 동의어가 같으면 찾고, 동의어로 찾았으면 `matchedSynonym`에 적습니다. 결과마다 상위 온톨로지(`foundations`)와 가져오면 딸려 오는 상위 사슬(`brings`)을 줍니다. 그대로의 이름이 없으면 `longerNames`를 봅니다(FoodOn에 coffee는 없고 coffee beverage가 있습니다).',
    termsParams: [['`name`', 'string', '예', '예: Person, hasPart, aubergine'], ['`limit`', 'number', '아니요', '기본 15, 최대 100']],
    describe: 'IRI의 이름, 정의, 동의어, 폐기 여부를 한 번에 줍니다. `FOODON:00003618` 같은 줄임 표기도 받습니다. `found`가 `null`이면 Axioth가 그 온톨로지를 일부만 알아 판단할 수 없다는 뜻이고, `lookElsewhere`로 OLS 주소를 줍니다.',
    describeParams: [['`iris`', 'string[]', '예', 'IRI 또는 줄임 표기, 500개까지']],
    check: 'IRI가 있는지, 폐기되지 않았는지 확인합니다. 철자가 틀린 이름에는 `didYouMean`을 제안합니다. 숫자 IRI는 `{iri, label}`로 의도한 이름을 함께 주면 `labelMismatches`로 틀린 번호를 잡습니다. 낱말이 겹치기만 하면(milk와 cow milk (liquid)) `similar: true`이고 주석만 고치면 됩니다.',
    checkParams: [['`iris`', '(string | {iri, label})[]', '예', '500개까지']],
    ontologies: '이름·접두어·주제로 온톨로지를 찾고(`search_ontologies`), 하나의 정의 파일·가져오는 온톨로지·대표 용어를 봅니다(`get_ontology`).',
    ontologiesParams: [['`query`', 'string', '예', '`search_ontologies`. 예: provenance, foaf'], ['`limit`', 'number', '아니요', '기본 10, 최대 50'], ['`slug`', 'string', '예', '`get_ontology`']],
  },
  flow: [
    'BFO, FoodOn, GO 같은 생명과학 온톨로지는 클래스 IRI가 숫자입니다. 에이전트는 이름으로 찾고, 이름을 주석으로 함께 쓰고, 끝에 다시 검사합니다. 서버가 연결될 때 이 규칙을 에이전트에게 알려 줍니다.',
    '마지막 검사에 이름을 함께 넘기는 이유는 이렇습니다.',
  ],
  prompts: [
    '이 파일의 FoodOn 숫자 IRI마다 axioth describe_iris로 이름을 확인해서 주석으로 달아 줘.\n다른 내용은 바꾸지 마.',
    '카페 메뉴 온톨로지에 쓸 재료 클래스를 FoodOn에서 찾아 줘: 우유, 설탕, 물, 커피.\n이름이 그대로 없으면 longerNames에서 고르고, 후보마다 상위 사슬을 보여 줘.\n내가 고를 때까지 파일은 고치지 마.',
    '이 ttl의 바깥 IRI를 모두 axioth check_iris로 검사해 줘.\n숫자 IRI는 옆 주석을 label로 넘기고, labelMismatches와 problems를 표로 정리해 줘.',
  ],
  trouble: [
    { q: '연결했는데 도구가 보이지 않습니다.', a: '클라이언트를 다시 시작하고 /mcp(Claude Code), codex mcp list, gemini mcp list로 상태를 보세요. .mcp.json으로 추가했다면 처음 열 때 승인해야 합니다.' },
    { q: '주소를 브라우저로 열면 오류가 나옵니다.', a: '정상입니다. 이 서버는 POST만 받으므로 브라우저의 GET에는 405를 돌려줍니다.' },
    { q: 'describe_iris가 found: null을 돌려줍니다.', a: 'GO, ChEBI처럼 아주 큰 온톨로지 약 100개는 상위 용어 일부만 갖고 있어서입니다. 없다는 뜻이 아니니 lookElsewhere 주소(EBI OLS)에서 확인하세요.' },
    { q: '찾는 이름이 search_terms에 나오지 않습니다.', a: '라벨, IRI 끝 이름, 정확한 동의어가 같아야 찾습니다. longerNames의 이름이나 영어 이름으로 다시 찾아보세요. 뜻만 비슷한 이름(matcha와 green tea (powdered))은 찾지 못합니다.' },
  ],
  limits: [
    '데이터는 공개 레지스트리에서 {date}에 모았습니다. 이름이 같아도 뜻이 같다는 보장은 없습니다.',
    '정의 파일을 읽은 온톨로지 약 2,300개는 용어를 모두 갖고, 가장 큰 약 100개는 상위 용어 일부만 갖습니다.',
    '주소마다 1분에 60번까지 요청할 수 있습니다. IRI는 한 번에 500개까지 묶어 보낼 수 있습니다.',
    '도구별 호출 횟수만 날짜별로 셉니다. 보낸 IRI와 내용은 저장하지 않습니다.',
  ],
  api: '에이전트가 아닌 프로그램에서는 HTTP API를 씁니다. 키가 필요 없고 CORS가 열려 있습니다.',
  go: [
    { href: '/terms', title: '용어로 찾기', note: '같은 데이터를 화면에서 찾아봅니다.' },
    { href: '/make/check', title: '내 온톨로지 분석', note: '파일을 넣으면 바깥 IRI를 한꺼번에 확인합니다.' },
  ],
};

const EN: L = {
  title: 'Connect an AI agent (MCP)',
  seoTitle: 'Axioth MCP server: check ontology terms and IRIs from Claude Code, Codex and Cursor',
  lede: 'Coding agents ask Axioth instead of inventing IRIs. They write numeric IRIs with their names and catch a wrong number themselves.',
  description: 'How to connect the Axioth Ontology Hub MCP server (Claude Code, Codex, Cursor, VS Code, the Claude app, Gemini CLI), check the connection, the tool reference with example responses, example prompts and troubleshooting.',
  key: `Read-only · no key or sign-up · Streamable HTTP · ${URL_}`,
  toc: ['[Quick start](#quick-start)', '[Connect your client](#clients): Claude Code, Codex, Cursor, VS Code, the Claude app, Gemini CLI', '[Check the connection](#verify)', '[Writing numeric IRIs](#numeric-iris)', '[Tool reference](#tools)', '[Example prompts](#prompts)', '[Troubleshooting](#short-answers)', '[Data and limits](#limits)'],
  h: { quick: 'Quick start', clients: 'Connect your client', verify: 'Check the connection', tools: 'Tool reference', flow: 'Writing numeric IRIs', prompts: 'Example prompts', trouble: 'Troubleshooting', limits: 'Data and limits', api: 'The same over HTTP' },
  quick: [
    'One command: Claude Code above, Codex below.',
    'Ask your agent "use axioth to tell me what FOODON:00003618 is". If it answers eggplant, with the synonym aubergine, you are connected.',
  ],
  cc: [
    'By default the server is available in the current project only. Set another scope with `--scope`.',
    'The `project` scope writes `.mcp.json` at the project root. Commit it and your team uses the same server.',
    'Check with `/mcp` or `claude mcp list`.',
  ],
  codex: [
    'The Codex CLI and IDE extension share `~/.codex/config.toml`. You can also write it by hand.',
    'Check with `codex mcp list` or `/mcp` inside Codex. Every tool is read-only (`readOnlyHint`), so Codex does not ask for approval on each call, and `codex exec` works too.',
  ],
  cursor: 'Write it in `~/.cursor/mcp.json` for every project, or `.cursor/mcp.json` for one.',
  vscode: 'Write it in GitHub Copilot\'s `~/.copilot/mcp-config.json` or in `.mcp.json` at the repository root. `type` must be `"http"`. Or add it from the command palette: Chat: Open Customizations → MCP Servers → Add Server.',
  claudeApp: [
    'The Claude app (desktop and web)',
    'On the [connectors page](https://claude.ai/customize/connectors), add a custom connector with the address and pick "No sign-in". The Free plan allows one; on Team and Enterprise an Owner adds it in Organization settings.',
  ],
  gemini: [
    'Keep `--transport http`; without it Gemini CLI treats the server as a local program.',
    'In `settings.json`, use `httpUrl`, not `url`.',
  ],
  other: ['Other clients', 'Any client with Streamable HTTP connects with the address above. Choose no authentication.'],
  verify: 'Whatever your client, the MCP Inspector shows whether the server answers. You should see five tools.',
  params: ['Parameter', 'Type', 'Required', 'Description'],
  tools: {
    terms: 'Finds classes and properties by name. It matches the label, the IRI\'s local name or an exact synonym, and says in `matchedSynonym` when a synonym matched. Each result has the upper ontology (`foundations`) and the parent chain reuse brings along (`brings`). When the exact name is missing, see `longerNames` (FoodOn has no coffee but has coffee beverage).',
    termsParams: [['`name`', 'string', 'yes', 'e.g. Person, hasPart, aubergine'], ['`limit`', 'number', 'no', 'Default 15, at most 100']],
    describe: 'Name, definition, synonyms and deprecation for many IRIs at once, in full or short form such as `FOODON:00003618`. `found: null` means Axioth holds only part of that ontology and cannot tell; `lookElsewhere` then gives an OLS link.',
    describeParams: [['`iris`', 'string[]', 'yes', 'IRIs or short forms, up to 500']],
    check: 'Checks that IRIs exist and are not deprecated, and suggests `didYouMean` for misspelt names. For numeric IRIs pass the name you mean as `{iri, label}`; `labelMismatches` catches a wrong number. When the words merely overlap (milk and cow milk (liquid)), `similar` is true and only the comment needs fixing.',
    checkParams: [['`iris`', '(string | {iri, label})[]', 'yes', 'Up to 500']],
    ontologies: 'Find ontologies by name, prefix or topic (`search_ontologies`), and see one ontology\'s definition file, imports and sample terms (`get_ontology`).',
    ontologiesParams: [['`query`', 'string', 'yes', '`search_ontologies`, e.g. provenance, foaf'], ['`limit`', 'number', 'no', 'Default 10, at most 50'], ['`slug`', 'string', 'yes', '`get_ontology`']],
  },
  flow: [
    'Life-science ontologies such as BFO, FoodOn and GO name classes with numbers. The agent finds them by name, writes the name as a comment, and checks again at the end. The server gives agents this rule when they connect.',
    'Why the final check takes the name too:',
  ],
  prompts: [
    'For each FoodOn numeric IRI in this file, look up its name with axioth describe_iris\nand add it as a comment. Change nothing else.',
    'Find FoodOn classes for the ingredients in our cafe menu ontology: milk, sugar, water, coffee.\nWhen a name is missing, pick from longerNames, and show each candidate\'s parent chain.\nDo not edit the file until I choose.',
    'Check every external IRI in this ttl with axioth check_iris.\nPass the comment next to each numeric IRI as its label, and list labelMismatches and problems in a table.',
  ],
  trouble: [
    { q: 'I connected, but no tools show up.', a: 'Restart the client and check with /mcp (Claude Code), codex mcp list or gemini mcp list. With .mcp.json, approve the server when you first open the project.' },
    { q: 'Opening the address in a browser shows an error.', a: 'That is expected. The server takes POST only, so a browser\'s GET gets a 405.' },
    { q: 'describe_iris returns found: null.', a: 'Axioth holds only the upper terms of about 100 very large ontologies such as GO and ChEBI. It does not mean the IRI is missing; check the lookElsewhere link (EBI OLS).' },
    { q: 'search_terms does not find my name.', a: 'It needs the same label, local name or exact synonym. Try a name from longerNames or the English name. Names that only mean something similar (matcha and green tea (powdered)) are not found.' },
  ],
  limits: [
    'The data comes from public registries, collected {date}. A matching name does not guarantee the same meaning.',
    'Axioth holds every term of about 2,300 ontologies whose definition file it reads, and only the upper terms of the largest 100 or so.',
    '60 requests a minute per address. Send up to 500 IRIs in one call.',
    'Only calls per tool per day are counted. The IRIs and content you send are not stored.',
  ],
  api: 'Programs that are not agents can use the HTTP API, with no key and open CORS.',
  go: [
    { href: '/terms', title: 'Find by term', note: 'Search the same data on screen.' },
    { href: '/make/check', title: 'Analyse your ontology', note: 'Drop in a file to check all its external IRIs at once.' },
  ],
};

const JA: L = {
  title: 'AI エージェントにつなぐ (MCP)',
  seoTitle: 'Axioth MCP サーバー: Claude Code・Codex・Cursor からオントロジー用語と IRI を確かめる',
  lede: 'コーディングエージェントが IRI を作り出さず Axioth に問い合わせます。数字の IRI は名前と一緒に書き、間違った番号は自分で見つけます。',
  description: 'Axioth Ontology Hub の MCP サーバーのつなぎ方 (Claude Code、Codex、Cursor、VS Code、Claude アプリ、Gemini CLI)、接続の確認、ツールリファレンスと応答例、プロンプト例、トラブルシューティング。',
  key: `読み取り専用 · キーも登録も不要 · Streamable HTTP · ${URL_}`,
  toc: ['[クイックスタート](#quick-start)', '[クライアント別の接続](#clients): Claude Code、Codex、Cursor、VS Code、Claude アプリ、Gemini CLI', '[接続の確認](#verify)', '[数字の IRI の書き方](#numeric-iris)', '[ツールリファレンス](#tools)', '[プロンプト例](#prompts)', '[トラブルシューティング](#short-answers)', '[データと制限](#limits)'],
  h: { quick: 'クイックスタート', clients: 'クライアント別の接続', verify: '接続の確認', tools: 'ツールリファレンス', flow: '数字の IRI の書き方', prompts: 'プロンプト例', trouble: 'トラブルシューティング', limits: 'データと制限', api: '同じ機能の HTTP API' },
  quick: [
    'Claude Code は上、Codex は下のコマンド 1 行です。',
    'エージェントに「axioth で FOODON:00003618 が何か教えて」と頼んでみてください。eggplant と同義語 aubergine が返ればつながっています。',
  ],
  cc: [
    '既定では今のプロジェクトだけで使われます。ほかの範囲は `--scope` で決めます。',
    '`project` スコープはプロジェクトのルートの `.mcp.json` に書かれます。リポジトリに入れればチームも同じサーバーを使えます。',
    '`/mcp` か `claude mcp list` で状態を確認します。',
  ],
  codex: [
    'Codex の CLI と IDE 拡張は `~/.codex/config.toml` を共有します。直接書いても構いません。',
    '`codex mcp list` か Codex の中の `/mcp` で確認します。ツールはすべて読み取り専用 (`readOnlyHint`) なので、呼び出しのたびに承認を求めず、`codex exec` でもそのまま使えます。',
  ],
  cursor: 'すべてのプロジェクトには `~/.cursor/mcp.json`、1 つのプロジェクトには `.cursor/mcp.json` に書きます。',
  vscode: 'GitHub Copilot の `~/.copilot/mcp-config.json` か、リポジトリのルートの `.mcp.json` に書きます。`type` は `"http"` にします。コマンドパレットの Chat: Open Customizations → MCP Servers → Add Server からも追加できます。',
  claudeApp: [
    'Claude アプリ (デスクトップ・Web)',
    '[コネクタのページ](https://claude.ai/customize/connectors)でカスタムコネクタを追加し、アドレスを入れて「サインインなし」を選びます。Free プランは 1 つまで、Team・Enterprise では組織のオーナーが組織設定で追加します。',
  ],
  gemini: [
    '`--transport http` を付けないとローカルのプログラムと見なされます。',
    '`settings.json` では `url` ではなく `httpUrl` を使います。',
  ],
  other: ['その他のクライアント', 'Streamable HTTP に対応していれば上のアドレスでつながります。認証は「なし」を選びます。'],
  verify: 'クライアントに関係なく、MCP Inspector で確かめられます。ツールが 5 つ出れば正常です。',
  params: ['パラメータ', '型', '必須', '説明'],
  tools: {
    terms: '名前からクラス・プロパティを探します。ラベル、IRI の末尾の名前、完全一致の同義語のどれかが同じなら見つけ、同義語で見つけたときは `matchedSynonym` に書きます。結果ごとに上位オントロジー (`foundations`) と、再利用で付いてくる上位の連なり (`brings`) を返します。名前がそのままなければ `longerNames` を見ます (FoodOn に coffee はなく coffee beverage があります)。',
    termsParams: [['`name`', 'string', 'はい', '例: Person、hasPart、aubergine'], ['`limit`', 'number', 'いいえ', '既定 15、最大 100']],
    describe: 'IRI の名前、定義、同義語、廃止かどうかをまとめて返します。`FOODON:00003618` のような短い表記も受け付けます。`found` が `null` なら、Axioth がそのオントロジーの一部しか知らず判断できないという意味で、`lookElsewhere` に OLS のリンクが入ります。',
    describeParams: [['`iris`', 'string[]', 'はい', 'IRI か短い表記、500 個まで']],
    check: 'IRI が実在し廃止されていないかを確かめ、綴りを間違えた名前には `didYouMean` を示します。数字の IRI は `{iri, label}` で意図した名前を渡すと、`labelMismatches` で間違った番号を見つけます。単語が重なるだけなら (milk と cow milk (liquid)) `similar: true` で、コメントを直せば済みます。',
    checkParams: [['`iris`', '(string | {iri, label})[]', 'はい', '500 個まで']],
    ontologies: '名前・接頭辞・テーマでオントロジーを探し (`search_ontologies`)、1 つの定義ファイル・インポート・代表的な用語を見ます (`get_ontology`)。',
    ontologiesParams: [['`query`', 'string', 'はい', '`search_ontologies`。例: provenance、foaf'], ['`limit`', 'number', 'いいえ', '既定 10、最大 50'], ['`slug`', 'string', 'はい', '`get_ontology`']],
  },
  flow: [
    'BFO、FoodOn、GO などの生命科学のオントロジーは、クラスの IRI が数字です。エージェントは名前で探し、名前をコメントで一緒に書き、最後にもう一度検査します。サーバーは接続時にこの決まりをエージェントに伝えます。',
    '最後の検査に名前も渡す理由は次のとおりです。',
  ],
  prompts: [
    'このファイルの FoodOn の数字の IRI ごとに axioth の describe_iris で名前を確かめ、\nコメントで付けて。ほかは変えないで。',
    'カフェのメニューのオントロジーに使う材料のクラスを FoodOn から探して: 牛乳、砂糖、水、コーヒー。\n名前がそのままなければ longerNames から選び、候補ごとに上位の連なりを見せて。\n私が選ぶまでファイルは直さないで。',
    'この ttl の外部 IRI をすべて axioth の check_iris で検査して。\n数字の IRI は横のコメントを label として渡し、labelMismatches と problems を表にまとめて。',
  ],
  trouble: [
    { q: 'つないだのにツールが表示されません。', a: 'クライアントを再起動し、/mcp (Claude Code)、codex mcp list、gemini mcp list で状態を確認してください。.mcp.json で追加した場合は、初めて開くときに承認が必要です。' },
    { q: 'アドレスをブラウザで開くとエラーになります。', a: '正常です。このサーバーは POST だけを受け付けるため、ブラウザの GET には 405 を返します。' },
    { q: 'describe_iris が found: null を返します。', a: 'GO、ChEBI など非常に大きいオントロジー約 100 件は上位の用語の一部しか持っていないためです。存在しないという意味ではないので、lookElsewhere のリンク (EBI OLS) で確かめてください。' },
    { q: '探している名前が search_terms に出ません。', a: 'ラベル、IRI の末尾の名前、完全一致の同義語が同じ場合だけ見つかります。longerNames の名前か英語の名前で探し直してください。意味が近いだけの名前 (matcha と green tea (powdered)) は見つかりません。' },
  ],
  limits: [
    'データは公開レジストリから {date} に集めたものです。名前が同じでも意味が同じとは限りません。',
    '定義ファイルを読んだ約 2,300 件のオントロジーは用語をすべて持ち、最大級の約 100 件は上位の用語の一部だけを持ちます。',
    'アドレスごとに 1 分あたり 60 回まで要求できます。IRI は 1 回に 500 個までまとめて送れます。',
    'ツールごとの呼び出し回数だけを日ごとに数えます。送った IRI や内容は保存しません。',
  ],
  api: 'エージェント以外のプログラムからは HTTP API を使えます。キーは不要で、CORS は開いています。',
  go: [
    { href: '/terms', title: '用語で探す', note: '同じデータを画面で探します。' },
    { href: '/make/check', title: '自分のオントロジーを分析', note: 'ファイルを入れると外部の IRI をまとめて確かめます。' },
  ],
};

const ZH: L = {
  title: '连接 AI 智能体 (MCP)',
  seoTitle: 'Axioth MCP 服务器：在 Claude Code、Codex、Cursor 中核对本体术语和 IRI',
  lede: '让编程智能体查询 Axioth，而不是编造 IRI。数字 IRI 附上名称书写，写错的编号由智能体自己发现。',
  description: '如何连接 Axioth Ontology Hub 的 MCP 服务器（Claude Code、Codex、Cursor、VS Code、Claude 应用、Gemini CLI）、检查连接、工具参考与响应示例、提示示例和故障排除。',
  key: `只读 · 无需密钥或注册 · Streamable HTTP · ${URL_}`,
  toc: ['[快速开始](#quick-start)', '[按客户端连接](#clients)：Claude Code、Codex、Cursor、VS Code、Claude 应用、Gemini CLI', '[检查连接](#verify)', '[如何书写数字 IRI](#numeric-iris)', '[工具参考](#tools)', '[提示示例](#prompts)', '[故障排除](#short-answers)', '[数据与限制](#limits)'],
  h: { quick: '快速开始', clients: '按客户端连接', verify: '检查连接', tools: '工具参考', flow: '如何书写数字 IRI', prompts: '提示示例', trouble: '故障排除', limits: '数据与限制', api: '同样功能的 HTTP API' },
  quick: [
    '一条命令即可：上面是 Claude Code，下面是 Codex。',
    '对智能体说“用 axioth 告诉我 FOODON:00003618 是什么”。返回 eggplant 和同义词 aubergine 即表示已连接。',
  ],
  cc: [
    '默认只在当前项目中可用，其他范围用 `--scope` 指定。',
    '`project` 范围写入项目根目录的 `.mcp.json`。提交到仓库后，团队会使用同一个服务器。',
    '用 `/mcp` 或 `claude mcp list` 查看状态。',
  ],
  codex: [
    'Codex CLI 和 IDE 扩展共用 `~/.codex/config.toml`，也可以手动写入。',
    '用 `codex mcp list` 或 Codex 中的 `/mcp` 确认。所有工具都是只读的（`readOnlyHint`），Codex 不会每次调用都请求批准，`codex exec` 中也能直接使用。',
  ],
  cursor: '所有项目写入 `~/.cursor/mcp.json`，单个项目写入 `.cursor/mcp.json`。',
  vscode: '写入 GitHub Copilot 的 `~/.copilot/mcp-config.json` 或仓库根目录的 `.mcp.json`。`type` 必须是 `"http"`。也可以在命令面板中用 Chat: Open Customizations → MCP Servers → Add Server 添加。',
  claudeApp: [
    'Claude 应用（桌面版和网页版）',
    '在[连接器页面](https://claude.ai/customize/connectors)添加自定义连接器，输入地址并选择“无需登录”。免费方案最多一个；Team 和 Enterprise 由组织所有者在组织设置中添加。',
  ],
  gemini: [
    '请保留 `--transport http`，否则 Gemini CLI 会把它当作本地程序。',
    '`settings.json` 中使用 `httpUrl` 而不是 `url`。',
  ],
  other: ['其他客户端', '支持 Streamable HTTP 的客户端都可以用上面的地址连接，认证选择“无”。'],
  verify: '无论使用哪个客户端，都可以用 MCP Inspector 确认。看到五个工具即为正常。',
  params: ['参数', '类型', '必填', '说明'],
  tools: {
    terms: '按名称查找类和属性。标签、IRI 末尾名称或完全同义词相同即可找到；通过同义词找到时写在 `matchedSynonym` 中。每个结果给出上层本体（`foundations`）和复用后带来的上位链（`brings`）。没有完全相同的名称时，请看 `longerNames`（FoodOn 没有 coffee，但有 coffee beverage）。',
    termsParams: [['`name`', 'string', '是', '如 Person、hasPart、aubergine'], ['`limit`', 'number', '否', '默认 15，最多 100']],
    describe: '一次返回多个 IRI 的名称、定义、同义词和是否弃用，也接受 `FOODON:00003618` 这样的简写。`found` 为 `null` 表示 Axioth 只掌握该本体的一部分，无法判断，此时 `lookElsewhere` 给出 OLS 链接。',
    describeParams: [['`iris`', 'string[]', '是', 'IRI 或简写，最多 500 个']],
    check: '检查 IRI 是否存在、是否弃用，拼错的名称会给出 `didYouMean`。数字 IRI 请以 `{iri, label}` 传入想要的名称，`labelMismatches` 会发现写错的编号。只是单词重叠时（milk 与 cow milk (liquid)），`similar` 为 true，只需修改注释。',
    checkParams: [['`iris`', '(string | {iri, label})[]', '是', '最多 500 个']],
    ontologies: '按名称、前缀或主题查找本体（`search_ontologies`），查看单个本体的定义文件、导入和代表性术语（`get_ontology`）。',
    ontologiesParams: [['`query`', 'string', '是', '`search_ontologies`，如 provenance、foaf'], ['`limit`', 'number', '否', '默认 10，最多 50'], ['`slug`', 'string', '是', '`get_ontology`']],
  },
  flow: [
    'BFO、FoodOn、GO 等生命科学本体用数字为类命名。智能体按名称查找，把名称作为注释一起写，最后再检查一次。连接时服务器会把这条规则告诉智能体。',
    '最后的检查为什么要连同名称一起传入：',
  ],
  prompts: [
    '对这个文件里的每个 FoodOn 数字 IRI，用 axioth 的 describe_iris 确认名称并加注释。\n其他内容不要改。',
    '为咖啡馆菜单本体从 FoodOn 中查找配料类：牛奶、糖、水、咖啡。\n名称不存在时从 longerNames 中选，并给出每个候选的上位链。\n在我选定之前不要修改文件。',
    '用 axioth 的 check_iris 检查这个 ttl 中的所有外部 IRI。\n数字 IRI 把旁边的注释作为 label 传入，并把 labelMismatches 和 problems 整理成表格。',
  ],
  trouble: [
    { q: '已经连接，但看不到工具。', a: '请重启客户端，并用 /mcp（Claude Code）、codex mcp list 或 gemini mcp list 查看状态。以 .mcp.json 添加时，首次打开项目需要批准。' },
    { q: '在浏览器中打开地址显示错误。', a: '这是正常的。服务器只接受 POST，浏览器的 GET 会得到 405。' },
    { q: 'describe_iris 返回 found: null。', a: 'Axioth 对 GO、ChEBI 等约 100 个超大本体只有部分上层术语。这并不表示 IRI 不存在，请在 lookElsewhere 链接（EBI OLS）中确认。' },
    { q: 'search_terms 找不到我要的名称。', a: '需要标签、IRI 末尾名称或完全同义词相同。请用 longerNames 中的名称或英文名称重新查找。只是意思相近的名称（matcha 与 green tea (powdered)）找不到。' },
  ],
  limits: [
    '数据来自公开登记库，采集于 {date}。名称相同不代表含义相同。',
    '读取了定义文件的约 2,300 个本体拥有全部术语，最大的约 100 个只有部分上层术语。',
    '每个地址每分钟最多 60 次请求，一次最多传入 500 个 IRI。',
    '只按日统计每个工具的调用次数，不保存你发送的 IRI 和内容。',
  ],
  api: '非智能体程序可以使用 HTTP API，无需密钥，CORS 开放。',
  go: [
    { href: '/terms', title: '按术语查找', note: '在页面上检索同样的数据。' },
    { href: '/make/check', title: '分析你的本体', note: '放入文件，一次检查全部外部 IRI。' },
  ],
};

export const MCP_PAGE = { en: build(EN), 'zh-Hans': build(ZH), ja: build(JA), ko: build(KO) };
