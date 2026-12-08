// "AI 에이전트에 연결하기(MCP)" 화면의 글. 네 언어를 모두 쓴다. 형식은 content/pages.ts와 같다.
// 도구 이름과 설명은 src/app/api/mcp/route.ts와 맞춘다.
import type { Page, PageBlock } from './pages';

const URL_ = 'https://www.axioth.com/api/mcp';
const CLAUDE = `claude mcp add --transport http axioth ${URL_}`;
const JSON_CFG = `{
  "mcpServers": {
    "axioth": { "url": "${URL_}" }
  }
}`;
const TURTLE = `@prefix cafe: <https://example.org/cafe#> .
@prefix obo:  <http://purl.obolibrary.org/obo/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

cafe:Kimchi rdfs:subClassOf obo:FOODON_00001261 .  # vegetable food product`;
const CHECK = `check_iris({ "iris": [
  { "iri": "FOODON:00001262", "label": "vegetable food product" }
] })

→ labelMismatches: [{
    "iri": "http://purl.obolibrary.org/obo/FOODON_00001262",
    "yourLabel": "vegetable food product",
    "actualLabel": "botanical fruit food product" }]`;
const PROMPT_KO = `FoodOn 숫자 IRI를 쓸 때마다
axioth의 describe_iris로 라벨을 확인해서 옆에 주석으로 달아 줘.
다 쓰고 나면 바깥 IRI를 모두 check_iris에 넘기고,
숫자 IRI에는 주석의 라벨을 함께 넘겨서
labelMismatches가 없게 고쳐 줘.`;
const PROMPT_EN = `Whenever you write a FoodOn numeric IRI,
look up its label with axioth's describe_iris and add it as a comment.
When you are done, pass every external IRI to check_iris,
with the comment's label for numeric ones,
and fix any labelMismatches.`;

const code = (c: string): PageBlock => ({ code: c });

