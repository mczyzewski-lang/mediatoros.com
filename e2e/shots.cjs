// Screenshot helper: node e2e/shots.cjs <name> <width> <height> <hash> [fullPage]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [name, w, h, hash, full] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('file://' + path.resolve(__dirname, '../dist/MediatorOS.html') + '#' + hash);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(__dirname, 'shots', name + '.png'), fullPage: full === '1' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(name, 'overflowX:', overflow, 'errors:', errors);
  await browser.close();
})();
