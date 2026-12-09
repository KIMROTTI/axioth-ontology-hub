// "AI 에이전트에 연결하기(MCP)" 화면의 글. 네 언어를 모두 쓴다. 형식은 content/pages.ts와 같다.
// 구성은 다른 MCP 서버 문서들의 공통 구성을 따랐다: 빠른 시작 → 클라이언트별 연결 → 연결 확인 →
// 도구 레퍼런스 → 작업 흐름 → 예시 프롬프트 → 문제 해결 → 데이터와 제한.
// 클라이언트 설정은 2026-12-09에 확인했다. Claude Code·Codex·MCP Inspector는 실제로 연결해 보았고, 나머지는 각 공식 문서를 따랐다.
// 도구 이름·매개변수는 src/app/api/mcp/route.ts와 맞춘다. 응답 예시는 실제 응답을 줄인 것이다.
import type { Page, PageBlock } from './pages';

const URL_ = 'https://www.axioth.com/api/mcp';

// ───────── 클라이언트 설정 (언어와 무관) ─────────
const CC_ADD = `claude mcp add --transport http axioth ${URL_}`;
const CC_SCOPE = `# 모든 프로젝트에서 쓰기 / all projects
claude mcp add --transport http --scope user axioth ${URL_}

# 팀과 함께 쓰기: 프로젝트 루트의 .mcp.json에 적힌다 / shared via .mcp.json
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
const CODEX_CHECK = `codex mcp list
codex mcp get axioth`;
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
const CURL = `curl -s -X POST ${URL_} \\
  -H 'content-type: application/json' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"describe_iris","arguments":{"iris":["FOODON:00003618"]}}}'`;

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
const TURTLE = `@prefix cafe: <https://example.org/cafe#> .
@prefix obo:  <http://purl.obolibrary.org/obo/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

cafe:Kimchi rdfs:subClassOf obo:FOODON_00001261 .  # vegetable food product`;

const code = (c: string): PageBlock => ({ code: c });