const KO: Page = {
  title: 'AI 에이전트에 연결하기 (MCP)',
  seoTitle: 'Axioth MCP 서버: 코딩 에이전트가 온톨로지 용어와 IRI를 확인하게 하기',
  lede: 'Claude Code나 Cursor 같은 코딩 에이전트가 Axioth에 바로 물어보게 합니다. 에이전트가 IRI를 지어내지 않고, 숫자로 된 IRI도 이름과 함께 쓰게 됩니다.',
  description: 'Axioth Ontology Hub의 MCP 서버를 코딩 에이전트에 연결하는 방법, 다섯 가지 도구, 숫자 IRI를 라벨 주석과 함께 쓰고 검사하는 방법.',
  published: '2026-12-08', updated: '2026-12-08',
  blocks: [
    { h: '왜 필요한가' },
    { p: '생명과학 온톨로지 대부분(BFO, FoodOn, GO 등)은 클래스 IRI를 숫자로 짓습니다. `FOODON_00001261`만 보고는 그것이 "채소 식품"이라는 걸 알 수 없고, 사람도 AI도 외울 수 없습니다. Axioth가 모은 온톨로지 가운데 약 5분의 1이 이렇게 짓습니다.' },
    { p: '그래서 두 가지 일이 생깁니다. 에이전트는 기억에 없는 숫자를 그럴듯하게 지어내고, 검수하는 사람은 숫자만 보고 맞는지 판단할 수 없습니다. 게다가 숫자는 한 자리만 틀려도 대개 다른 진짜 클래스가 되므로, "있는 IRI인가"만 검사해서는 오타를 잡지 못합니다.' },
    { p: '이 서버에 연결하면 에이전트가 숫자의 이름을 원본 데이터에서 확인해 주석으로 달고, 마지막에 주석과 실제 이름이 맞는지 검사합니다.' },
    { h: '연결하기' },
    { p: '주소는 하나입니다. 키도 가입도 필요 없습니다.' },
    code(URL_),
    { p: 'Claude Code에서는 이 명령 하나로 연결합니다.' },
    code(CLAUDE),
    { p: '원격 HTTP MCP 서버를 지원하는 다른 클라이언트는 설정 파일에 주소를 넣습니다. 형식은 클라이언트마다 조금씩 다르니 각 클라이언트의 문서를 확인하세요.' },
    code(JSON_CFG),
    { h: '도구' },
    { table: { head: ['도구', '하는 일'], rows: [
      ['`search_terms`', '이름(예: Person, hasPart)으로 클래스·속성을 정의한 온톨로지를 찾습니다. IRI와 정의, 기대는 상위 온톨로지, 가져오면 딸려 오는 상위 사슬과 추론 결과를 함께 줍니다. 이름이 그대로 없으면 그 이름으로 시작하는 더 긴 이름(`longerNames`)을 알려 줍니다. FoodOn에는 coffee가 없고 coffee beverage가 있습니다. 동의어로도 찾습니다(matcha → green tea (powdered)).'],
      ['`describe_iris`', 'IRI 여러 개(500개까지)의 이름, 정의 앞 100자, 폐기 여부를 한 번에 줍니다. `foodon:00001261`, `FOODON_00001261` 같은 줄임 표기도 받습니다.'],
      ['`check_iris`', '쓰려는 IRI가 실제로 있는지, 폐기되지 않았는지 확인합니다. `{iri, label}`로 의도한 이름을 함께 주면 실제 이름과 다른 것을 `labelMismatches`로 알려 줍니다.'],
      ['`search_ontologies`', '이름, 접두어, 주제로 온톨로지를 찾습니다.'],
      ['`get_ontology`', '온톨로지 하나의 네임스페이스, 정의 파일, 라이선스, 가져오는 온톨로지, 대표 용어를 줍니다.'],
    ] } },
    { h: '숫자 IRI를 쓰는 방법' },
    { p: '숫자 IRI 옆에는 `describe_iris`로 확인한 이름을 주석으로 답니다. 검수할 때는 주석만 읽으면 됩니다.' },
    code(TURTLE),
    { p: '다 쓰고 나면 `check_iris`에 숫자 IRI와 주석의 이름을 함께 넘깁니다. 아래는 끝자리를 하나 틀린 경우입니다. `FOODON_00001262`도 진짜 클래스라서 "있는가"만 보면 통과하지만, 이름을 대조하면 잡힙니다.' },
    code(CHECK),
    { p: '에이전트에게는 이렇게 부탁하면 됩니다. 서버가 연결될 때 같은 규칙을 에이전트에게 알려 주지만, 한 번 더 말해 두면 확실합니다.' },
    code(PROMPT_KO),
    { h: '알아 둘 것' },
    { ul: [
      '데이터는 공개 레지스트리에서 모은 것이며 {date}에 수집했습니다. 이름이 같아도 뜻이 같다는 보장은 없습니다.',
      'Axioth는 온톨로지 대부분의 용어를 모두 갖고 있지만, 가장 큰 온톨로지(GO, ChEBI, NCBITaxon 등 약 100개)는 상위 용어 일부만 갖고 있습니다. 이때 `describe_iris`는 `found: null`과 함께 OLS에서 찾아볼 주소를 줍니다.',
      '읽기 전용이며, 주소마다 1분에 60번까지 요청할 수 있습니다.',
      '도구를 몇 번 불렀는지만 날짜별로 셉니다. 보낸 IRI와 내용은 저장하지 않습니다.',
      '같은 기능을 HTTP API로도 씁니다: `/api/v1/terms`, `/api/v1/describe`, `/api/v1/check`, `/api/v1/ontologies`.',
    ] },
    { go: [
      { href: '/terms', title: '용어로 찾기', note: '같은 데이터를 화면에서 찾아봅니다.' },
      { href: '/make/check', title: '내 온톨로지 분석', note: '파일을 넣으면 바깥 IRI를 한꺼번에 확인합니다.' },
    ] },
  ],
};

