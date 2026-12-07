// NODE_PATH=~/.cache/pw-shikaku/node_modules node tools/og.js  → og-l2w3-20261207.png
const { chromium } = require('playwright'), path = require('path');
(async () => { const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await pg.goto('file://' + path.resolve('tools/og.html'), { waitUntil: 'networkidle' }); await pg.waitForTimeout(800);
  await pg.screenshot({ path: 'og-l2w3-20261207.png' }); await b.close(); })();
