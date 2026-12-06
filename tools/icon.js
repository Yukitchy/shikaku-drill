// 使い方: NODE_PATH=~/.dev-browser/node_modules node tools/icon.js   （ファビコン生成）
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 180, height: 180 } });
  await pg.goto('file://' + path.resolve('tools/icon.html'), { waitUntil: 'networkidle' }); await pg.waitForTimeout(800);
  await pg.screenshot({ path: 'img/touch-180.png' });
  await pg.setViewportSize({ width: 32, height: 32 });
  await pg.goto('data:text/html,<body style="margin:0"><img src="file://' + path.resolve('img/touch-180.png') + '" width=32 height=32>');
  await pg.screenshot({ path: 'img/fav-32.png' }); await b.close();
})();
