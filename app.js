/* 資格ドリル: 問題は questions.json、記録は localStorage（キー KEY）。
   記録の形: {per:10, days:{日付:{試験id:{ids:[問題id], rv:[復習で出したid], ans:{問題id:選んだ番号}}}}, pool:{問題id:入った日付}, flag:{問題id:印を付けた日付}}
   教科書は textbook.json（問題idごとに論点1項目。夜間のファクトチェックが書き換える。手順は FACTCHECK.md） */
const KEY = 'shikaku-drill-v1';
const EX = { guide: { en: 'GUIDE INTERPRETER' }, travel: { en: 'TRAVEL BUSINESS' } };
const $m = document.getElementById('main');
let BANK, Q = {}, S, TB = {};

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { alert('記録を保存できませんでした（ブラウザの保存領域がいっぱいか、プライベートモードです）'); }
}
const exams = () => BANK.exams;
const exName = id => BANK.exams.find(e => e.id === id).name;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// その日のセットを作る。復習プール（前日以前に入ったもの）を古い順に優先、残りは未出題→出題が古い順
function makeSet(ex, d) {
  const n = S.per;
  const rv = Object.entries(S.pool).filter(([id, since]) => Q[id]?.exam === ex && since < d)
    .sort((a, b) => a[1] < b[1] ? -1 : 1).slice(0, n).map(([id]) => id);
  const last = {};
  for (const [day, o] of Object.entries(S.days)) for (const id of o[ex]?.ids || []) if (!last[id] || last[id] < day) last[id] = day;
  const rest = shuffle(BANK.questions.filter(q => q.exam === ex && !rv.includes(q.id)).map(q => q.id))
    .sort((a, b) => (last[a] || '') < (last[b] || '') ? -1 : (last[a] || '') > (last[b] || '') ? 1 : 0);
  return { ids: shuffle([...rv, ...rest.slice(0, n - rv.length)]), rv, ans: {} };
}
function day(d = today()) {
  const o = S.days[d] ||= {};
  for (const e of exams()) if (!o[e.id]) { o[e.id] = makeSet(e.id, d); save(); }
  return o;
}
function answer(ex, id, c) {
  const t = today(), set = day()[ex];
  if (id in set.ans) return;
  set.ans[id] = c;
  if (c !== Q[id].answer) S.pool[id] = t;            // 間違い→プールへ（翌日以降に出る）
  else if (S.pool[id] && S.pool[id] < t) delete S.pool[id]; // 復習で正解→卒業
  save();
}
function streak() {
  const did = d => Object.values(S.days[d] || {}).some(s => Object.keys(s.ans).length);
  const dt = new Date(); let n = 0;
  if (!did(today())) dt.setDate(dt.getDate() - 1);
  for (; ; dt.setDate(dt.getDate() - 1)) {
    const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    if (!did(k)) return n; n++;
  }
}
const setStat = s => { const a = Object.entries(s.ans); return { done: a.length, total: s.ids.length, ok: a.filter(([id, c]) => Q[id] && c === Q[id].answer).length, rv: s.rv.length }; };
const jpDate = d => { const [y, m, dd] = d.split('-').map(Number); const w = '日月火水木金土'[new Date(y, m - 1, dd).getDay()]; return `${m}月${dd}日（${w}）`; };