// 언어별 글. 블록 구성은 아래 build()가 정한다.
type L = {
  title: string; seoTitle: string; lede: string; description: string;
  key: string; toc: string[];
  h: { quick: string; clients: string; verify: string; tools: string; flow: string; prompts: string; trouble: string; limits: string; api: string };
  quick: string[];
  cc: string[]; codex: string[]; cursor: string[]; vscode: string[]; claudeApp: string[]; gemini: string[]; other: [string, string];
  verify: string[];
  params: [string, string, string, string];
  tools: { ontologies: string; ontologiesParams: string[][]; terms: string; termsParams: string[][]; describe: string; describeParams: string[][]; check: string; checkParams: string[][] };
  flow: string[];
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
      { ul: l.toc },
      { h: l.h.quick, id: 'quick-start' },
      { p: l.quick[0] }, code(URL_), { p: l.quick[1] }, code(CC_ADD), code(CODEX_ADD), { p: l.quick[2] },

      { h: l.h.clients, id: 'clients' },
      H('Claude Code', 'claude-code'), { p: l.cc[0] }, code(CC_ADD), { p: l.cc[1] }, code(CC_SCOPE), { p: l.cc[2] }, code(CC_JSON), { p: l.cc[3] },
      H('Codex (CLI · IDE)', 'codex'), { p: l.codex[0] }, code(CODEX_ADD), { p: l.codex[1] }, code(CODEX_TOML), { p: l.codex[2] }, code(CODEX_CHECK), { p: l.codex[3] },
      H('Cursor', 'cursor'), { p: l.cursor[0] }, code(CURSOR_JSON), { p: l.cursor[1] },
      H('VS Code (GitHub Copilot)', 'vscode'), { p: l.vscode[0] }, code(VSCODE_JSON), { p: l.vscode[1] },
      H(l.claudeApp[0], 'claude-app'), { p: l.claudeApp[1] }, { p: l.claudeApp[2] },
      H('Gemini CLI', 'gemini-cli'), { p: l.gemini[0] }, code(GEMINI_ADD), { p: l.gemini[1] }, code(GEMINI_JSON),
      H(l.other[0], 'other'), { p: l.other[1] },

      { h: l.h.verify, id: 'verify' },
      { p: l.verify[0] }, code(INSPECTOR), { p: l.verify[1] }, code(CURL), { p: l.verify[2] },

      { h: l.h.tools, id: 'tools' },
      H('search_terms'), { p: l.tools.terms }, T(l.tools.termsParams), code(EX_SEARCH),
      H('describe_iris'), { p: l.tools.describe }, T(l.tools.describeParams), code(EX_DESCRIBE),
      H('check_iris'), { p: l.tools.check }, T(l.tools.checkParams), code(EX_CHECK),
      H('search_ontologies · get_ontology'), { p: l.tools.ontologies }, T(l.tools.ontologiesParams), code(EX_ONTO),

      { h: l.h.flow, id: 'numeric-iris' },
      { p: l.flow[0] }, code(TURTLE), { p: l.flow[1] }, { ul: l.flow.slice(2) },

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
  lede: 'Claude Code, Codex, Cursor 같은 코딩 에이전트가 Axioth에 바로 묻게 합니다. 에이전트는 IRI를 지어내지 않고, 숫자로 된 IRI도 이름과 함께 쓰며, 다 쓰고 나서 틀린 번호를 스스로 잡습니다.',
  description: 'Axioth Ontology Hub MCP 서버 연결 방법(Claude Code, Codex, Cursor, VS Code, Claude 앱, Gemini CLI), 연결 확인, 도구 레퍼런스와 응답 예시, 예시 프롬프트, 문제 해결.',
  key: `읽기 전용 · 키와 가입 불필요 · Streamable HTTP · 주소 ${URL_}`,
  toc: ['[빠른 시작](#quick-start)', '[클라이언트별 연결](#clients): Claude Code, Codex, Cursor, VS Code, Claude 앱, Gemini CLI', '[연결 확인](#verify)', '[도구 레퍼런스](#tools)', '[숫자 IRI를 쓰는 방법](#numeric-iris)', '[예시 프롬프트](#prompts)', '[문제 해결](#short-answers)', '[데이터와 제한](#limits)'],
  h: { quick: '빠른 시작', clients: '클라이언트별 연결', verify: '연결 확인', tools: '도구 레퍼런스', flow: '숫자 IRI를 쓰는 방법', prompts: '예시 프롬프트', trouble: '문제 해결', limits: '데이터와 제한', api: '같은 기능의 HTTP API' },
  quick: [
    '주소는 하나입니다. 키도 가입도 필요 없습니다.',
    '가장 많이 쓰는 두 클라이언트는 명령 한 줄로 연결합니다. 위는 Claude Code, 아래는 Codex입니다.',
    '연결한 뒤 에이전트에게 "axioth로 FOODON:00003618이 뭔지 알려 줘"라고 해 보세요. eggplant(가지)와 동의어 aubergine이 돌아오면 연결된 것입니다.',
  ],
  cc: [
    '터미널에서 다음 명령을 실행합니다. 기본으로 지금 프로젝트에서만 쓰입니다.',
    '모든 프로젝트에서 쓰거나 팀과 함께 쓰려면 범위(`--scope`)를 지정합니다.',
    '`--scope project`로 추가하면 프로젝트 루트의 `.mcp.json`에 다음과 같이 적힙니다. 이 파일을 저장소에 올리면 팀원도 같은 서버를 씁니다. 처음 열 때 Claude Code가 이 서버를 써도 되는지 한 번 묻습니다.',
    'Claude Code 안에서 `/mcp`를 입력하면 연결 상태와 도구 목록을 볼 수 있습니다. 터미널에서는 `claude mcp list`로 확인합니다.',
  ],
  codex: [
    'Codex CLI와 IDE 확장은 같은 설정 파일(`~/.codex/config.toml`)을 씁니다. 다음 명령으로 추가합니다.',
    '명령 대신 설정 파일에 직접 적어도 됩니다.',
    '추가되었는지는 다음 명령으로 확인합니다. Codex 안에서는 `/mcp`로 연결된 서버를 봅니다.',
    'Axioth의 도구는 모두 읽기 전용으로 표시되어 있어서(`readOnlyHint`), Codex가 호출할 때마다 승인을 묻지 않습니다. `codex exec`로 비대화형으로 실행해도 바로 호출됩니다.',
  ],
  cursor: [
    '모든 프로젝트에서 쓰려면 `~/.cursor/mcp.json`에, 한 프로젝트에서만 쓰려면 프로젝트의 `.cursor/mcp.json`에 다음을 적습니다.',
    'Cursor 설정의 MCP 화면에서 axioth가 켜져 있고 도구 다섯 개가 보이면 연결된 것입니다.',
  ],
  vscode: [
    'GitHub Copilot의 개인 설정 파일(`~/.copilot/mcp-config.json`)이나, 팀과 함께 쓸 저장소 루트의 `.mcp.json`에 다음을 적습니다. `type`은 `"http"`여야 합니다.',
    '화면으로 추가하려면 명령 팔레트에서 Chat: Open Customizations → MCP Servers → Add Server를 열고, HTTP를 고른 뒤 주소를 넣습니다. 예전의 `.vscode/mcp.json` 형식은 VS Code가 더 이상 권하지 않습니다.',
  ],
  claudeApp: [
    'Claude 앱 (데스크톱 · 웹)',
    '[커넥터 화면](https://claude.ai/customize/connectors)에서 추가 → 사용자 지정 커넥터 추가를 고르고, 주소를 넣은 뒤 로그인 방식으로 "로그인 없음(No sign-in)"을 고릅니다. 무료 요금제는 사용자 지정 커넥터를 하나까지 쓸 수 있습니다.',
    'Team·Enterprise에서는 조직 소유자가 조직 설정의 커넥터에서 추가하고, 구성원은 자기 커넥터 목록에서 연결합니다.',
  ],
  gemini: [
    '다음 명령으로 추가합니다. `--transport http`를 빼면 로컬 프로그램(stdio)으로 여기므로 꼭 넣습니다.',
    '설정 파일(`settings.json`)에 적을 때는 `url`이 아니라 `httpUrl`을 씁니다. `url`은 예전 방식(SSE)입니다. `gemini mcp list`로 연결 상태를 봅니다.',
  ],
  other: ['그 밖의 클라이언트', '원격 HTTP MCP 서버(Streamable HTTP)를 지원하는 클라이언트라면 어디서든 위 주소 하나로 연결됩니다. 인증은 "없음"을 고르세요. 설정 형식은 클라이언트마다 조금씩 다르니 각 클라이언트의 문서를 확인하세요.'],
  verify: [
    '클라이언트와 상관없이 MCP Inspector로 서버가 응답하는지 확인할 수 있습니다. 도구 다섯 개(search_ontologies, get_ontology, search_terms, describe_iris, check_iris)가 나오면 정상입니다.',
    '도구를 직접 불러 보려면 JSON-RPC 요청을 보냅니다.',
    '주소를 브라우저로 열면 오류처럼 보이는 JSON(405)이 나옵니다. 이 서버는 POST 요청만 받기 때문이며 정상입니다.',
  ],
  params: ['매개변수', '형식', '필수', '설명'],
  tools: {
    terms: '이름으로 그 이름의 클래스·속성을 정의한 온톨로지를 찾습니다. 라벨, IRI 끝 이름, 정확한 동의어가 같으면 찾고, 동의어로 찾았으면 `matchedSynonym`에 그 동의어를 적습니다. 결과마다 정의, 기대는 상위 온톨로지(`foundations`), 가져오면 딸려 오는 상위 사슬(`brings.superChain`)을 주고, 속성이면 정의역·치역과 그것이 추론되는지(`inferred`)도 줍니다. 그대로의 이름이 없으면 그 이름으로 시작하는 더 긴 이름(`longerNames`)을 봅니다. FoodOn에는 coffee가 없고 coffee beverage가 있습니다.',
    termsParams: [['`name`', 'string', '예', '찾을 이름. 예: Person, hasPart, aubergine'], ['`limit`', 'number', '아니요', '결과 수. 기본 15, 최대 100']],
    describe: 'IRI 여러 개의 이름, 정의 앞 100자, 동의어, 폐기 여부를 한 번에 줍니다. 전체 IRI와 줄임 표기(`FOODON:00003618`, `foodon:00003618`, `FOODON_00003618`, `foaf:Person`)를 모두 받습니다. `found`는 세 가지입니다. `true`는 있음, `false`는 그 온톨로지의 용어를 모두 알고 있는데 없음, `null`은 그 온톨로지를 일부만 알아서 판단할 수 없음(이때 `lookElsewhere`로 OLS 주소를 줍니다). `owl:imports`에 쓰는 온톨로지 자체의 IRI는 `isOntology: true`로 알려 줍니다.',
    describeParams: [['`iris`', 'string[]', '예', 'IRI 또는 줄임 표기, 500개까지']],
    check: 'RDF를 쓰기 전에 바깥 IRI가 실제로 있는지, 폐기되지 않았는지 확인합니다. 철자가 틀린 이름에는 가장 가까운 이름을 `didYouMean`으로 제안합니다. 숫자 IRI에는 제안하지 않습니다. 숫자는 한 자리만 달라도 대개 다른 진짜 용어이기 때문입니다. 대신 `{iri, label}`로 의도한 이름을 함께 주면 실제 이름과 다른 것을 `labelMismatches`로 알려 줍니다. 한쪽 이름의 낱말이 다른 쪽에 모두 들어 있으면(milk와 cow milk (liquid)) `similar: true`이니 주석만 고치면 됩니다.',
    checkParams: [['`iris`', '(string | {iri, label})[]', '예', 'IRI, 줄임 표기, 또는 의도한 이름과의 쌍. 500개까지']],
    ontologies: '`search_ontologies`는 이름·접두어·주제로 온톨로지를 찾아 네임스페이스, 라이선스, 크기, 재사용 수를 줍니다. `get_ontology`는 온톨로지 하나의 정의 파일, 가져오는 온톨로지, 기대는 상위 온톨로지, 대표 용어를 줍니다.',
    ontologiesParams: [['`query`', 'string', '예', '`search_ontologies`: 이름, 접두어, 주제. 예: provenance, foaf'], ['`limit`', 'number', '아니요', '`search_ontologies`: 기본 10, 최대 50'], ['`slug`', 'string', '예', '`get_ontology`: search_ontologies가 준 slug']],
  },
  flow: [
    '생명과학 온톨로지 대부분(BFO, FoodOn, GO 등)은 클래스 IRI를 숫자로 짓습니다. 사람도 AI도 숫자를 외울 수 없으므로, 숫자 IRI 옆에는 `describe_iris`로 확인한 이름을 주석으로 답니다. 검수하는 사람은 주석만 읽으면 됩니다.',
    '이 서버는 연결될 때 같은 규칙을 에이전트에게 알려 줍니다.',
    '이름에서 IRI를 찾을 때는 `search_terms`를 씁니다. 숫자를 기억으로 쓰지 않습니다.',
    '숫자 IRI를 쓸 때마다 `describe_iris`로 받은 이름을 주석으로 답니다.',
    '다 쓰고 나면 바깥 IRI를 모두 `check_iris`에 넘기고, 숫자 IRI에는 주석의 이름을 함께 넘깁니다. `labelMismatches`가 비어야 끝입니다.',
  ],
  prompts: [
    '이 파일의 FoodOn 숫자 IRI마다 axioth의 describe_iris로 이름을 확인해서 옆에 주석으로 달아 줘.\n파일 내용은 바꾸지 말고 주석만 더해.',
    '우리 카페 메뉴 온톨로지에 쓸 재료 클래스를 FoodOn에서 찾아 줘: 우유, 설탕, 물, 커피.\naxioth search_terms로 찾고, 이름이 그대로 없으면 longerNames에서 고른 뒤,\n후보마다 상위 사슬을 보여 주고 내가 고를 때까지 파일은 고치지 마.',
    '이 ttl의 바깥 IRI를 모두 axioth check_iris로 검사해 줘.\n숫자 IRI는 옆 주석을 label로 함께 넘기고, labelMismatches와 problems를 표로 정리해 줘.',
    '"Person"을 재사용하려고 해. axioth search_terms로 후보를 찾아서\n온톨로지마다 기대는 상위 온톨로지와 가져오면 딸려 오는 상위 사슬을 비교해 줘.',
    'hasPart 속성을 쓰려고 해. 후보마다 정의역·치역이 추론되는지(inferred) 확인하고,\n내 클래스가 엉뚱한 클래스로 추론될 위험이 있는지 알려 줘.',
  ],
  trouble: [
    { q: '연결했는데 도구가 보이지 않습니다.', a: '클라이언트를 다시 시작하세요. Claude Code에서는 /mcp, Codex에서는 codex mcp list, Gemini CLI에서는 gemini mcp list로 상태를 봅니다. 프로젝트 범위(.mcp.json)로 추가했다면 처음 열 때 사용을 승인해야 합니다. 그래도 안 되면 위의 MCP Inspector 명령으로 서버가 응답하는지 확인하세요.' },
    { q: '주소를 브라우저로 열면 오류가 나옵니다.', a: '정상입니다. 이 서버는 JSON-RPC를 POST로만 받으므로 브라우저의 GET 요청에는 405와 안내 JSON을 돌려줍니다.' },
    { q: 'Gemini CLI가 연결하지 못합니다.', a: '--transport http를 넣었는지, settings.json에 url이 아니라 httpUrl을 썼는지 확인하세요.' },
    { q: 'describe_iris가 found: null을 돌려줍니다.', a: 'GO, ChEBI, NCBITaxon처럼 아주 큰 온톨로지 약 100개는 상위 용어 일부만 갖고 있어 판단할 수 없다는 뜻입니다. 함께 오는 lookElsewhere 주소(EBI OLS)에서 확인하세요. 없다는 뜻이 아닙니다.' },
    { q: '찾는 이름이 search_terms에 나오지 않습니다.', a: '라벨, IRI 끝 이름, 정확한 동의어가 같아야 찾습니다. longerNames에 나온 더 긴 이름으로 다시 찾거나, 영어 이름으로 찾아보세요. 뜻이 비슷한 다른 이름(예: matcha와 green tea (powdered))은 찾지 못합니다.' },
    { q: '429 오류가 납니다.', a: '주소마다 1분에 60번까지 요청할 수 있습니다. 잠시 뒤 다시 하거나, describe_iris·check_iris에 IRI를 여러 개 묶어 한 번에 보내세요(500개까지).' },
  ],
  limits: [
    '데이터는 공개 레지스트리에서 모은 것이며 {date}에 수집했습니다. 이름이 같아도 뜻이 같다는 보장은 없습니다.',
    '정의 파일을 읽은 온톨로지(약 2,300개)는 용어를 모두 갖고 있습니다. 가장 큰 온톨로지 약 100개는 OLS에서 상위 용어 일부만 받습니다.',
    '읽기 전용입니다. 서버는 아무것도 쓰거나 바꾸지 않습니다.',
    '주소마다 1분에 60번까지 요청할 수 있습니다.',
    '도구를 몇 번 불렀는지만 날짜별로 셉니다. 보낸 IRI, 이름, 내용은 저장하지 않습니다.',
  ],
  api: '에이전트가 아닌 프로그램에서는 같은 기능을 HTTP API로 씁니다. 키 없이, CORS가 열려 있습니다.',
  go: [
    { href: '/terms', title: '용어로 찾기', note: '같은 데이터를 화면에서 찾아봅니다.' },
    { href: '/make/check', title: '내 온톨로지 분석', note: '파일을 넣으면 바깥 IRI를 한꺼번에 확인합니다.' },
  ],
};