const EN: Page = {
  title: 'Connect an AI agent (MCP)',
  seoTitle: 'Axioth MCP server: let coding agents check ontology terms and IRIs',
  lede: 'Let coding agents such as Claude Code or Cursor ask Axioth directly, so they stop inventing IRIs and write numeric IRIs together with their names.',
  description: 'How to connect the Axioth Ontology Hub MCP server to a coding agent, its five tools, and how to write numeric IRIs with label comments and check them.',
  published: '2026-12-08', updated: '2026-12-08',
  blocks: [
    { h: 'Why' },
    { p: 'Most life-science ontologies (BFO, FoodOn, GO and others) name their classes with numbers. Nothing in `FOODON_00001261` says "vegetable food product", and neither people nor AI can remember it. About one in five ontologies collected by Axioth names terms this way.' },
    { p: 'Two things follow. Agents make up plausible numbers they do not know, and reviewers cannot tell from a number whether it is right. And a number with one wrong digit is usually another real class, so checking only that an IRI exists cannot catch the slip.' },
    { p: 'With this server an agent looks up the name of each number in the source data, writes it as a comment, and at the end checks that every comment matches the real name.' },
    { h: 'Connect' },
    { p: 'There is one address. No key or sign-up.' },
    code(URL_),
    { p: 'In Claude Code, one command connects it.' },
    code(CLAUDE),
    { p: 'Other clients that support remote HTTP MCP servers take the address in their settings file. The format differs a little between clients, so check their documentation.' },
    code(JSON_CFG),
    { h: 'Tools' },
    { table: { head: ['Tool', 'What it does'], rows: [
      ['`search_terms`', 'Finds the ontologies that define a class or property by name (e.g. Person, hasPart), with IRIs, definitions, the upper ontology they rest on, and what reusing a term brings along: its parent chain and what gets inferred. When the exact name is missing, `longerNames` lists longer names that start with it: FoodOn has no coffee but has coffee beverage. Exact synonyms match too (matcha → green tea (powdered)).'],
      ['`describe_iris`', 'Name, the first 100 characters of the definition, and whether it is deprecated, for up to 500 IRIs at once. Accepts short forms such as `foodon:00001261` and `FOODON_00001261`.'],
      ['`check_iris`', 'Checks that the IRIs you are about to write exist and are not deprecated. Give the name you mean as `{iri, label}` and it lists every IRI whose real name differs in `labelMismatches`.'],
      ['`search_ontologies`', 'Finds ontologies by name, prefix or topic.'],
      ['`get_ontology`', 'One ontology\'s namespace, definition file, licence, imports and sample terms.'],
    ] } },
    { h: 'Writing numeric IRIs' },
    { p: 'Next to each numeric IRI, write the name `describe_iris` returned as a comment. Reviewers then read the comment.' },
    code(TURTLE),
    { p: 'When done, pass the numeric IRIs to `check_iris` with the names from the comments. Below, the last digit is wrong. `FOODON_00001262` is a real class too, so an existence check passes it, but comparing names catches it.' },
    code(CHECK),
    { p: 'Ask your agent like this. The server tells agents the same rule when they connect, but saying it once more makes sure.' },
    code(PROMPT_EN),
    { h: 'Good to know' },
    { ul: [
      'The data comes from public registries, collected {date}. A matching name does not guarantee the same meaning.',
      'Axioth holds every term of most ontologies, but only the upper terms of the largest ones (about 100, such as GO, ChEBI and NCBITaxon). For those, `describe_iris` returns `found: null` and a link to look the IRI up in OLS.',
      'Read-only, 60 requests per minute per address.',
      'Only the number of calls per tool per day is counted. The IRIs and content you send are not stored.',
      'The same is available over HTTP: `/api/v1/terms`, `/api/v1/describe`, `/api/v1/check`, `/api/v1/ontologies`.',
    ] },
    { go: [
      { href: '/terms', title: 'Find by term', note: 'Search the same data on screen.' },
      { href: '/make/check', title: 'Analyse your ontology', note: 'Drop in a file to check all its external IRIs at once.' },
    ] },
  ],
};