/* ---- 画面 ---- */
function vToday() {
  const o = day(), n = streak();
  $m.innerHTML = `<header class="hd"><div><h1 class="mincho">今日のドリル</h1><div class="date">${jpDate(today())}</div></div>
  <div class="streak">🔥 <b>${n}</b>日連続で勉強中</div></header>
  <div class="cards">${exams().map(e => {
    const st = setStat(o[e.id]), fin = st.done === st.total;
    return `<section class="card ${e.id}"><div class="en">${EX[e.id].en}</div><h2 class="mincho">${e.name}</h2>
    <div class="bar"><i style="width:${st.done / st.total * 100}%"></i></div>
    <div class="meta"><span class="n">${st.done}<small>/${st.total}問</small></span><span>うち復習 ${st.rv}問　正解 ${st.ok}問</span></div>
    ${fin ? `<a class="btn ghost" href="#/result/${e.id}">結果と解説を見直す</a>`
          : `<a class="btn" href="#/drill/${e.id}">${st.done ? '続きから解く' : 'はじめる'}</a>`}</section>`;
  }).join('')}</div>
  <p class="note">日付が変わると新しいセットになります。間違えた問題は翌日以降に「復習」として先に出ます。</p>`;
}
function vDrill(ex, showId) {
  const set = day()[ex];
  const id = showId || set.ids.find(i => !(i in set.ans));
  if (!id) return location.replace(`#/result/${ex}`);
  const q = Q[id], picked = set.ans[id], done = picked !== undefined, pos = set.ids.indexOf(id) + 1;
  const ok = picked === q.answer;
  const nextId = set.ids.find(i => !(i in set.ans));
  $m.innerHTML = `<div class="drill card-like ${ex}" style="--c:var(--${ex === 'guide' ? 'red' : 'grn'});--cbg:var(--${ex === 'guide' ? 'redbg' : 'grnbg'})">
  <div class="qtop"><a class="back" href="#/">← 戻る</a><div class="bar"><i style="width:${Object.keys(set.ans).length / set.ids.length * 100}%"></i></div><span class="cnt">${pos}/${set.ids.length}</span></div>
  <div class="qbox"><div class="tags"><span class="tag">${esc(exName(ex))}</span><span class="tag">${esc(q.subject)}</span>${set.rv.includes(id) ? '<span class="tag rv">復習</span>' : ''}</div>
  <p class="qtext">${esc(q.q)}</p>
  <div class="ch">${q.choices.map((c, i) => `<button data-c="${i}" ${done ? 'disabled' : ''} class="${done && i === q.answer ? 'ok' : done && i === picked ? 'ng' : ''}"><span>${'アイウエ'[i]}</span>${esc(c)}</button>`).join('')}</div>
  ${done ? `<div class="ex"><div class="jd ${ok ? 'ok' : 'ng'}">${ok ? '正解' : `不正解（正解は ${'アイウエ'[q.answer]}）`}</div><p>${esc(q.exp)}</p>${ok ? flagBtn(id) : '<p class="tbin">この論点は教科書に入りました</p>'}
    <div class="next">${nextId ? `<a class="btn" href="#/drill/${ex}">次の問題へ</a>` : `<a class="btn" href="#/result/${ex}">結果を見る</a>`}</div></div>` : ''}
  </div></div>`;
  const nx = $m.querySelector(`.next a[href="#/drill/${ex}"]`); // URLが同じなので hashchange が起きない→直接描画
  if (nx) nx.onclick = e => { e.preventDefault(); vDrill(ex); };
  if (!done) $m.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { answer(ex, id, +b.dataset.c); vDrill(ex, id); });
  scrollTo(0, 0);
}
const flagBtn = id => `<button class="flag ${S.flag[id] ? 'on' : ''}" data-flag="${id}">${S.flag[id] ? '★ 教科書に入れました' : '☆ 気になる（教科書に入れる）'}</button>`;
$m.addEventListener('click', e => {
  const b = e.target.closest('[data-flag]'); if (!b) return;
  const id = b.dataset.flag;
  if (S.flag[id]) delete S.flag[id]; else S.flag[id] = today();
  save(); b.outerHTML = flagBtn(id);
});
const itemHtml = (id, picked) => {
  const q = Q[id]; if (!q) return '';
  const ok = picked === q.answer;
  return `<div class="item"><div class="tags">${picked !== undefined ? `<span class="mark ${ok ? 'ok' : 'ng'}">${ok ? '○ 正解' : '× 不正解'}</span>` : ''}<span class="tag">${esc(q.subject)}</span></div>
  <p class="q">${esc(q.q)}</p>
  ${picked !== undefined && !ok ? `<p class="a ng">あなたの答え：${esc(q.choices[picked])}</p>` : ''}
  <p class="a">正解：<b>${esc(q.choices[q.answer])}</b></p><p class="e">${esc(q.exp)}</p>${flagBtn(id)}</div>`;
};
function vResult(ex) {
  const set = day()[ex], st = setStat(set);
  const c = ex === 'guide' ? 'red' : 'grn';
  $m.innerHTML = `<div class="drill" style="--c:var(--${c});--cbg:var(--${c}bg)"><div class="qtop"><a class="back" href="#/">← 今日のドリル</a></div>
  <h2 class="sec mincho">${esc(exName(ex))}　今日の結果</h2>
  <div class="sum"><div>正解<b>${st.ok}/${st.done}</b></div><div>うち復習<b>${st.rv}問</b></div><div>正答率<b>${st.done ? Math.round(st.ok / st.done * 100) : 0}%</b></div></div>
  ${st.done < st.total ? `<a class="btn" href="#/drill/${ex}" style="margin-bottom:20px">残り${st.total - st.done}問を解く</a>` : ''}
  ${set.ids.filter(id => id in set.ans).map(id => itemHtml(id, set.ans[id])).join('')}</div>`;
}
function vProgress() {
  const all = {}; // 問題id→[答えた回数, 正解回数]
  for (const o of Object.values(S.days)) for (const s of Object.values(o)) for (const [id, c] of Object.entries(s.ans)) {
    if (!Q[id]) continue; const r = all[id] ||= [0, 0]; r[0]++; if (c === Q[id].answer) r[1]++;
  }
  const agg = f => Object.entries(all).filter(([id]) => f(Q[id])).reduce((t, [, r]) => [t[0] + r[0], t[1] + r[1]], [0, 0]);
  const pct = ([n, k]) => n ? Math.round(k / n * 100) + '%' : '—';
  const row = (label, r, cls = '') => `<div class="r ${cls}"><span>${esc(label)}</span><span class="v">${pct(r)}　<small>${r[1]}/${r[0]}問</small></span><div class="bar"><i style="width:${r[0] ? r[1] / r[0] * 100 : 0}%"></i></div></div>`;
  const tot = agg(() => true), days = Object.keys(S.days).sort().reverse().filter(d => Object.values(S.days[d]).some(s => Object.keys(s.ans).length)).slice(0, 14);
  $m.innerHTML = `<header class="hd"><div><h1 class="mincho">進捗</h1></div></header>
  <div class="kpis"><div class="kpi"><small>連続日数</small><b>${streak()}</b>日</div><div class="kpi"><small>回答数</small><b>${tot[0]}</b>問</div><div class="kpi"><small>正答率</small><b>${pct(tot)}</b></div></div>
  <div class="two">${exams().map(e => `<div><h2 class="sec mincho">${e.name}</h2><div class="rows card ${e.id}">${row('全体', agg(q => q.exam === e.id), 'total')}${e.subjects.map(s => row(s.replace('産業・経済・政治及び文化に関する一般常識', '一般常識（産業・経済・政治・文化）').replace('及びこれに基づく命令', ''), agg(q => q.exam === e.id && q.subject === s))).join('')}</div></div>`).join('')}</div>
  <h2 class="sec mincho">直近の学習履歴</h2>
  ${days.length ? `<table class="hist"><tr><th>日付</th>${exams().map(e => `<th>${e.id === 'guide' ? '通訳案内士' : '旅行業務'}</th>`).join('')}</tr>
  ${days.map(d => `<tr><td>${jpDate(d)}</td>${exams().map(e => { const s = S.days[d][e.id]; if (!s) return '<td>—</td>'; const st = setStat(s); return `<td>${st.done ? `${st.ok}/${st.done}` : '—'}</td>`; }).join('')}</tr>`).join('')}</table>
  <p class="note">数字は「正解数/回答数」です。</p>` : '<div class="empty">まだ記録がありません。今日のドリルから始めましょう。</div>'}`;
}
function vReview() {
  const ids = Object.entries(S.pool).filter(([id]) => Q[id]).sort((a, b) => a[1] < b[1] ? -1 : 1);
  $m.innerHTML = `<header class="hd"><div><h1 class="mincho">復習リスト</h1><div class="date">間違えた問題 ${ids.length}問。翌日以降のドリルで先に出て、正解すると外れます。</div></div></header>
  ${ids.length ? `<div class="two">${exams().map(e => { const l = ids.filter(([id]) => Q[id].exam === e.id);
    return `<div class="card-like" style="--c:var(--${e.id === 'guide' ? 'red' : 'grn'});--cbg:var(--${e.id === 'guide' ? 'redbg' : 'grnbg'})"><h2 class="sec mincho">${e.name}　${l.length}問</h2>
    ${l.length ? l.map(([id, since]) => itemHtml(id).replace('<div class="tags">', `<div class="tags"><span class="tag">${jpDate(since)}に間違い</span>`)).join('') : '<div class="empty">ありません</div>'}</div>`; }).join('')}</div>`
    : '<div class="empty">復習する問題はありません。</div>'}`;
}
// 教科書: 一度でも間違えた問題＋気になる印の問題の論点を、資格→科目の順に並べる
function vBook() {
  const ng = {};
  for (const d of Object.keys(S.days).sort()) for (const s of Object.values(S.days[d])) for (const [id, c] of Object.entries(s.ans))
    if (Q[id] && c !== Q[id].answer && !ng[id]) ng[id] = d;
  const ids = [...new Set([...Object.keys(ng), ...Object.keys(S.flag)])].filter(id => Q[id]);
  const md = d => { const [, m, dd] = d.split('-').map(Number); return `${m}月${dd}日`; };
  const art = id => {
    const q = Q[id], t = TB[id] || { title: q.subject, body: q.exp, sources: [] };
    const last = (t.history || []).slice(-1)[0];
    return `<article class="tbk"><div class="tags">${ng[id] ? `<span class="tag">${md(ng[id])}に間違えた</span>` : ''}${S.flag[id] ? '<span class="tag">気になる</span>' : ''}</div>
    <h3 class="mincho">${esc(t.title)}</h3>${t.body.split(/\n\n+/).map(p => `<p>${esc(p)}</p>`).join('')}
    ${t.sources?.length ? `<ul class="src">${t.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul>` : ''}
    <div class="ck">${t.checked ? `${md(t.checked)}にWebで確認済み` : 'Webでの確認待ち'}${last ? `　/ ${md(last.date)}に修正` : ''}</div>
    <details><summary>元の問題を見る</summary><p class="q">${esc(q.q)}</p><p class="a">正解：<b>${esc(q.choices[q.answer])}</b></p></details></article>`;
  };
  $m.innerHTML = `<header class="hd"><div><h1 class="mincho">教科書</h1><div class="date">間違えた問題と「気になる」を付けた問題の論点が、科目ごとにたまります。内容は毎日Webで確認しています。</div></div></header>
  ${ids.length ? `<div class="two">${exams().map(e => { const l = ids.filter(id => Q[id].exam === e.id);
    return `<div class="card-like" style="--c:var(--${e.id === 'guide' ? 'red' : 'grn'});--cbg:var(--${e.id === 'guide' ? 'redbg' : 'grnbg'})"><h2 class="sec mincho">${e.name}　${l.length}項目</h2>
    ${l.length ? e.subjects.map(s => { const m = l.filter(id => Q[id].subject === s).sort();
      return m.length ? `<h3 class="subj">${esc(s)}</h3>${m.map(art).join('')}` : ''; }).join('') : '<div class="empty">まだありません</div>'}</div>`; }).join('')}</div>`
    : '<div class="empty">まだ項目がありません。ドリルで間違えた問題や、「気になる」を押した問題がここにまとまります。</div>'}`;
}
function vSettings() {
  const cnt = ex => BANK.questions.filter(q => q.exam === ex).length;
  $m.innerHTML = `<header class="hd"><div><h1 class="mincho">設定</h1></div></header>
  <div class="set"><h3>1日の問題数（1資格あたり）</h3><p>今日まだ1問も解いていない資格は、すぐに新しい数で出し直します。</p>
  <div class="seg">${[5, 10, 15, 20].map(n => `<button data-n="${n}" class="${S.per === n ? 'on' : ''}">${n}問</button>`).join('')}</div></div>
  <p class="note">問題数：${exams().map(e => `${e.name} ${cnt(e.id)}問`).join('／')}<br>記録はこの端末のブラウザに保存されます。別の端末やブラウザとは共有されません。</p>`;
  $m.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
    S.per = +b.dataset.n; const o = S.days[today()];
    if (o) for (const e of exams()) if (o[e.id] && !Object.keys(o[e.id].ans).length) delete o[e.id];
    save(); vSettings();
  });
}

function route() {
  const [, a, b] = location.hash.split('/');
  const tab = { progress: 'progress', review: 'review', book: 'book', settings: 'settings' }[a] || 'today';
  document.querySelectorAll('.tb a').forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
  if (a === 'drill' && Q && b in EX) vDrill(b);
  else if (a === 'result' && b in EX) vResult(b);
  else if (a === 'progress') vProgress();
  else if (a === 'review') vReview();
  else if (a === 'book') vBook();
  else if (a === 'settings') vSettings();
  else vToday();
  if (a !== 'drill') scrollTo(0, 0);
}
const v = Date.now().toString().slice(0, 7);
Promise.all([fetch('questions.json?v=' + v).then(r => r.json()), fetch('textbook.json?v=' + v).then(r => r.json()).catch(() => ({ items: {} }))]).then(([b, t]) => {
  BANK = b; for (const q of b.questions) Q[q.id] = q; TB = t.items || {};
  S = Object.assign({ per: 10, days: {}, pool: {}, flag: {} }, load());
  addEventListener('hashchange', route); route();
}).catch(() => { $m.innerHTML = '<div class="empty">問題を読み込めませんでした。通信を確認して再読み込みしてください。</div>'; });