const EN: L = {
  title: 'Connect an AI agent (MCP)',
  seoTitle: 'Axioth MCP server: check ontology terms and IRIs from Claude Code, Codex and Cursor',
  lede: 'Let coding agents such as Claude Code, Codex or Cursor ask Axioth directly. They stop inventing IRIs, write numeric IRIs together with their names, and catch a wrong number themselves when they finish.',
  description: 'How to connect the Axioth Ontology Hub MCP server (Claude Code, Codex, Cursor, VS Code, the Claude app, Gemini CLI), check the connection, the tool reference with example responses, example prompts and troubleshooting.',
  key: `Read-only · no key or sign-up · Streamable HTTP · ${URL_}`,
  toc: ['[Quick start](#quick-start)', '[Connect your client](#clients): Claude Code, Codex, Cursor, VS Code, the Claude app, Gemini CLI', '[Check the connection](#verify)', '[Tool reference](#tools)', '[Writing numeric IRIs](#numeric-iris)', '[Example prompts](#prompts)', '[Troubleshooting](#short-answers)', '[Data and limits](#limits)'],
  h: { quick: 'Quick start', clients: 'Connect your client', verify: 'Check the connection', tools: 'Tool reference', flow: 'Writing numeric IRIs', prompts: 'Example prompts', trouble: 'Troubleshooting', limits: 'Data and limits', api: 'The same over HTTP' },
  quick: [
    'There is one address. No key or sign-up.',
    'The two most used clients connect with one command: Claude Code above, Codex below.',
    'Then ask your agent "use axioth to tell me what FOODON:00003618 is". If it answers eggplant, with the synonym aubergine, you are connected.',
  ],
  cc: [
    'Run this in a terminal. By default the server is available in the current project only.',
    'To use it in every project, or to share it with your team, set the scope.',
    'With `--scope project` it is written to `.mcp.json` at the project root, as below. Commit the file and your team uses the same server; Claude Code asks once whether to trust it.',
    'Type `/mcp` inside Claude Code to see the connection and its tools, or run `claude mcp list` in a terminal.',
  ],
  codex: [
    'The Codex CLI and IDE extension share one configuration file (`~/.codex/config.toml`). Add the server with:',
    'Or write it in the file yourself:',
    'Check that it was added with these commands; inside Codex, `/mcp` lists connected servers.',
    'Every Axioth tool is marked read-only (`readOnlyHint`), so Codex does not ask for approval on each call. It works in non-interactive `codex exec` runs too.',
  ],
  cursor: [
    'Put this in `~/.cursor/mcp.json` to use it in every project, or in a project\'s `.cursor/mcp.json` for that project only.',
    'In Cursor\'s MCP settings, axioth should be on and show five tools.',
  ],
  vscode: [
    'Put this in GitHub Copilot\'s personal file (`~/.copilot/mcp-config.json`) or, to share it, in `.mcp.json` at the repository root. `type` must be `"http"`.',
    'To add it on screen, run Chat: Open Customizations → MCP Servers → Add Server from the command palette, pick HTTP and enter the address. VS Code no longer recommends the older `.vscode/mcp.json` format.',
  ],
  claudeApp: [
    'The Claude app (desktop and web)',
    'On the [connectors page](https://claude.ai/customize/connectors), choose Add → Add custom connector, enter the address and pick "No sign-in". The Free plan allows one custom connector.',
    'On Team and Enterprise plans an organisation Owner adds it under Organization settings → Connectors, and members connect from their own list.',
  ],
  gemini: [
    'Add it with this command. Without `--transport http` Gemini CLI treats it as a local (stdio) program.',
    'In `settings.json`, use `httpUrl`, not `url`; `url` is the older SSE transport. `gemini mcp list` shows the connection status.',
  ],
  other: ['Other clients', 'Any client that supports remote HTTP MCP servers (Streamable HTTP) connects with the address above. Choose no authentication. The configuration format differs a little between clients, so check their documentation.'],
  verify: [
    'Whatever your client, the MCP Inspector tells you whether the server answers. You should see five tools: search_ontologies, get_ontology, search_terms, describe_iris and check_iris.',
    'To call a tool directly, send a JSON-RPC request:',
    'Opening the address in a browser shows what looks like an error (405, with a short JSON note). That is expected: the server only answers POST requests.',
  ],
  params: ['Parameter', 'Type', 'Required', 'Description'],
  tools: {
    terms: 'Finds the ontologies that define a class or property with a name. It matches the label, the IRI\'s local name or an exact synonym, and says in `matchedSynonym` when a synonym matched. Each result has its definition, the upper ontology it rests on (`foundations`) and the parent chain reusing it brings along (`brings.superChain`); for properties also domain and range and whether they are inferred (`inferred`). When the exact name is missing, look at `longerNames`, the longer names that start with yours: FoodOn has no coffee but has coffee beverage.',
    termsParams: [['`name`', 'string', 'yes', 'The name, e.g. Person, hasPart, aubergine'], ['`limit`', 'number', 'no', 'Results. Default 15, at most 100']],
    describe: 'Name, the first 100 characters of the definition, synonyms and whether it is deprecated, for many IRIs at once. Takes full IRIs and short forms (`FOODON:00003618`, `foodon:00003618`, `FOODON_00003618`, `foaf:Person`). `found` is `true` when the term exists, `false` when Axioth holds every term of that ontology and this is not one of them, and `null` when Axioth holds only part of that ontology and cannot tell; then `lookElsewhere` gives an OLS link. An ontology\'s own IRI, as used in `owl:imports`, comes back with `isOntology: true`.',
    describeParams: [['`iris`', 'string[]', 'yes', 'IRIs or short forms, up to 500']],
    check: 'Checks, before you write RDF, that external IRIs exist and are not deprecated. A misspelt name gets the closest real name in `didYouMean`. A numeric IRI gets no suggestion, because a number one digit off is usually another real term. Instead, pass the name you mean as `{iri, label}` and `labelMismatches` lists every IRI whose real name differs. When one name\'s words all appear in the other (milk and cow milk (liquid)), `similar` is true and only the comment needs fixing.',
    checkParams: [['`iris`', '(string | {iri, label})[]', 'yes', 'IRIs, short forms, or pairs with the name you mean. Up to 500']],
    ontologies: '`search_ontologies` finds ontologies by name, prefix or topic, with namespace, licence, size and how often they are reused. `get_ontology` gives one ontology\'s definition file, imports, the upper ontology it rests on and sample terms.',
    ontologiesParams: [['`query`', 'string', 'yes', '`search_ontologies`: name, prefix or topic, e.g. provenance, foaf'], ['`limit`', 'number', 'no', '`search_ontologies`: default 10, at most 50'], ['`slug`', 'string', 'yes', '`get_ontology`: a slug from search_ontologies']],
  },
  flow: [
    'Most life-science ontologies (BFO, FoodOn, GO and others) name classes with numbers. Neither people nor AI can remember them, so write the name `describe_iris` returned as a comment next to each numeric IRI. Reviewers then read the comment.',
    'The server tells agents the same rule when they connect:',
    'Find IRIs from names with `search_terms`; never write a number from memory.',
    'Comment every numeric IRI with the name from `describe_iris`.',
    'When done, pass every external IRI to `check_iris`, with the comment\'s name for numeric ones. It is finished when `labelMismatches` is empty.',
  ],
  prompts: [
    'For each FoodOn numeric IRI in this file, look up its name with axioth describe_iris\nand add it as a comment. Do not change anything else.',
    'Find FoodOn classes for the ingredients in our cafe menu ontology: milk, sugar, water, coffee.\nUse axioth search_terms; when a name is missing, pick from longerNames.\nShow each candidate\'s parent chain and do not edit the file until I choose.',
    'Check every external IRI in this ttl with axioth check_iris.\nPass the comment next to each numeric IRI as its label, and list labelMismatches and problems in a table.',
    'I want to reuse "Person". Find candidates with axioth search_terms and compare,\nfor each ontology, the upper ontology it rests on and the parent chain reuse brings along.',
    'I want to use a hasPart property. For each candidate, check whether its domain and range are inferred,\nand tell me if my classes could be inferred to be something they are not.',
  ],
  trouble: [
    { q: 'I connected, but no tools show up.', a: 'Restart the client. Check the status with /mcp in Claude Code, codex mcp list in Codex or gemini mcp list in Gemini CLI. If you added it with project scope (.mcp.json), approve it when you first open the project. If it still fails, run the MCP Inspector command above to see whether the server answers.' },
    { q: 'Opening the address in a browser shows an error.', a: 'That is expected. The server takes JSON-RPC over POST only, so a browser\'s GET gets a 405 with a short JSON note.' },
    { q: 'Gemini CLI does not connect.', a: 'Check that you passed --transport http and that settings.json uses httpUrl, not url.' },
    { q: 'describe_iris returns found: null.', a: 'Axioth holds only the upper terms of about 100 very large ontologies such as GO, ChEBI and NCBITaxon, so it cannot tell. Look the IRI up at the lookElsewhere link (EBI OLS). It does not mean the IRI is missing.' },
    { q: 'search_terms does not find my name.', a: 'It matches a label, the IRI\'s local name or an exact synonym. Search again with a name from longerNames, or use the English name. Names that only mean something similar (matcha and green tea (powdered)) are not found.' },
    { q: 'I get a 429 error.', a: 'Each address may send 60 requests a minute. Wait a little, or send many IRIs in one describe_iris or check_iris call (up to 500).' },
  ],
  limits: [
    'The data comes from public registries, collected {date}. A matching name does not guarantee the same meaning.',
    'Axioth holds every term of the ontologies whose definition file it reads (about 2,300). For the largest ontologies (about 100) it takes only the upper terms from OLS.',
    'Read-only. The server writes or changes nothing.',
    '60 requests a minute per address.',
    'Only the number of calls per tool per day is counted. The IRIs, names and content you send are not stored.',
  ],
  api: 'Programs that are not agents can use the same over HTTP, with no key and open CORS.',
  go: [
    { href: '/terms', title: 'Find by term', note: 'Search the same data on screen.' },
    { href: '/make/check', title: 'Analyse your ontology', note: 'Drop in a file to check all its external IRIs at once.' },
  ],
};

