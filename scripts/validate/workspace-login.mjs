// npm start 실행 후 node scripts/validate/workspace-login.mjs [허브 주소]
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const hub = new URL(process.argv[2] || 'http://localhost:3000');
const workspace = process.env.NEXT_PUBLIC_WORKSPACE_URL || 'https://workspace.axioth.com/';
const labels = { en: 'Login', ko: '로그인', ja: 'ログイン', 'zh-Hans': '登录' };
const pages = ['', 'ontologies', 'compare', 'cases', 'learn', 'map', 'mcp',
  'make', 'make/flow', 'make/from-data', 'make/questions', 'make/board', 'make/check'];
const redirects = new Map([
  ['lab/questions', 'make/questions'],
  ['lab?load=prov-o&tab=query', 'make/check?load=prov-o&tab=query'],
  ['lab/from-data', 'make/from-data'],
  ['questions', 'make/questions'],
]);

for (const [locale, label] of Object.entries(labels)) {
  const messages = JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url), 'utf8'));
  const url = (path) => new URL(path ? `/${locale}/${path}` : `/${locale}`, hub).href;
  for (const path of [...pages, ...redirects.keys()]) {
    const response = await fetch(url(path));
    assert.equal(response.status, 200, url(path));
    assert.equal(response.url, url(redirects.get(path) ?? path));
    const html = await response.text();
    if (path.startsWith('make/') || path === 'mcp') {
      assert.doesNotMatch(html, /class="[^"]*\b(make-tabs|fw-steps)\b/, response.url);
      assert.match(html, /class="wrap tool-page tp-/, response.url);
    }
    if (path === 'make/flow') assert.match(html, /class="flow-stage"/, response.url);
    if (path === 'mcp') assert.match(html, /class="tool-selector"/, response.url);
    const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1];
    assert.ok(header, response.url);
    const nav = header.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, response.url);
    const menus = [...nav.matchAll(/<button\b[^>]*>([^<]+)/g)].map(([, text]) => text);
    assert.deepEqual(menus, [messages['nav.ontologies'], messages['toolbox.nav'], messages['nav.learnMenu']], response.url);
    const paths = [...nav.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href);
    assert.deepEqual(paths, ['cases', 'map'].map((path) => new URL(url(path)).pathname), response.url);

    if (path === 'make') {
      const tools = [...html.matchAll(/<a class="tool-action"[^>]*href="([^"]+)"/g)].map(([, href]) => href);
      assert.deepEqual(tools, ['make/flow', 'make/questions', 'make/from-data', 'make/board', 'mcp',
        'make/check', 'make/check?tab=query', 'make/check?tab=sparql', 'make/check?tab=convert', 'make/check?local=1']
        .map(dest => '/' + locale + '/' + dest), response.url);
    }
    const links = [...header.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].filter(([, , text]) => text === label || text === 'Workspace');
    assert.equal(links.length, 1, response.url);
    const attrs = links[0][1];
    assert.equal(attrs.match(/href="([^"]+)"/)?.[1], workspace, response.url);
    assert.match(attrs, /rel="noreferrer"/, response.url);
    const footer = html.match(/<footer class="site-foot"[^>]*>([\s\S]*?)<\/footer>/)?.[1];
    assert.ok(footer?.includes(`href="/${locale}/mcp"`), response.url);
  }
  console.log(`${locale}: ${pages.length + redirects.size} routes passed`);
}
