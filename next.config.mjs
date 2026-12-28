/** @type {import('next').NextConfig} */
const nextConfig = {
  // @axioth/core(axioth-engine 저장소, package.json이 커밋에 고정)는 TypeScript와 ESM 원본 그대로 가져와 사이트와 함께 묶는다.
  transpilePackages: ['@axioth/core'],
  // 서버 함수가 읽는 데이터 파일을 배포 묶음에 포함한다. 용어 파일(약 95MB)은 그것을 읽는 경로에만 넣어 함수 크기를 줄인다.
  outputFileTracingIncludes: {
    '/**': ['./data/catalog.json', './data/foundations.json', './data/similar.json', './data/similarity-index.json', './messages/*'],
    '/[locale]/ontologies/[slug]': ['./data/terms/**/*', './data/history.json'],
    '/api/terms/[slug]': ['./data/terms/**/*'],
    '/[locale]/terms': ['./data/terms/**/*', './data/term-index.json', './data/term-index-labels/**/*'],
    '/api/align': ['./data/terms/**/*', './data/term-index.json', './data/term-index-labels/**/*'],
    // IRI → 라벨 표(data/labels, 처음부터 gzip)는 IRI를 확인하는 API에만 넣는다.
    '/api/v1/**': ['./data/terms/**/*', './data/term-index.json', './data/term-index-labels/**/*', './data/labels/**/*'],
    '/api/mcp': ['./data/terms/**/*', './data/term-index.json', './data/term-index-labels/**/*', './data/labels/**/*'],
    '/api/lab': ['./data/terms/**/*', './data/similarity-index.json'],
    '/api/cq': ['./data/terms/**/*', './data/label-df.json'],
    // 질문 보드 화면은 명령줄 도구의 스타일·스크립트와 예제(도서관)를 읽어 예시 보드를 만든다.
    '/[locale]/make/board': ['./node_modules/@axioth/core/src/cq/board.css', './node_modules/@axioth/core/src/cq/board-tokens.css', './node_modules/@axioth/core/src/cq/board-client.js', './content/board-library/**/*'],
  },
  // 따로 있던 글 화면을 블로그로 옮겼다. 옛 주소는 영구 이동(308)으로 넘겨 링크와 검색 색인을 잇는다.
  async redirects() {
    return [
      { source: '/:locale(en|ko|ja|zh-Hans)/guides', destination: '/:locale/docs', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/guides/:slug', destination: '/:locale/docs/:slug', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/why', destination: '/:locale/blog/why-ontology', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/patterns', destination: '/:locale/blog/ontology-design-patterns', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/persistent-iris', destination: '/:locale/blog/persistent-iris', permanent: true },
      // 메뉴를 목적(만들기·사례·배우기)으로 나누며 주소도 옮겼다. 옛 주소는 영구 이동으로 넘긴다.
      // /lab 은 내 온톨로지 분석 화면이었다. 쿼리(?load=, ?tab=)는 그대로 넘어가고, 공유 링크의 # 뒤는 브라우저가 붙여 간다.
      { source: '/:locale(en|ko|ja|zh-Hans)/lab', destination: '/:locale/make/check', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/lab/from-data', destination: '/:locale/make/from-data', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/lab/:demo(medication-safety|plant-monitor)', destination: '/:locale/cases/:demo', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/questions', destination: '/:locale/make/questions', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/examples', destination: '/:locale/cases', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/learn/examples', destination: '/:locale/cases', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/lab/questions', destination: '/:locale/make/questions', permanent: false },
    ];
  },
};
export default nextConfig;
