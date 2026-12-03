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
};
export default nextConfig;
