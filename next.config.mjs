/** @type {import('next').NextConfig} */
const nextConfig = {
  // 서버 함수가 읽는 데이터 파일을 배포 묶음에 포함한다. 용어 파일(약 95MB)은 그것을 읽는 경로에만 넣어 함수 크기를 줄인다.
  outputFileTracingIncludes: {
    '/**': ['./data/catalog.json', './data/similar.json', './data/similarity-index.json', './messages/*'],
    '/[locale]/ontologies/[slug]': ['./data/terms/**/*', './data/history.json'],
    '/api/terms/[slug]': ['./data/terms/**/*'],
    '/[locale]/terms': ['./data/terms/**/*', './data/term-index.json'],
    '/api/align': ['./data/terms/**/*', './data/term-index.json'],
    '/api/v1/**': ['./data/terms/**/*', './data/term-index.json'],
    '/api/mcp': ['./data/terms/**/*', './data/term-index.json'],
    '/api/lab': ['./data/terms/**/*', './data/similarity-index.json'],
    '/api/cq': ['./data/terms/**/*', './data/label-df.json'],
  },
  // 따로 있던 글 화면을 블로그로 옮겼다. 옛 주소는 영구 이동(308)으로 넘겨 링크와 검색 색인을 잇는다.
  async redirects() {
    return [
      { source: '/:locale(en|ko|ja|zh-Hans)/why', destination: '/:locale/blog/why-ontology', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/patterns', destination: '/:locale/blog/ontology-design-patterns', permanent: true },
      { source: '/:locale(en|ko|ja|zh-Hans)/persistent-iris', destination: '/:locale/blog/persistent-iris', permanent: true },
    ];
  },
};
export default nextConfig;