const JA: L = {
  title: 'AI エージェントにつなぐ (MCP)',
  seoTitle: 'Axioth MCP サーバー: Claude Code・Codex・Cursor からオントロジー用語と IRI を確かめる',
  lede: 'Claude Code、Codex、Cursor などのコーディングエージェントが Axioth に直接問い合わせます。エージェントは IRI を作り出さず、数字の IRI も名前と一緒に書き、書き終えたら間違った番号を自分で見つけます。',
  description: 'Axioth Ontology Hub の MCP サーバーのつなぎ方 (Claude Code、Codex、Cursor、VS Code、Claude アプリ、Gemini CLI)、接続の確認、ツールリファレンスと応答例、プロンプト例、トラブルシューティング。',
  key: `読み取り専用 · キーも登録も不要 · Streamable HTTP · ${URL_}`,
  toc: ['[クイックスタート](#quick-start)', '[クライアント別の接続](#clients): Claude Code、Codex、Cursor、VS Code、Claude アプリ、Gemini CLI', '[接続の確認](#verify)', '[ツールリファレンス](#tools)', '[数字の IRI の書き方](#numeric-iris)', '[プロンプト例](#prompts)', '[トラブルシューティング](#short-answers)', '[データと制限](#limits)'],
  h: { quick: 'クイックスタート', clients: 'クライアント別の接続', verify: '接続の確認', tools: 'ツールリファレンス', flow: '数字の IRI の書き方', prompts: 'プロンプト例', trouble: 'トラブルシューティング', limits: 'データと制限', api: '同じ機能の HTTP API' },
  quick: [
    'アドレスは 1 つです。キーも登録も要りません。',
    'よく使われる 2 つのクライアントはコマンド 1 行でつながります。上が Claude Code、下が Codex です。',
    'つないだら、エージェントに「axioth で FOODON:00003618 が何か教えて」と頼んでみてください。eggplant (ナス) と同義語 aubergine が返ればつながっています。',
  ],
  cc: [
    'ターミナルで次のコマンドを実行します。既定では今のプロジェクトだけで使われます。',
    'すべてのプロジェクトで使う、またはチームと共有するにはスコープ (`--scope`) を指定します。',
    '`--scope project` で追加すると、プロジェクトのルートの `.mcp.json` に次のように書かれます。このファイルをリポジトリに入れればチームも同じサーバーを使えます。初めて開くときに Claude Code が一度だけ確認します。',
    'Claude Code の中で `/mcp` と入力すると接続状態とツールを確認できます。ターミナルでは `claude mcp list` を使います。',
  ],
  codex: [
    'Codex の CLI と IDE 拡張は同じ設定ファイル (`~/.codex/config.toml`) を使います。次のコマンドで追加します。',
    'コマンドの代わりに設定ファイルに直接書いても構いません。',
    '追加できたかは次のコマンドで確かめます。Codex の中では `/mcp` で接続中のサーバーを確認します。',
    'Axioth のツールはすべて読み取り専用と表示されている (`readOnlyHint`) ため、Codex は呼び出しのたびに承認を求めません。非対話の `codex exec` でもそのまま呼び出せます。',
  ],
  cursor: [
    'すべてのプロジェクトで使うには `~/.cursor/mcp.json` に、1 つのプロジェクトだけで使うにはそのプロジェクトの `.cursor/mcp.json` に次を書きます。',
    'Cursor の MCP 設定で axioth がオンになり、ツールが 5 つ見えればつながっています。',
  ],
  vscode: [
    'GitHub Copilot の個人用ファイル (`~/.copilot/mcp-config.json`) か、共有するならリポジトリのルートの `.mcp.json` に次を書きます。`type` は `"http"` にします。',
    '画面から追加するには、コマンドパレットで Chat: Open Customizations → MCP Servers → Add Server を開き、HTTP を選んでアドレスを入力します。以前の `.vscode/mcp.json` 形式は VS Code が推奨しなくなりました。',
  ],
  claudeApp: [
    'Claude アプリ (デスクトップ・Web)',
    '[コネクタのページ](https://claude.ai/customize/connectors)で追加 → カスタムコネクタを追加を選び、アドレスを入力して「サインインなし (No sign-in)」を選びます。Free プランではカスタムコネクタを 1 つまで使えます。',
    'Team・Enterprise では組織のオーナーが組織設定のコネクタで追加し、メンバーは自分のコネクタ一覧から接続します。',
  ],
  gemini: [
    '次のコマンドで追加します。`--transport http` を付けないとローカルのプログラム (stdio) と見なされます。',
    '`settings.json` に書く場合は `url` ではなく `httpUrl` を使います。`url` は以前の SSE 方式です。`gemini mcp list` で接続状態を確認します。',
  ],
  other: ['その他のクライアント', 'リモート HTTP の MCP サーバー (Streamable HTTP) に対応するクライアントなら、上のアドレス 1 つでつながります。認証は「なし」を選んでください。設定の形式はクライアントごとに少し異なるので、各クライアントの説明を確認してください。'],
  verify: [
    'クライアントに関係なく、MCP Inspector でサーバーが応答するか確かめられます。ツールが 5 つ (search_ontologies、get_ontology、search_terms、describe_iris、check_iris) 出れば正常です。',
    'ツールを直接呼ぶには JSON-RPC の要求を送ります。',
    'アドレスをブラウザで開くと、エラーのような JSON (405) が表示されます。このサーバーは POST だけを受け付けるためで、正常です。',
  ],
  params: ['パラメータ', '型', '必須', '説明'],
  tools: {
    terms: '名前から、その名前のクラス・プロパティを定義したオントロジーを探します。ラベル、IRI の末尾の名前、完全一致の同義語のどれかが同じなら見つけ、同義語で見つけたときは `matchedSynonym` にその同義語を入れます。結果ごとに定義、拠り所の上位オントロジー (`foundations`)、再利用すると付いてくる上位の連なり (`brings.superChain`) を返し、プロパティなら定義域・値域とそれが推論されるか (`inferred`) も返します。名前がそのままないときは、その名前で始まる長い名前 (`longerNames`) を見ます。FoodOn に coffee はなく coffee beverage があります。',
    termsParams: [['`name`', 'string', 'はい', '探す名前。例: Person、hasPart、aubergine'], ['`limit`', 'number', 'いいえ', '件数。既定 15、最大 100']],
    describe: '複数の IRI の名前、定義の先頭 100 文字、同義語、廃止かどうかをまとめて返します。完全な IRI と短い表記 (`FOODON:00003618`、`foodon:00003618`、`FOODON_00003618`、`foaf:Person`) を受け付けます。`found` は 3 通りです。`true` はある、`false` はそのオントロジーの用語をすべて知っていてそこにない、`null` はそのオントロジーの一部しか知らず判断できない (このとき `lookElsewhere` に OLS のリンクが入ります)。`owl:imports` に書くオントロジー自体の IRI は `isOntology: true` で知らせます。',
    describeParams: [['`iris`', 'string[]', 'はい', 'IRI か短い表記、500 個まで']],
    check: 'RDF を書く前に、外部の IRI が実在し廃止されていないかを確かめます。綴りを間違えた名前には一番近い名前を `didYouMean` で示します。数字の IRI には示しません。数字は 1 桁違うだけで別の実在する用語であることが多いからです。代わりに `{iri, label}` で意図した名前を渡すと、実際の名前と違うものを `labelMismatches` で知らせます。一方の名前の単語がすべてもう一方に含まれる場合 (milk と cow milk (liquid)) は `similar: true` で、コメントを直せば済みます。',
    checkParams: [['`iris`', '(string | {iri, label})[]', 'はい', 'IRI、短い表記、または意図した名前との組。500 個まで']],
    ontologies: '`search_ontologies` は名前・接頭辞・テーマでオントロジーを探し、名前空間、ライセンス、規模、再利用数を返します。`get_ontology` はオントロジー 1 つの定義ファイル、インポート、拠り所の上位オントロジー、代表的な用語を返します。',
    ontologiesParams: [['`query`', 'string', 'はい', '`search_ontologies`: 名前、接頭辞、テーマ。例: provenance、foaf'], ['`limit`', 'number', 'いいえ', '`search_ontologies`: 既定 10、最大 50'], ['`slug`', 'string', 'はい', '`get_ontology`: search_ontologies が返した slug']],
  },
  flow: [
    '生命科学のオントロジーの多く (BFO、FoodOn、GO など) は、クラスの IRI を数字で付けます。人も AI も覚えられないので、数字の IRI の横には `describe_iris` で確かめた名前をコメントで書きます。レビューではコメントを読めば済みます。',
    'このサーバーは接続時に同じ決まりをエージェントに伝えます。',
    '名前から IRI を探すときは `search_terms` を使い、数字を記憶で書きません。',
    '数字の IRI には必ず `describe_iris` で得た名前をコメントで付けます。',
    '書き終えたら外部の IRI をすべて `check_iris` に渡し、数字の IRI にはコメントの名前も渡します。`labelMismatches` が空になれば完了です。',
  ],
  prompts: [
    'このファイルの FoodOn の数字の IRI ごとに axioth の describe_iris で名前を確かめ、\n横にコメントで付けて。ほかは変えないで。',
    'カフェのメニューのオントロジーに使う材料のクラスを FoodOn から探して: 牛乳、砂糖、水、コーヒー。\naxioth の search_terms で探し、名前がそのままなければ longerNames から選んで、\n候補ごとに上位の連なりを見せて、私が選ぶまでファイルは直さないで。',
    'この ttl の外部 IRI をすべて axioth の check_iris で検査して。\n数字の IRI は横のコメントを label として渡し、labelMismatches と problems を表にまとめて。',
    '"Person" を再利用したい。axioth の search_terms で候補を探し、\nオントロジーごとに拠り所の上位オントロジーと、再利用で付いてくる上位の連なりを比べて。',
    'hasPart プロパティを使いたい。候補ごとに定義域・値域が推論されるか (inferred) を確かめ、\n自分のクラスが別のものと推論される危険があるか教えて。',
  ],
  trouble: [
    { q: 'つないだのにツールが表示されません。', a: 'クライアントを再起動してください。Claude Code では /mcp、Codex では codex mcp list、Gemini CLI では gemini mcp list で状態を確認します。プロジェクトのスコープ (.mcp.json) で追加した場合は、初めて開くときに使用を承認する必要があります。それでもだめなら、上の MCP Inspector のコマンドでサーバーが応答するか確かめてください。' },
    { q: 'アドレスをブラウザで開くとエラーになります。', a: '正常です。このサーバーは JSON-RPC を POST でのみ受け付けるため、ブラウザの GET には 405 と短い JSON を返します。' },
    { q: 'Gemini CLI がつながりません。', a: '--transport http を付けたか、settings.json で url ではなく httpUrl を使ったかを確認してください。' },
    { q: 'describe_iris が found: null を返します。', a: 'GO、ChEBI、NCBITaxon など非常に大きいオントロジー約 100 件は上位の用語の一部しか持っていないため、判断できないという意味です。一緒に返る lookElsewhere のリンク (EBI OLS) で確かめてください。存在しないという意味ではありません。' },
    { q: '探している名前が search_terms に出ません。', a: 'ラベル、IRI の末尾の名前、完全一致の同義語が同じ場合だけ見つかります。longerNames に出た長い名前で探し直すか、英語の名前で探してください。意味が近いだけの名前 (matcha と green tea (powdered)) は見つかりません。' },
    { q: '429 エラーが出ます。', a: 'アドレスごとに 1 分あたり 60 回まで要求できます。少し待つか、describe_iris・check_iris に IRI をまとめて渡してください (500 個まで)。' },
  ],
  limits: [
    'データは公開レジストリから {date} に集めたものです。名前が同じでも意味が同じとは限りません。',
    '定義ファイルを読んだオントロジー (約 2,300 件) は用語をすべて持っています。最大級のもの約 100 件は OLS から上位の用語の一部だけを受け取ります。',
    '読み取り専用です。サーバーは何も書き込まず、変更もしません。',
    'アドレスごとに 1 分あたり 60 回まで要求できます。',
    'ツールを呼んだ回数だけを日ごとに数えます。送った IRI、名前、内容は保存しません。',
  ],
  api: 'エージェント以外のプログラムからは、同じ機能を HTTP API で使えます。キーは不要で、CORS は開いています。',
  go: [
    { href: '/terms', title: '用語で探す', note: '同じデータを画面で探します。' },
    { href: '/make/check', title: '自分のオントロジーを分析', note: 'ファイルを入れると外部の IRI をまとめて確かめます。' },
  ],
};

