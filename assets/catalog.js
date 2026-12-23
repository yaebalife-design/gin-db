// 一覧（find.html）と銘柄ページ（gin/*.html）の動き
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;

  /* ついてくる検索欄は、上のメニューの高さのすぐ下に止める */
  function headH() {
    var h = $('.site-header');
    if (h) document.body.style.setProperty('--hh', h.offsetHeight + 'px');
  }
  headH();
  addEventListener('resize', headH);
  if (window.ResizeObserver && $('.site-header')) new ResizeObserver(headH).observe($('.site-header'));

  /* 銘柄ページの「さがす」は、一覧から来たときは「戻る」と同じにする（絞り込みと位置が残る） */
  var back = $('.n-back a');
  if (back) back.addEventListener('click', function (e) {
    var r = document.referrer;
    if (e.ctrlKey || e.metaKey || e.shiftKey || history.length < 2 || r.indexOf(location.origin + '/') !== 0) return;
    if (!/\/find(\.html)?$/.test(r.split(/[?#]/)[0])) return;
    e.preventDefault();
    history.back();
  });

  /* 横並びの左右ボタンは、続きがある方向だけ出す */
  function arrows() {
    $$('.n-rw').forEach(function (w) {
      var l = w.firstElementChild;
      w.classList.toggle('hasl', l.scrollLeft > 8);
      w.classList.toggle('hasr', l.scrollLeft + l.clientWidth < l.scrollWidth - 8);
    });
  }
  $$('.n-rail').forEach(function (l) { l.addEventListener('scroll', arrows, { passive: true }); });
  $$('.n-ar').forEach(function (b) {
    b.addEventListener('click', function () {
      var l = b.parentNode.firstElementChild;
      l.scrollBy({ left: b.dataset.ar * l.clientWidth * 0.85, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    });
  });
  addEventListener('resize', arrows);
  arrows();

  var grid = $('#n-grid');
  if (!grid) return;

  /* ------------------------------------------------------------ 一覧 */
  var GROUPS = ['bots', 'price', 'abv', 'award', 'extra', 'region'];
  var SORTS = ['default', 'price-asc', 'price-desc', 'abv-desc', 'abv-asc'];
  var STEP = 24;
  var fs = $('#n-fs'), q = $('#n-q'), clr = $('#n-clear'), sort = $('#n-sort'), res = $('#n-res'), acts = $('#n-acts'),
    more = $('#n-more'), none = $('#n-none'), dl = $('#n-dl'), fopen = $('#n-fopen'), fn = $('#n-fn'), go = $('#n-go'),
    tabs = $$('.n-seg button'), chips = $$('.n-chip[data-g]', fs);

  function fresh() {
    var f = { q: '', sort: 'default', tab: 'brand', n: STEP };
    GROUPS.forEach(function (g) { f[g] = []; });
    return f;
  }
  var F = fresh();

  /* 表記のゆれをそろえる（ひらがな・カタカナ・全角半角、「東京都」に「京都」が当たらないように） */
  var SAME = [['柚子', 'ゆず'], ['山椒', 'さんしょう'], ['桜', 'さくら'], ['檜', 'ひのき'], ['杉', 'すぎ'], ['生姜', 'しょうが', 'じんじゃー'],
    ['黒文字', 'くろもじ'], ['紫蘇', 'しそ'], ['檸檬', 'れもん'], ['蜜柑', 'みかん'], ['柑橘', 'かんきつ']];
  function norm(s) {
    return s.normalize('NFKC').toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); })
      .replace(/蒸留/g, '蒸溜').replace(/東京都/g, '東京').replace(/\s+/g, ' ').trim();
  }
  function hay(el, plus) {
    var x = norm(el.textContent + ' ' + (el.dataset.k || '') + ' ' + (plus || ''));
    SAME.forEach(function (l) { if (l.some(function (w) { return x.indexOf(w) >= 0; })) x += ' ' + l.join(' '); });
    return x;
  }
  /* 絞り込みのボタンと、検索の本数をそろえる（ほうじ茶は「緑茶など」、すだちは「柑橘」に入る）*/
  var KIND = { gyokuro: '緑茶 お茶', lemon: '柑橘', ginger: '生姜', yuzu: '柚子', sansho: '山椒', sakura: '桜', kuromoji: '黒文字', shiso: '紫蘇', haskap: 'ベリー', juniper: 'ジュニパー' };
  var label = {};
  chips.forEach(function (c) { label[c.dataset.g + ':' + c.dataset.v] = c.firstChild.textContent; });

  var B = $$('.n-card', grid).map(function (el, i) {
    var d = el.dataset;
    return {
      el: el, i: i, bots: (d.b || '').split(' '), price: (d.p || '').split(' '), abv: d.a, region: d.r, award: d.w,
      extra: (d.x || '').split(' '), yen: +d.sp || 0, pct: +d.sa || 0, dist: d.d,
      x: hay(el, label['region:' + d.r] + ' ' + (d.b || '').split(' ').map(function (k) { return KIND[k] || ''; }).join(' ')),
      caps: d.l ? d.l.split('|').map(function (s) { var t = s.split(':'); return [t[0], +t[1], t[2]]; }) : null,
      pr: el.querySelector('.n-pr'), pr2: el.querySelector('.n-pr2')
    };
  });
  B.forEach(function (b) { if (b.caps) { b.h1 = b.pr.innerHTML; b.h2 = b.pr2.innerHTML; } });
  var D = $$('li', dl).map(function (el) { return { el: el, id: el.dataset.d, n: +el.dataset.n, x: hay(el), c: $('.n-dn', el) }; });

  function has(b, g, v) {
    if (g === 'award') return v === 'any' ? b.award !== 'n' : v === 'gold' ? (b.award === 'gold' || b.award === 'worlds_best') : b.award === v;
    return Array.isArray(b[g]) ? b[g].indexOf(v) >= 0 : b[g] === v;
  }
  function words() { return norm(F.q).split(' ').filter(Boolean); }
  function match(b, ws, skip) {
    return ws.every(function (w) { return b.x.indexOf(w) >= 0; }) && GROUPS.every(function (g) {
      return g === skip || !F[g].length || F[g].some(function (v) { return has(b, g, v); });
    });
  }
  function nact() { return GROUPS.reduce(function (n, g) { return n + F[g].length; }, 0); }

  var by = {
    'price-asc': function (a, b) { return (a.yen || 1e9) - (b.yen || 1e9) || a.i - b.i; },
    'price-desc': function (a, b) { return b.yen - a.yen || a.i - b.i; },
    'abv-desc': function (a, b) { return b.pct - a.pct || a.i - b.i; },
    'abv-asc': function (a, b) { return (a.pct || 999) - (b.pct || 999) || a.i - b.i; },
    'default': function (a, b) { return a.i - b.i; }
  };
  var order = 'default';

  /* 容量ごとに価格がある銘柄は、絞り込んだ価格帯に入る容量の値段を大きく出す */
  function band(v) { return v < 3000 ? 'p1' : v < 5000 ? 'p2' : v < 8000 ? 'p3' : 'p4'; }
  function tax(t) { return t ? '<em>' + t + '</em>' : ''; }
  function showPrice(b) {
    if (!b.caps) return;
    var p = F.price, c = null;
    if (p.length && p.indexOf(band(b.caps[0][1])) < 0) c = b.caps.filter(function (x) { return p.indexOf(band(x[1])) >= 0; })[0];
    if (!c) { b.pr.innerHTML = b.h1; b.pr2.innerHTML = b.h2; return; }
    b.pr.innerHTML = '<em>' + c[0] + 'ml</em>¥' + c[1].toLocaleString() + tax(c[2]);
    b.pr2.innerHTML = b.caps.filter(function (x) { return x !== c; }).map(function (x) {
      return '<span>' + (x[0] ? x[0] + 'ml ' : '') + '¥' + x[1].toLocaleString() + (x[2] === '税別' ? ' 税別' : '') + '</span>';
    }).join(' ');
  }

  function act(text, fnc) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'n-act';
    b.setAttribute('aria-label', text + 'の条件を外す');
    b.textContent = text;
    b.insertAdjacentHTML('beforeend', $('#n-x').innerHTML);
    b.addEventListener('click', function () { fnc(); F.n = STEP; draw(); ($('button', acts) || q).focus({ preventScroll: true }); });
    acts.appendChild(b);
  }

  function draw() {
    var ws = words(), isB = F.tab === 'brand', hit = B.filter(function (b) { return match(b, ws); });
    if (order !== F.sort) {
      var f = document.createDocumentFragment();
      B.slice().sort(by[F.sort]).forEach(function (b) { f.appendChild(b.el); });
      grid.appendChild(f);
      order = F.sort;
    }
    hit.sort(by[F.sort]);
    var on = {};
    hit.slice(0, F.n).forEach(function (b) { on[b.i] = 1; });
    B.forEach(function (b) { b.el.classList.toggle('n-hide', !on[b.i]); showPrice(b); });
    grid.classList.remove('n-fold');
    grid.classList.toggle('n-furu', F.extra.indexOf('furu') >= 0);

    /* 蒸溜所は、条件に合う銘柄がある蔵か、名前・市町村が検索語に合う蔵を出す */
    var cnt = {}, nd = 0, any = nact() || ws.length;
    hit.forEach(function (b) { cnt[b.dist] = (cnt[b.dist] || 0) + 1; });
    D.forEach(function (d) {
      var m = cnt[d.id] || 0;
      d.el.classList.toggle('n-hide', !m);
      if (m) nd++;
      d.c.textContent = any && m < d.n ? d.n + '銘柄のうち' + m + '銘柄' : d.n + '銘柄';
    });

    tabs.forEach(function (t) {
      var s = t.dataset.tab === F.tab;
      t.setAttribute('aria-selected', s);
      t.tabIndex = s ? 0 : -1;
    });
    $('#n-pb').hidden = !isB;
    $('#n-pd').hidden = isB;
    sort.hidden = !isB;
    chips.forEach(function (c) {
      var g = c.dataset.g, v = c.dataset.v, s = F[g].indexOf(v) >= 0,
        n = B.filter(function (b) { return has(b, g, v) && match(b, ws, g); }).length;
      c.setAttribute('aria-pressed', s);
      c.lastElementChild.textContent = n;
      c.disabled = !n && !s;
    });
    var na = nact(), num = isB ? hit.length : nd, unit = isB ? '本' : '蒸溜所';
    fn.textContent = na || '';
    fn.hidden = !na;
    clr.hidden = !F.q;
    $('strong', res).textContent = num;
    $('#n-unit').textContent = ' ' + unit;
    go.textContent = num ? num + unit + 'を見る' : '合う銘柄がありません';
    acts.textContent = '';
    GROUPS.forEach(function (g) {
      F[g].forEach(function (v) { act(label[g + ':' + v] || v, function () { F[g].splice(F[g].indexOf(v), 1); }); });
    });
    if (F.q) act('「' + F.q + '」', function () { F.q = q.value = ''; });
    $('#n-reset').hidden = na + (F.q ? 1 : 0) < 2;
    none.hidden = !!hit.length;
    $('#n-n1').hidden = !na && !!F.q;
    $('#n-n2').hidden = !(!na && F.q);
    more.hidden = !(isB && hit.length > F.n);
    $('span', more).textContent = hit.length + '本中 ' + F.n + '本を表示';
    writeHash();
  }

  /* 条件はURLの #… に出す（共有・ブックマーク・戻るで元に戻る） */
  function hash() {
    var p = [];
    if (F.tab !== 'brand') p.push('tab=' + F.tab);
    if (F.q) p.push('q=' + encodeURIComponent(F.q));
    GROUPS.forEach(function (g) { if (F[g].length) p.push(g + '=' + F[g].join(',')); });
    if (F.sort !== 'default') p.push('sort=' + F.sort);
    return p.length ? '#' + p.join('&') : '';
  }
  function writeHash() {
    var h = hash();
    if (h !== location.hash || location.search) history.replaceState(history.state, '', location.pathname + h);
  }
  function readHash() {
    /* トップの検索窓は ?q=…、ほかのページからのリンクは #… で来る */
    var qs = new URLSearchParams(location.search).get('q'), f = fresh();
    if (qs) f.q = qs.trim();
    location.hash.slice(1).split('&').forEach(function (kv) {
      var i = kv.indexOf('='), k = kv.slice(0, i), v = kv.slice(i + 1);
      if (i < 0) return;
      try { v = decodeURIComponent(v); } catch (e) { return; }
      if (k === 'q') f.q = v;
      else if (k === 'tab' && v === 'distillery') f.tab = v;
      else if (k === 'sort' && SORTS.indexOf(v) >= 0) f.sort = v;
      else if (GROUPS.indexOf(k) >= 0) f[k] = v.split(',').filter(function (x) { return label[k + ':' + x]; });
    });
    F = f;
    q.value = F.q;
    sort.value = F.sort;
  }

  /* 絞り込みの板（スマホ）。端末の「戻る」でも閉じる */
  var was = '', off = [], pushed = false;
  function isOpen() { return root.classList.contains('n-open'); }
  function openS() {
    was = hash();
    root.classList.add('n-open');
    fs.setAttribute('role', 'dialog');
    fs.setAttribute('aria-modal', 'true');
    for (var e = fs; e !== document.body; e = e.parentNode) {
      Array.prototype.forEach.call(e.parentNode.children, function (s) {
        if (s !== e && !s.inert && !s.classList.contains('n-fsbg') && s.tagName !== 'SCRIPT') { s.inert = true; off.push(s); }
      });
    }
    history.pushState({ sheet: 1 }, '', location.href);
    pushed = true;
    $('button', fs).focus();
  }
  function shut() {
    if (!isOpen()) return false;
    root.classList.remove('n-open');
    fs.removeAttribute('role');
    fs.removeAttribute('aria-modal');
    off.forEach(function (s) { s.inert = false; });
    off = [];
    fopen.focus({ preventScroll: true });
    if (was !== hash()) res.scrollIntoView({ behavior: 'instant', block: 'start' });
    return true;
  }
  function closeS() {
    if (!shut()) return;
    if (pushed) history.back(); else writeHash();
  }
  addEventListener('popstate', function () {
    if (!pushed) return;
    pushed = false;
    shut();
    writeHash();
  });

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var a = F[c.dataset.g], i = a.indexOf(c.dataset.v);
      if (i < 0) { if (c.dataset.g === 'award') a.length = 0; a.push(c.dataset.v); } else a.splice(i, 1);
      F.n = STEP;
      draw();
    });
  });
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { F.tab = t.dataset.tab; draw(); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var n = tabs[1 - i];
      F.tab = n.dataset.tab;
      draw();
      n.focus();
    });
  });
  var timer;
  q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { F.q = q.value.trim(); F.n = STEP; draw(); }, 120); });
  q.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') q.blur();
    if (e.key === 'Escape') { F.q = q.value = ''; draw(); }
  });
  clr.addEventListener('click', function () { F.q = q.value = ''; F.n = STEP; draw(); q.focus(); });
  sort.addEventListener('change', function () { F.sort = sort.value; F.n = STEP; draw(); });
  $('button', more).addEventListener('click', function () {
    var i = F.n;
    F.n += STEP;
    draw();
    var c = $$('.n-card:not(.n-hide) a', grid)[i];
    if (c) c.focus({ preventScroll: true });
  });
  $$('[data-reset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = F.tab;
      F = fresh();
      F.tab = t;
      q.value = '';
      sort.value = 'default';
      draw();
      if (!isOpen()) q.focus({ preventScroll: true });
    });
  });
  $$('[data-pick]').forEach(function (b) {
    b.addEventListener('click', function () {
      F = fresh();
      F.bots = [b.dataset.pick];
      q.value = '';
      sort.value = 'default';
      draw();
      res.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  });
  fopen.addEventListener('click', openS);
  $$('[data-close]').forEach(function (b) { b.addEventListener('click', closeS); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) closeS(); });
  matchMedia('(min-width:940px)').addEventListener('change', function (e) { if (e.matches) closeS(); });
  addEventListener('hashchange', function () { if (location.hash !== hash()) { readHash(); draw(); scrollTo(0, 0); } });

  /* 銘柄ページから戻ったとき、開いていた本数と位置に戻す */
  addEventListener('pagehide', function () {
    try { history.replaceState(Object.assign({}, history.state, { n: F.n, y: scrollY }), ''); } catch (e) { /* 何もしない */ }
  });
  readHash();
  var st = history.state;
  if (st && st.n) F.n = st.n;
  draw();
  try { history.scrollRestoration = 'manual'; } catch (e) { /* 何もしない */ }
  if (st && st.y) scrollTo({ top: st.y, behavior: 'instant' });
})();
