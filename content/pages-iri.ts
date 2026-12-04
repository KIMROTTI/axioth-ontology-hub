// "영구 IRI 안내" 화면의 글. 네 언어를 모두 쓴다. 형식은 content/pages.ts와 같다.
import type { Page, PageBlock } from './pages';

const HTACCESS = `# w3id.org/myonto/.htaccess
RewriteEngine on

# Turtle for RDF tools
RewriteCond %{HTTP_ACCEPT} text/turtle
RewriteRule ^(.*)$ https://example.github.io/myonto/ontology.ttl [R=303,L]

# RDF/XML for older tools such as Protégé
RewriteCond %{HTTP_ACCEPT} application/rdf\\+xml
RewriteRule ^(.*)$ https://example.github.io/myonto/ontology.owl [R=303,L]

# Everyone else gets the documentation
RewriteRule ^(.*)$ https://example.github.io/myonto/$1 [R=303,L]`;

const HEADER = `@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix dcterms: <http://purl.org/dc/terms/> .

<https://w3id.org/myonto> a owl:Ontology ;
    dcterms:title "My ontology"@en ;
    owl:versionIRI <https://w3id.org/myonto/1.2.0> ;
    owl:versionInfo "1.2.0" ;
    owl:priorVersion <https://w3id.org/myonto/1.1.0> ;
    dcterms:license <https://creativecommons.org/licenses/by/4.0/> .`;

const CHECK = `curl -sIL -H "Accept: text/turtle" https://w3id.org/myonto | grep -iE "^(HTTP|location|content-type)"`;

const REFS: PageBlock = {
  refs: [
    { title: 'Cool URIs don’t change', by: 'Berners-Lee, T.', year: 1998, url: 'https://www.w3.org/Provider/Style/URI' },
    { title: 'Cool URIs for the Semantic Web (W3C Interest Group Note)', by: 'Sauermann, L., Cyganiak, R.', year: 2008, url: 'https://www.w3.org/TR/cooluris/' },
    { title: 'Best Practice Recipes for Publishing RDF Vocabularies (W3C Working Group Note)', by: 'Berrueta, D., Phipps, J.', year: 2008, url: 'https://www.w3.org/TR/swbp-vocab-pub/' },
    { title: 'w3id.org: permanent identifiers for the web', by: 'W3C Permanent Identifier Community Group', year: 2013, url: 'https://w3id.org/' },
  ],
};

const EN: Page = {
  title: 'Persistent IRIs for your ontology',
  lede: 'An ontology is reused through its IRIs. If they stop resolving, every file that imports it breaks. This guide shows how to pick a lasting namespace, make it answer with the right format and version it.',
  description: 'How to give an ontology persistent IRIs: choosing w3id.org, PURL or OBO PURLs, setting up content negotiation, declaring version IRIs, and checking the result.',
  published: '2026-12-03', updated: '2026-12-03',
  keywords: ['persistent identifier', 'w3id', 'PURL', 'content negotiation', 'owl:versionIRI', 'ontology publishing'],
  blocks: [
    { h: 'Why it matters' },
    { p: 'Other ontologies import yours by IRI, and data written with your terms stores those IRIs forever. A namespace on a project server or a personal domain usually outlives neither. A persistent identifier service puts a stable address in front of wherever the files live, so you can move hosting without breaking anyone.' },
    { h: 'Choose a namespace' },
    { table: { head: ['Service', 'Good for', 'How to register'], rows: [
      ['[w3id.org](https://w3id.org/)', 'Any ontology', 'Open a pull request to the `perma-id/w3id.org` repository on GitHub adding a folder with an `.htaccess` file'],
      ['[purl.org](https://purl.archive.org/)', 'Any ontology', 'Create the PURL with an Internet Archive account'],
      ['OBO PURLs (`purl.obolibrary.org/obo/`)', 'OBO Foundry ontologies', 'Part of joining the OBO Foundry; configured in the `OBOFoundry/purl.obolibrary.org` repository'],
      ['Your organisation’s domain', 'Standards bodies with a persistence policy (for example `www.w3.org/ns/`)', 'Only if the organisation commits to keeping it'],
    ] } },
    { p: 'Pick hash (`https://w3id.org/myonto#Patient`) or slash (`https://w3id.org/myonto/Patient`) terms and keep to it. Hash terms resolve by fetching the whole ontology, which is simplest. Slash terms need the server to redirect every term, which the rule below does.' },
    { h: 'Make the address answer with the right format' },
    { p: 'Tools ask for Turtle or RDF/XML, people’s browsers ask for HTML. Content negotiation sends each the right file with a 303 redirect. On w3id.org this is an `.htaccess` file:' },
    { code: HTACCESS },
    { h: 'Declare versions' },
    { p: 'Keep the ontology IRI fixed and give each release its own version IRI, so that others can depend on either “the latest” or an exact release. State the licence in the same header.' },
    { code: HEADER },
    { p: 'OBO ontologies follow the same idea with dated release paths such as `http://purl.obolibrary.org/obo/go/releases/2024-01-17/go.owl`.' },
    { h: 'Check it' },
    { p: 'Ask for Turtle and follow the redirects. You should see a 303, then a 200 with `content-type: text/turtle`:' },
    { code: CHECK },
    { p: 'Then load the address in the [analyser](/make/check) by pasting it on one line, and look at the reuse readiness signals on any [ontology page](/ontologies) for how others in the catalogue do it.' },
    REFS,
  ],
};