const ZH: L = {
  title: '连接 AI 智能体 (MCP)',
  seoTitle: 'Axioth MCP 服务器：在 Claude Code、Codex、Cursor 中核对本体术语和 IRI',
  lede: '让 Claude Code、Codex、Cursor 等编程智能体直接查询 Axioth。智能体不再编造 IRI，写数字 IRI 时会附上名称，写完后还能自己发现写错的编号。',
  description: '如何连接 Axioth Ontology Hub 的 MCP 服务器（Claude Code、Codex、Cursor、VS Code、Claude 应用、Gemini CLI）、检查连接、工具参考与响应示例、提示示例和故障排除。',
  key: `只读 · 无需密钥或注册 · Streamable HTTP · ${URL_}`,
  toc: ['[快速开始](#quick-start)', '[按客户端连接](#clients)：Claude Code、Codex、Cursor、VS Code、Claude 应用、Gemini CLI', '[检查连接](#verify)', '[工具参考](#tools)', '[如何书写数字 IRI](#numeric-iris)', '[提示示例](#prompts)', '[故障排除](#short-answers)', '[数据与限制](#limits)'],
  h: { quick: '快速开始', clients: '按客户端连接', verify: '检查连接', tools: '工具参考', flow: '如何书写数字 IRI', prompts: '提示示例', trouble: '故障排除', limits: '数据与限制', api: '同样功能的 HTTP API' },
  quick: [
    '只有一个地址，无需密钥或注册。',
    '最常用的两个客户端一条命令即可连接：上面是 Claude Code，下面是 Codex。',
    '连接后，请对智能体说“用 axioth 告诉我 FOODON:00003618 是什么”。如果返回 eggplant（茄子）和同义词 aubergine，就说明已连接。',
  ],
  cc: [
    '在终端运行以下命令。默认只在当前项目中可用。',
    '要在所有项目中使用或与团队共享，请指定范围（`--scope`）。',
    '用 `--scope project` 添加时，会写入项目根目录的 `.mcp.json`，如下所示。把这个文件提交到仓库，团队就会使用同一个服务器；首次打开时 Claude Code 会询问一次是否信任。',
    '在 Claude Code 中输入 `/mcp` 可查看连接状态和工具；在终端中运行 `claude mcp list`。',
  ],
  codex: [
    'Codex CLI 和 IDE 扩展共用一个配置文件（`~/.codex/config.toml`）。用以下命令添加：',
    '也可以直接写入配置文件：',
    '用以下命令确认已添加；在 Codex 中用 `/mcp` 查看已连接的服务器。',
    'Axioth 的所有工具都标记为只读（`readOnlyHint`），因此 Codex 不会在每次调用时请求批准，在非交互的 `codex exec` 中也能直接调用。',
  ],
  cursor: [
    '要在所有项目中使用，写入 `~/.cursor/mcp.json`；只在某个项目中使用，写入该项目的 `.cursor/mcp.json`。',
    '在 Cursor 的 MCP 设置中，axioth 处于开启状态并显示五个工具，即表示已连接。',
  ],
  vscode: [
    '写入 GitHub Copilot 的个人文件（`~/.copilot/mcp-config.json`），或为了共享写入仓库根目录的 `.mcp.json`。`type` 必须是 `"http"`。',
    '要在界面中添加，请在命令面板中运行 Chat: Open Customizations → MCP Servers → Add Server，选择 HTTP 并输入地址。VS Code 已不再推荐旧的 `.vscode/mcp.json` 格式。',
  ],
  claudeApp: [
    'Claude 应用（桌面版和网页版）',
    '在[连接器页面](https://claude.ai/customize/connectors)选择“添加”→“添加自定义连接器”，输入地址并选择“无需登录（No sign-in）”。免费方案最多可使用一个自定义连接器。',
    'Team 和 Enterprise 方案由组织所有者在组织设置的“连接器”中添加，成员再从自己的连接器列表中连接。',
  ],
  gemini: [
    '用以下命令添加。不加 `--transport http` 时，Gemini CLI 会把它当作本地（stdio）程序。',
    '在 `settings.json` 中请使用 `httpUrl` 而不是 `url`；`url` 是旧的 SSE 方式。用 `gemini mcp list` 查看连接状态。',
  ],
  other: ['其他客户端', '任何支持远程 HTTP MCP 服务器（Streamable HTTP）的客户端，都可以用上面的地址连接，认证请选择“无”。各客户端的配置格式略有不同，请查看其文档。'],
  verify: [
    '无论使用哪个客户端，都可以用 MCP Inspector 确认服务器是否响应。看到五个工具（search_ontologies、get_ontology、search_terms、describe_iris、check_iris）即为正常。',
    '要直接调用工具，请发送 JSON-RPC 请求：',
    '在浏览器中打开该地址会看到类似错误的 JSON（405）。这是正常的：服务器只接受 POST 请求。',
  ],
  params: ['参数', '类型', '必填', '说明'],
  tools: {
    terms: '按名称查找定义该类或属性的本体。标签、IRI 末尾名称或完全同义词相同即可找到；通过同义词找到时，会在 `matchedSynonym` 中给出该同义词。每个结果包含定义、所依托的上层本体（`foundations`）和复用后带来的上位链（`brings.superChain`）；属性还包括定义域、值域以及是否会被推论（`inferred`）。没有完全相同的名称时，请查看以它开头的更长名称（`longerNames`）：FoodOn 没有 coffee，但有 coffee beverage。',
    termsParams: [['`name`', 'string', '是', '要查找的名称，如 Person、hasPart、aubergine'], ['`limit`', 'number', '否', '结果数，默认 15，最多 100']],
    describe: '一次返回多个 IRI 的名称、定义前 100 个字符、同义词和是否已弃用。接受完整 IRI 和简写（`FOODON:00003618`、`foodon:00003618`、`FOODON_00003618`、`foaf:Person`）。`found` 有三种值：`true` 表示存在；`false` 表示 Axioth 掌握该本体的全部术语而其中没有它；`null` 表示 Axioth 只掌握该本体的一部分，无法判断，此时 `lookElsewhere` 给出 OLS 链接。`owl:imports` 中使用的本体自身 IRI 会以 `isOntology: true` 返回。',
    describeParams: [['`iris`', 'string[]', '是', 'IRI 或简写，最多 500 个']],
    check: '在写 RDF 之前检查外部 IRI 是否存在、是否已弃用。拼错的名称会在 `didYouMean` 中给出最接近的真实名称。数字 IRI 不给建议，因为数字差一位通常就是另一个真实存在的术语。请改为以 `{iri, label}` 传入你想要的名称，`labelMismatches` 会列出实际名称不同的 IRI。如果一个名称的单词全部出现在另一个名称中（milk 与 cow milk (liquid)），`similar` 为 true，只需修改注释。',
    checkParams: [['`iris`', '(string | {iri, label})[]', '是', 'IRI、简写或与想要的名称组成的对，最多 500 个']],
    ontologies: '`search_ontologies` 按名称、前缀或主题查找本体，返回命名空间、许可证、规模和被复用次数。`get_ontology` 返回一个本体的定义文件、导入、所依托的上层本体和代表性术语。',
    ontologiesParams: [['`query`', 'string', '是', '`search_ontologies`：名称、前缀或主题，如 provenance、foaf'], ['`limit`', 'number', '否', '`search_ontologies`：默认 10，最多 50'], ['`slug`', 'string', '是', '`get_ontology`：search_ontologies 返回的 slug']],
  },
  flow: [
    '大多数生命科学本体（BFO、FoodOn、GO 等）用数字为类命名。人和 AI 都记不住，因此要在每个数字 IRI 旁用注释写上 `describe_iris` 返回的名称。审阅时只需读注释。',
    '连接时，服务器会把同样的规则告诉智能体：',
    '用 `search_terms` 从名称查找 IRI，绝不凭记忆写数字。',
    '每个数字 IRI 都用 `describe_iris` 返回的名称加注释。',
    '写完后把所有外部 IRI 交给 `check_iris`，数字 IRI 同时传入注释中的名称。`labelMismatches` 为空才算完成。',
  ],
  prompts: [
    '对这个文件里的每个 FoodOn 数字 IRI，用 axioth 的 describe_iris 确认名称，\n并在旁边加注释。其他内容不要改。',
    '为咖啡馆菜单本体从 FoodOn 中查找配料类：牛奶、糖、水、咖啡。\n用 axioth 的 search_terms 查找，名称不存在时从 longerNames 中选，\n给出每个候选的上位链，在我选定之前不要修改文件。',
    '用 axioth 的 check_iris 检查这个 ttl 中的所有外部 IRI。\n数字 IRI 把旁边的注释作为 label 一起传入，并把 labelMismatches 和 problems 整理成表格。',
    '我想复用 "Person"。用 axioth 的 search_terms 查找候选，\n并按本体比较其所依托的上层本体和复用后带来的上位链。',
    '我想使用 hasPart 属性。检查每个候选的定义域、值域是否会被推论（inferred），\n并告诉我我的类是否可能被推论成别的东西。',
  ],
  trouble: [
    { q: '已经连接，但看不到工具。', a: '请重启客户端。在 Claude Code 中用 /mcp、在 Codex 中用 codex mcp list、在 Gemini CLI 中用 gemini mcp list 查看状态。如果以项目范围（.mcp.json）添加，首次打开项目时需要批准。仍然不行时，请用上面的 MCP Inspector 命令确认服务器是否响应。' },
    { q: '在浏览器中打开地址显示错误。', a: '这是正常的。服务器只通过 POST 接收 JSON-RPC，浏览器的 GET 请求会得到 405 和一段简短的 JSON 说明。' },
    { q: 'Gemini CLI 无法连接。', a: '请确认已加上 --transport http，并且 settings.json 使用的是 httpUrl 而不是 url。' },
    { q: 'describe_iris 返回 found: null。', a: '表示 Axioth 对 GO、ChEBI、NCBITaxon 等约 100 个超大本体只有部分上层术语，无法判断。请在随附的 lookElsewhere 链接（EBI OLS）中查看。这并不表示该 IRI 不存在。' },
    { q: 'search_terms 找不到我要的名称。', a: '只有标签、IRI 末尾名称或完全同义词相同时才能找到。请用 longerNames 中的更长名称重新查找，或改用英文名称。只是意思相近的名称（matcha 与 green tea (powdered)）找不到。' },
    { q: '出现 429 错误。', a: '每个地址每分钟最多 60 次请求。请稍候，或在一次 describe_iris、check_iris 调用中传入多个 IRI（最多 500 个）。' },
  ],
  limits: [
    '数据来自公开登记库，采集于 {date}。名称相同不代表含义相同。',
    '读取了定义文件的本体（约 2,300 个）拥有全部术语。最大的约 100 个本体只从 OLS 获取部分上层术语。',
    '只读。服务器不会写入或修改任何内容。',
    '每个地址每分钟最多 60 次请求。',
    '只按日统计每个工具的调用次数，不保存你发送的 IRI、名称和内容。',
  ],
  api: '非智能体程序可以通过 HTTP API 使用同样的功能，无需密钥，CORS 开放。',
  go: [
    { href: '/terms', title: '按术语查找', note: '在页面上检索同样的数据。' },
    { href: '/make/check', title: '分析你的本体', note: '放入文件，一次检查全部外部 IRI。' },
  ],
};

export const MCP_PAGE = { en: build(EN), 'zh-Hans': build(ZH), ja: build(JA), ko: build(KO) };