const JA: Page = {
  title: 'AI エージェントにつなぐ (MCP)',
  seoTitle: 'Axioth MCP サーバー: コーディングエージェントにオントロジー用語と IRI を確認させる',
  lede: 'Claude Code や Cursor などのコーディングエージェントが Axioth に直接問い合わせます。エージェントは IRI を作り出さず、数字の IRI も名前と一緒に書くようになります。',
  description: 'Axioth Ontology Hub の MCP サーバーをコーディングエージェントにつなぐ方法、5 つのツール、数字の IRI をラベルのコメント付きで書いて検査する方法。',
  published: '2026-12-08', updated: '2026-12-08',
  blocks: [
    { h: 'なぜ必要か' },
    { p: '生命科学のオントロジーの多く (BFO、FoodOn、GO など) は、クラスの IRI を数字で付けます。`FOODON_00001261` を見ても「野菜食品」だとは分からず、人も AI も覚えられません。Axioth が集めたオントロジーのおよそ 5 分の 1 がこの付け方です。' },
    { p: 'その結果、エージェントは知らない数字をもっともらしく作り出し、レビューする人は数字だけでは正しいか判断できません。しかも数字は 1 桁違うだけで別の実在するクラスになることが多く、「存在するか」の検査では誤りを見つけられません。' },
    { p: 'このサーバーにつなぐと、エージェントは数字の名前を元データで確かめてコメントに書き、最後にコメントと実際の名前が一致するかを検査します。' },
    { h: 'つなぐ' },
    { p: 'アドレスは 1 つです。キーも登録も要りません。' },
    code(URL_),
    { p: 'Claude Code ではこのコマンド 1 つでつながります。' },
    code(CLAUDE),
    { p: 'リモート HTTP の MCP サーバーに対応する他のクライアントでは、設定ファイルにアドレスを書きます。形式はクライアントごとに少し異なるので、各クライアントの説明を確認してください。' },
    code(JSON_CFG),
    { h: 'ツール' },
    { table: { head: ['ツール', 'すること'], rows: [
      ['`search_terms`', '名前 (例: Person、hasPart) からクラス・プロパティを定義したオントロジーを探します。IRI と定義、拠り所の上位オントロジー、再利用すると付いてくる上位の連なりと推論結果も返します。名前がそのままない場合は、その名前で始まる長い名前 (`longerNames`) を示します。FoodOn に coffee はなく coffee beverage があります。同義語でも探します (matcha → green tea (powdered))。'],
      ['`describe_iris`', '最大 500 個の IRI の名前、定義の先頭 100 文字、廃止かどうかをまとめて返します。`foodon:00001261`、`FOODON_00001261` のような短い表記も受け付けます。'],
      ['`check_iris`', '書こうとしている IRI が実在し、廃止されていないかを確かめます。意図した名前を `{iri, label}` で渡すと、実際の名前と違うものを `labelMismatches` で知らせます。'],
      ['`search_ontologies`', '名前・接頭辞・テーマでオントロジーを探します。'],
      ['`get_ontology`', 'オントロジー 1 つの名前空間、定義ファイル、ライセンス、インポート、代表的な用語を返します。'],
    ] } },
    { h: '数字の IRI の書き方' },
    { p: '数字の IRI の横には、`describe_iris` で確かめた名前をコメントで書きます。レビューではコメントを読めば済みます。' },
    code(TURTLE),
    { p: '書き終えたら、数字の IRI とコメントの名前を一緒に `check_iris` に渡します。次の例は最後の 1 桁を間違えた場合です。`FOODON_00001262` も実在するクラスなので存在の検査は通りますが、名前を照合すると見つかります。' },
    code(CHECK),
    { p: 'エージェントにはこう頼みます。接続時にサーバーも同じ決まりを伝えますが、もう一度言っておくと確実です。' },
    code(PROMPT_EN),
    { h: '知っておくこと' },
    { ul: [
      'データは公開レジストリから {date} に集めたものです。名前が同じでも意味が同じとは限りません。',
      'Axioth はほとんどのオントロジーの用語をすべて持っていますが、最大級のもの (GO、ChEBI、NCBITaxon など約 100 件) は上位の用語の一部だけです。その場合 `describe_iris` は `found: null` と OLS で調べるためのリンクを返します。',
      '読み取り専用で、アドレスごとに 1 分あたり 60 回まで要求できます。',
      'ツールを呼んだ回数だけを日ごとに数えます。送った IRI や内容は保存しません。',
      '同じ機能を HTTP API でも使えます: `/api/v1/terms`、`/api/v1/describe`、`/api/v1/check`、`/api/v1/ontologies`。',
    ] },
    { go: [
      { href: '/terms', title: '用語で探す', note: '同じデータを画面で探します。' },
      { href: '/make/check', title: '自分のオントロジーを分析', note: 'ファイルを入れると外部の IRI をまとめて確かめます。' },
    ] },
  ],
};