const KO: Page = {
  title: '온톨로지에 영구 IRI 붙이기',
  lede: '온톨로지는 IRI로 재사용됩니다. 그 주소가 끊기면 그것을 가져다 쓴 모든 파일이 함께 깨집니다. 오래가는 네임스페이스를 고르고, 알맞은 형식으로 응답하게 하고, 버전을 붙이는 방법을 정리했습니다.',
  description: '온톨로지에 영구 IRI를 붙이는 방법: w3id.org, PURL, OBO PURL 고르기, 콘텐츠 협상 설정, 버전 IRI 선언, 결과 확인.',
  published: '2026-12-03', updated: '2026-12-03',
  keywords: ['영구 식별자', 'w3id', 'PURL', '콘텐츠 협상', 'owl:versionIRI', '온톨로지 공개'],
  blocks: [
    { h: '왜 중요한가' },
    { p: '다른 온톨로지는 내 온톨로지를 IRI로 가져오고, 내 용어로 쓴 데이터는 그 IRI를 영원히 담고 있습니다. 프로젝트 서버나 개인 도메인은 대개 둘 다보다 먼저 사라집니다. 영구 식별자 서비스는 파일이 어디에 있든 그 앞에 바뀌지 않는 주소를 세워 두므로, 호스팅을 옮겨도 아무것도 깨지지 않습니다.' },
    { h: '네임스페이스 고르기' },
    { table: { head: ['서비스', '알맞은 경우', '등록 방법'], rows: [
      ['[w3id.org](https://w3id.org/)', '어떤 온톨로지든', 'GitHub의 `perma-id/w3id.org` 저장소에 `.htaccess` 파일이 든 폴더를 추가하는 풀 리퀘스트를 보냄'],
      ['[purl.org](https://purl.archive.org/)', '어떤 온톨로지든', 'Internet Archive 계정으로 PURL을 만듦'],
      ['OBO PURL (`purl.obolibrary.org/obo/`)', 'OBO Foundry 온톨로지', 'OBO Foundry에 참여하면서 `OBOFoundry/purl.obolibrary.org` 저장소에 설정'],
      ['소속 기관의 도메인', '보존 정책이 있는 표준 기관 (예: `www.w3.org/ns/`)', '기관이 계속 유지하겠다고 약속할 때만'],
    ] } },
    { p: '용어를 해시(`https://w3id.org/myonto#Patient`)로 할지 슬래시(`https://w3id.org/myonto/Patient`)로 할지 정하고 바꾸지 마세요. 해시는 온톨로지 전체를 받아서 풀리므로 가장 단순합니다. 슬래시는 서버가 용어마다 넘겨주어야 하는데, 아래 규칙이 그렇게 합니다.' },
    { h: '알맞은 형식으로 응답하게 하기' },
    { p: '도구는 Turtle이나 RDF/XML을, 사람의 브라우저는 HTML을 요청합니다. 콘텐츠 협상은 303 넘겨주기로 각자에게 맞는 파일을 보냅니다. w3id.org에서는 `.htaccess` 파일 하나로 됩니다.' },
    { code: HTACCESS },
    { h: '버전 선언하기' },
    { p: '온톨로지 IRI는 그대로 두고, 판마다 버전 IRI를 따로 붙이세요. 그래야 다른 사람이 "최신판"에 기댈지 "정확한 판"에 기댈지 고를 수 있습니다. 라이선스도 같은 헤더에 적으세요.' },
    { code: HEADER },
    { p: 'OBO 온톨로지는 `http://purl.obolibrary.org/obo/go/releases/2024-01-17/go.owl` 처럼 날짜가 든 경로로 같은 일을 합니다.' },
    { h: '확인하기' },
    { p: 'Turtle을 요청하고 넘겨주기를 따라가 보세요. 303 다음에 `content-type: text/turtle` 인 200이 나와야 합니다.' },
    { code: CHECK },
    { p: '그다음 [분석 도구](/make/check)에 그 주소를 한 줄로 넣어 불러와 보고, [온톨로지 페이지](/ontologies)의 재사용 준비도에서 다른 온톨로지들은 어떻게 하는지 살펴보세요.' },
    REFS,
  ],
};

