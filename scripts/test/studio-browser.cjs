// Run against a production build with Chromium installed:
// npm exec --package=playwright -- sh -c 'NODE_PATH="$(npm root -g):$(dirname $(which playwright))/.." node scripts/test/studio-browser.cjs'
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://localhost:3000';
const shots = process.env.SHOTS;

async function check(browser, locale) {
  const p = await browser.newPage({ reducedMotion: 'reduce' });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const labels = require('../../messages/' + locale + '.json');
  const studio = p.locator('#studio');
  const button = (key) => studio.getByRole('button', { name: labels['studioCase.' + key], exact: true });
  const select = studio.locator('select');
  const rows = studio.locator('button:has(> b):has(> span):not(:has(i))');
  const current = studio.locator('aside h2');
  const tab = async (key) => {
    await button(key).press('Enter');
    assert.equal(await button(key).getAttribute('aria-pressed'), 'true');
  };
  const capture = async (name) => {
    if (shots && locale === 'ko')
      await studio.screenshot({
        style: '.site-head { position: static !important }',
        path: shots + '/' + name + '.png',
      });
  };
  for (const scenario of ['manufacturing', 'supply-chain', 'royalties']) {
    await p.goto(base + '/' + locale + '/cases?case=' + scenario + '#studio');
    await studio.locator('nav a[aria-current][href*="' + scenario + '"]').waitFor();
    assert.equal(await button('dashboard').getAttribute('aria-pressed'), 'true');
    assert.equal(await rows.count(), 3);
    if (scenario === 'manufacturing') {
      assert.equal(await studio.locator('svg circle').count(), 8);
      await select.press('End');
      await studio.getByRole('status').waitFor();
      await button('showAll').press('Enter');
      assert.equal(await rows.count(), 2);
      await button('reset').press('Enter');
      assert.equal(await select.inputValue(), '');
      assert.equal(await rows.count(), 3);
    }
    if (scenario === 'supply-chain') assert.equal(await studio.locator('button i').count(), 5);
    if (scenario === 'royalties') {
      await rows.nth(1).press('Enter');
      assert.ok((await studio.locator('aside').innerText()).includes(labels['studioCase.royalties.third']));
      await rows.last().press('Enter');
      if (p.viewportSize().width <= 800) await studio.locator('aside:focus').waitFor();
      assert.equal(await studio.locator('i').count(), 3);
      assert.ok((await studio.locator('aside').innerText()).includes(labels['studioCase.royalties.third']));
    }
    for (const theme of ['light', 'dark']) {
      await p.emulateMedia({ colorScheme: theme });
      for (const width of [1440, 768, 390, 320]) {
        await p.setViewportSize({ width, height: 960 });
        for (const view of ['dashboard', 'graph', 'table']) {
          await tab(view);
          assert.ok(
            await studio.evaluate(
              (s) => s.scrollWidth <= s.clientWidth + 1 && s.getBoundingClientRect().right <= innerWidth,
            ),
            [locale, scenario, theme, width, view].join(' '),
          );
          if ([390, 1440].includes(width)) await capture([scenario, theme, width, view].join('-'));
        }
      }
    }
    await select.selectOption({ index: 1 });
    await button('showAll').press('Enter');
    await rows.last().press('Enter');
    if (p.viewportSize().width <= 800) await studio.locator('aside:focus').waitFor();
    const id = await current.innerText(),
      group = await select.inputValue();
    for (const view of ['graph', 'dashboard', 'table']) {
      await tab(view);
      assert.equal(await current.innerText(), id);
      assert.equal(await select.inputValue(), group);
      assert.ok(await button('only').isVisible());
    }
    await button('reset').press('Enter');
    await tab('graph');
    if (scenario === 'supply-chain') {
      await studio.getByRole('button', { name: /O-201/ }).press('Enter');
      assert.equal(await current.innerText(), 'O-201');
      await tab('table');
      assert.equal(await rows.count(), 5);
    }
    await studio.locator('summary').press('Enter');
    assert.ok(await studio.locator('details p').isVisible());
    await studio.locator('a[href*="contact"]').press('Enter');
    assert.equal(await p.locator('select[name=case]').inputValue(), scenario);
    assert.equal(new URL(p.url()).pathname, '/' + locale + '/contact');
  }
  await p.goto(base + '/' + locale);
  for (const id of ['manufacturing', 'supply-chain', 'royalties'])
    assert.ok((await p.locator('a[href="/' + locale + '/cases?case=' + id + '#studio"]').count()) > 0);
  await p.goto(base + '/' + locale + '/cases?case=bad&q=x&q=y&page=-1');
  assert.equal(await current.innerText(), 'P-101');
  await studio.locator('nav a[href*="royalties"]').press('Enter');
  await studio.locator('nav a[aria-current][href*="royalties"]').waitFor();
  await p.locator('#reported input[type=search]').fill('example');
  await p.locator('#reported button[type=submit]').press('Enter');
  await p.waitForURL(/case=royalties.*q=example/);
  assert.equal(await current.innerText(), 'L-301');
  assert.equal(await p.locator('.demo-cards li').count(), 8);
  assert.ok(await p.locator('#examples').isVisible());
  assert.deepEqual(errors, []);
  await p.close();
  console.log(locale, 'passed');
}
(async () => {
  const browser = await chromium.launch();
  try {
    await Promise.all(['ko', 'en', 'ja', 'zh-Hans'].map((locale) => check(browser, locale)));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