const ZH: Page = {
  title: '连接 AI 智能体 (MCP)',
  seoTitle: 'Axioth MCP 服务器：让编程智能体核对本体术语和 IRI',
  lede: '让 Claude Code、Cursor 等编程智能体直接查询 Axioth。智能体不再编造 IRI，写数字 IRI 时也会附上名称。',
  description: '如何把 Axioth Ontology Hub 的 MCP 服务器连接到编程智能体、它的五个工具，以及如何为数字 IRI 加上标签注释并检查。',
  published: '2026-12-08', updated: '2026-12-08',
  blocks: [
    { h: '为什么需要' },
    { p: '大多数生命科学本体（BFO、FoodOn、GO 等）用数字为类命名。看 `FOODON_00001261` 无法知道它是“蔬菜食品”，人和 AI 都记不住。Axioth 收集的本体中约有五分之一采用这种命名。' },
    { p: '于是出现两个问题：智能体会编造看似合理的数字，审阅者也无法只凭数字判断对错。而且数字只错一位通常就成了另一个真实存在的类，只检查“是否存在”抓不到这种错误。' },
    { p: '连接这个服务器后，智能体会从原始数据确认每个数字的名称并写成注释，最后检查注释与实际名称是否一致。' },
    { h: '连接' },
    { p: '只有一个地址，无需密钥或注册。' },
    code(URL_),
    { p: '在 Claude Code 中，一条命令即可连接。' },
    code(CLAUDE),
    { p: '其他支持远程 HTTP MCP 服务器的客户端，在配置文件中填写地址。各客户端格式略有不同，请查看其文档。' },
    code(JSON_CFG),
    { h: '工具' },
    { table: { head: ['工具', '作用'], rows: [
      ['`search_terms`', '按名称（如 Person、hasPart）查找定义该类或属性的本体，并给出 IRI、定义、所依托的上层本体，以及复用后带来的上位链和推论结果。没有完全相同的名称时，会列出以它开头的更长名称（`longerNames`）：FoodOn 没有 coffee，但有 coffee beverage。也按同义词查找（matcha → green tea (powdered)）。'],
      ['`describe_iris`', '一次返回最多 500 个 IRI 的名称、定义前 100 个字符和是否已弃用。也接受 `foodon:00001261`、`FOODON_00001261` 等简写。'],
      ['`check_iris`', '检查要写的 IRI 是否存在、是否已弃用。以 `{iri, label}` 传入你想要的名称时，会在 `labelMismatches` 中列出实际名称不同的 IRI。'],
      ['`search_ontologies`', '按名称、前缀或主题查找本体。'],
      ['`get_ontology`', '返回一个本体的命名空间、定义文件、许可证、导入的本体和代表性术语。'],
    ] } },
    { h: '如何书写数字 IRI' },
    { p: '在每个数字 IRI 旁，用注释写上 `describe_iris` 返回的名称。审阅时只需读注释。' },
    code(TURTLE),
    { p: '写完后，把数字 IRI 和注释中的名称一起交给 `check_iris`。下面是最后一位写错的例子。`FOODON_00001262` 也是真实存在的类，存在性检查会放过它，但对照名称就能发现。' },
    code(CHECK),
    { p: '可以这样要求智能体。连接时服务器也会告诉智能体同样的规则，但再说一次更稳妥。' },
    code(PROMPT_EN),
    { h: '须知' },
    { ul: [
      '数据来自公开登记库，采集于 {date}。名称相同不代表含义相同。',
      'Axioth 拥有大多数本体的全部术语，但最大的约 100 个本体（GO、ChEBI、NCBITaxon 等）只有部分上层术语。此时 `describe_iris` 返回 `found: null` 以及在 OLS 中查找的链接。',
      '只读，每个地址每分钟最多 60 次请求。',
      '只按日统计每个工具的调用次数，不保存你发送的 IRI 和内容。',
      '同样的功能也可通过 HTTP API 使用：`/api/v1/terms`、`/api/v1/describe`、`/api/v1/check`、`/api/v1/ontologies`。',
    ] },
    { go: [
      { href: '/terms', title: '按术语查找', note: '在页面上检索同样的数据。' },
      { href: '/make/check', title: '分析你的本体', note: '放入文件，一次检查全部外部 IRI。' },
    ] },
  ],
};

export const MCP_PAGE = { en: EN, 'zh-Hans': ZH, ja: JA, ko: KO };