const JA: Page = {
  title: 'オントロジーに永続的な IRI を付ける',
  lede: 'オントロジーは IRI を通じて再利用されます。そのアドレスが切れると、インポートしているすべてのファイルが壊れます。長く続く名前空間を選び、適切な形式で応答させ、版を付ける方法をまとめました。',
  description: 'オントロジーに永続的な IRI を付ける方法：w3id.org・PURL・OBO PURL の選択、コンテンツネゴシエーションの設定、版 IRI の宣言、結果の確認。',
  published: '2026-12-03', updated: '2026-12-03',
  keywords: ['永続識別子', 'w3id', 'PURL', 'コンテンツネゴシエーション', 'owl:versionIRI', 'オントロジーの公開'],
  blocks: [
    { h: 'なぜ大切か' },
    { p: '他のオントロジーはあなたのオントロジーを IRI でインポートし、あなたの用語で書かれたデータはその IRI をずっと保持します。プロジェクトのサーバーや個人のドメインは、たいていどちらよりも先に消えます。永続識別子のサービスは、ファイルがどこにあってもその前に変わらないアドレスを置くので、ホスティングを移しても誰の環境も壊れません。' },
    { h: '名前空間を選ぶ' },
    { table: { head: ['サービス', '向いている場合', '登録方法'], rows: [
      ['[w3id.org](https://w3id.org/)', 'どのオントロジーでも', 'GitHub の `perma-id/w3id.org` リポジトリに、`.htaccess` を含むフォルダーを追加するプルリクエストを送る'],
      ['[purl.org](https://purl.archive.org/)', 'どのオントロジーでも', 'Internet Archive のアカウントで PURL を作る'],
      ['OBO PURL（`purl.obolibrary.org/obo/`）', 'OBO Foundry のオントロジー', 'OBO Foundry への参加の一部として `OBOFoundry/purl.obolibrary.org` リポジトリで設定'],
      ['所属組織のドメイン', '保存方針のある標準化団体（例：`www.w3.org/ns/`）', '組織が維持を約束する場合のみ'],
    ] } },
    { p: '用語をハッシュ（`https://w3id.org/myonto#Patient`）にするかスラッシュ（`https://w3id.org/myonto/Patient`）にするかを決め、変えないでください。ハッシュはオントロジー全体を取得して解決するので最も簡単です。スラッシュはサーバーが用語ごとに転送する必要があり、下の規則がそれを行います。' },
    { h: '適切な形式で応答させる' },
    { p: 'ツールは Turtle や RDF/XML を、人のブラウザーは HTML を求めます。コンテンツネゴシエーションは 303 リダイレクトでそれぞれに合うファイルを返します。w3id.org では `.htaccess` ファイルで設定します。' },
    { code: HTACCESS },
    { h: '版を宣言する' },
    { p: 'オントロジー IRI は固定し、リリースごとに版 IRI を付けてください。そうすれば利用者は「最新版」と「特定の版」のどちらに依存するかを選べます。ライセンスも同じヘッダーに記します。' },
    { code: HEADER },
    { p: 'OBO のオントロジーは `http://purl.obolibrary.org/obo/go/releases/2024-01-17/go.owl` のような日付入りのパスで同じことをしています。' },
    { h: '確かめる' },
    { p: 'Turtle を要求してリダイレクトをたどります。303 の後に `content-type: text/turtle` の 200 が返れば成功です。' },
    { code: CHECK },
    { p: '続いて[分析ツール](/make/check)にそのアドレスを一行で貼り付けて読み込み、[オントロジーのページ](/ontologies)の「再利用の準備」で他のオントロジーのやり方を見てください。' },
    REFS,
  ],
};

