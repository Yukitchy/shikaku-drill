// 使い方: python3 -m http.server 8790 を起動して NODE_PATH=~/.cache/pw-shikaku/node_modules node tools/check.js [URL]
// iPhone(WebKit)・Android幅・PCで: 今日→1問答える→解説→10問解き切る→結果→翌日にずらして復習が出るか→進捗→復習→設定
const { webkit, chromium, devices } = require('playwright');
const U = process.argv[2] || 'http://localhost:8790/';
(async () => {
  let fail = 0;
  const runs = [[webkit, devices['iPhone 13'], 'iphone'], [chromium, { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'android'], [chromium, { viewport: { width: 1280, height: 860 } }, 'pc']];
  for (const [eng, dev, tag] of runs) {
    const b = await eng.launch(), pg = await b.newPage(dev), errs = [];
    pg.on('pageerror', e => errs.push(String(e)));
    const S = n => pg.screenshot({ path: `shots/${tag}-${n}.png` });
    await pg.goto(U, { waitUntil: 'networkidle' }); await pg.evaluate(() => localStorage.clear()); await pg.reload({ waitUntil: 'networkidle' }); await pg.waitForTimeout(600); await S('0-today');
    const r = {};
    r.cards = await pg.locator('.card').count() === 2;
    await pg.click('.card.guide .btn'); await pg.waitForTimeout(200); await S('1-q');
    // 毎回アを選ぶ（正解位置はばらしてあるので数問は外れる）
    for (let i = 0; i < 10; i++) {
      await pg.locator('.ch button').first().click();
      if (i === 0) { await pg.waitForTimeout(200); await S('2-answered'); r.exp = await pg.locator('.ex p:not(.tbin)').count() === 1; }
      const nx = pg.locator('.next .btn'); await nx.click(); await pg.waitForTimeout(80);
    }
    await pg.waitForTimeout(300); await S('3-result'); r.result = (await pg.locator('.item').count()) === 10;
    await pg.goto(U + '#/'); await pg.waitForTimeout(300); await S('4-today-after');
    r.btnReview = (await pg.locator('.card.guide .btn').innerText()).includes('結果と解説を見直す');
    const pool = await pg.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('shikaku-drill-v1')).pool).length);
    r.pool = pool > 0;
    // 翌日へ: 記録の日付を1日前にずらしてリロード
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('shikaku-drill-v1')); const d = new Date(); d.setDate(d.getDate() - 1); const y = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; const t = Object.keys(s.days)[0]; s.days = { [y]: s.days[t] }; for (const k in s.pool) s.pool[k] = y; localStorage.setItem('shikaku-drill-v1', JSON.stringify(s)); });
    await pg.reload({ waitUntil: 'networkidle' }); await pg.waitForTimeout(400); await S('5-nextday');
    const rv = await pg.evaluate(() => JSON.parse(localStorage.getItem('shikaku-drill-v1')));
    const tday = Object.keys(rv.days).sort().pop();
    r.reviewFirst = rv.days[tday].guide.rv.length === Math.min(pool, 10);
    r.streak = (await pg.locator('.streak').innerText()).includes('1日連続');
    for (const [h, n] of [['#/progress', '6-progress'], ['#/review', '7-review'], ['#/book', '9-book'], ['#/settings', '8-settings']]) { await pg.goto(U + h); await pg.waitForTimeout(300); await S(n); await pg.screenshot({ path: `shots/${tag}-${n}-full.png`, fullPage: true }); if (h === '#/book') r.book = (await pg.locator('.tbk').count()) > 0 && (await pg.locator('.tbk h3').first().innerText()).length > 0; }
    r.overflow = await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    r.noErr = errs.length === 0;
    const bad = Object.entries(r).filter(([, v]) => !v).map(([k]) => k);
    console.log(tag, bad.length ? 'NG ' + bad.join(',') : 'OK', errs.join(' | '));
    if (bad.length) fail = 1;
    await b.close();
  }
  process.exit(fail);
})();
