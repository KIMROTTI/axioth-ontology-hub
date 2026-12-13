// npm start 실행 후 node scripts/validate/workspace-login.mjs [허브 주소]
import assert from 'node:assert/strict';

const hub = new URL(process.argv[2] || 'http://localhost:3000');
const workspace = process.env.NEXT_PUBLIC_WORKSPACE_URL || 'https://axioth-workspace.vercel.app/';
const labels = { en: 'Login', ko: '로그인', ja: 'ログイン', 'zh-Hans': '登录' };
const pages = ['', 'ontologies', 'compare', 'cases', 'learn', 'map', 'mcp',
  'make/flow', 'make/from-data', 'make/questions', 'make/board', 'make/check'];
const redirects = new Map([
  ['make', 'make/questions'],
  ['lab?tab=graph', 'make/check?tab=graph'],
  ['lab/from-data', 'make/from-data'],
  ['questions', 'make/questions'],
]);

for (const [locale, label] of Object.entries(labels)) {
  const url = (path) => new URL(path ? `/${locale}/${path}` : `/${locale}`, hub).href;
  for (const path of [...pages, ...redirects.keys()]) {
    const response = await fetch(url(path));
    assert.equal(response.status, 200, url(path));
    assert.equal(response.url, url(redirects.get(path) ?? path));
    const nav = (await response.text()).match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, response.url);
    const links = [...nav.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)];
    assert.deepEqual(links.filter(([, , text]) => text === label).map(([, href]) => href), [workspace], response.url);
  }
  console.log(`${locale}: ${pages.length + redirects.size} routes passed`);
}