const ZH: Page = {
  title: '为本体设置持久 IRI',
  lede: '本体是通过 IRI 被复用的。一旦地址失效，所有导入它的文件都会随之出错。本指南说明如何选择长期有效的命名空间、让地址以合适的格式响应，以及如何标注版本。',
  description: '如何为本体设置持久 IRI：选择 w3id.org、PURL 或 OBO PURL，配置内容协商，声明版本 IRI，并检查结果。',
  published: '2026-12-03', updated: '2026-12-03',
  keywords: ['持久标识符', 'w3id', 'PURL', '内容协商', 'owl:versionIRI', '本体发布'],
  blocks: [
    { h: '为什么重要' },
    { p: '其他本体通过 IRI 导入你的本体，用你的术语写成的数据也会一直保存这些 IRI。项目服务器或个人域名通常比两者都先消失。持久标识符服务在文件所在位置之前放置一个不变的地址，因此迁移托管位置时不会破坏任何人的使用。' },
    { h: '选择命名空间' },
    { table: { head: ['服务', '适用情况', '注册方式'], rows: [
      ['[w3id.org](https://w3id.org/)', '任何本体', '向 GitHub 上的 `perma-id/w3id.org` 仓库提交拉取请求，添加一个包含 `.htaccess` 文件的文件夹'],
      ['[purl.org](https://purl.archive.org/)', '任何本体', '用 Internet Archive 账户创建 PURL'],
      ['OBO PURL（`purl.obolibrary.org/obo/`）', 'OBO Foundry 本体', '加入 OBO Foundry 时在 `OBOFoundry/purl.obolibrary.org` 仓库中配置'],
      ['所属机构的域名', '有保存政策的标准组织（如 `www.w3.org/ns/`）', '仅当机构承诺长期维护时'],
    ] } },
    { p: '决定术语使用井号（`https://w3id.org/myonto#Patient`）还是斜杠（`https://w3id.org/myonto/Patient`），并保持不变。井号方式通过获取整个本体来解析，最为简单。斜杠方式需要服务器为每个术语做转发，下方的规则正是如此。' },
    { h: '让地址以合适的格式响应' },
    { p: '工具请求 Turtle 或 RDF/XML，浏览器请求 HTML。内容协商通过 303 重定向为各方返回合适的文件。在 w3id.org 上只需一个 `.htaccess` 文件：' },
    { code: HTACCESS },
    { h: '声明版本' },
    { p: '保持本体 IRI 不变，为每次发布单独设置版本 IRI，这样使用者可以选择依赖“最新版”还是“特定版本”。许可证也写在同一个头部。' },
    { code: HEADER },
    { p: 'OBO 本体用带日期的发布路径做同样的事，例如 `http://purl.obolibrary.org/obo/go/releases/2024-01-17/go.owl`。' },
    { h: '检查结果' },
    { p: '请求 Turtle 并跟随重定向。应先看到 303，然后是 `content-type: text/turtle` 的 200：' },
    { code: CHECK },
    { p: '然后把该地址作为一行粘贴到[分析工具](/make/check)中载入，并在任意[本体页面](/ontologies)的“复用准备度”中看看目录里的其他本体是怎么做的。' },
    REFS,
  ],
};

export const IRI_PAGES = { en: EN, ko: KO, ja: JA, 'zh-Hans': ZH };
