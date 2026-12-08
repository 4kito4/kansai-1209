// 会場の画面用：QR、スマホで今すぐ遊べるゲーム、その場のスコア（この PC のブラウザにだけ残す）
(function () {
  'use strict';

  // ページを公開する場所が分からないとき（file:// で開いたとき）に QR に入れる URL
  const DEFAULT_TOP = 'https://4kito4.github.io/kansai-1209/';
  const STORE_KEY = 'kansai1209.scores.v1';
  const LAST_GAME_KEY = 'kansai1209.scoreGame.v1';
  const OTHER_GAME = 'そのほかのゲーム';
  const MAX_SHOWN = 8;
  const RESET_CONFIRM_MS = 4000;
  const QR_QUIET = 4;

  const games = JSON.parse(document.getElementById('games-data').textContent);

  // ---- QR ----
  function topUrl() {
    const q = new URLSearchParams(location.search).get('top');
    if (q && /^https?:\/\//.test(q)) return new URL(q).href;
    if (location.protocol === 'http:' || location.protocol === 'https:') return new URL('../', location.href).href;
    return DEFAULT_TOP;
  }
  const TOP = topUrl();
  const absolute = u => (/^https?:\/\//.test(u) ? u : new URL(u, TOP).href);
  const shortUrl = u => u.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const qrCanvas = document.getElementById('qr');
  const qrLabel = document.getElementById('qr-label');
  const qrName = document.getElementById('qr-name');
  const qrUrl = document.getElementById('qr-url');
  const qrHome = document.getElementById('qr-home');
  const HOME_LABEL = qrLabel.textContent;
  const HOME_NAME = qrName.textContent;

  function drawQr(text) {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount() + QR_QUIET * 2;
    const size = qrCanvas.width;
    const cell = Math.floor(size / n);
    const off = Math.floor((size - cell * n) / 2);
    const x = qrCanvas.getContext('2d');
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, size, size);
    x.fillStyle = '#000000';
    for (let r = 0; r < qr.getModuleCount(); r++) {
      for (let c = 0; c < qr.getModuleCount(); c++) {
        if (qr.isDark(r, c)) x.fillRect(off + (c + QR_QUIET) * cell, off + (r + QR_QUIET) * cell, cell, cell);
      }
    }
  }

  function showQr(label, name, url) {
    drawQr(url);
    qrLabel.textContent = label;
    qrName.textContent = name;
    qrUrl.textContent = shortUrl(url);
    qrCanvas.setAttribute('aria-label', `${name} の QR コード（${shortUrl(url)}）`);
  }

  function showHome() {
    showQr(HOME_LABEL, HOME_NAME, TOP);
    qrHome.hidden = true;
    document.querySelectorAll('#phone-games button').forEach(b => b.setAttribute('aria-pressed', 'false'));
  }
  qrHome.addEventListener('click', showHome);

  // ---- スマホで今すぐ遊べるゲーム ----
  const list = document.getElementById('phone-games');
  // data/games.json で pick を付けたもの（ログインなしでスマホで遊べるものから選ぶ）
  games.filter(g => g.pick && g.access === 'phone').forEach(g => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    const t = document.createElement('span');
    t.className = 'title';
    t.textContent = g.short;
    const a = document.createElement('span');
    a.className = 'author';
    a.textContent = (g.author ? `作：${g.author}` : '作者名は伏せています') + (g.improved ? '・当日版' : '');
    b.append(t, a);
    b.addEventListener('click', () => {
      document.querySelectorAll('#phone-games button').forEach(x => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      showQr('このゲームをスマホで', g.short + (g.improved ? '（当日版）' : ''), absolute(g.url));
      qrHome.hidden = false;
    });
    li.append(b);
    list.append(li);
  });

  // ---- その場のスコア ----
  const form = document.getElementById('score-form');
  const select = document.getElementById('score-game');
  const nameInput = document.getElementById('score-name');
  const valueInput = document.getElementById('score-value');
  const scoreList = document.getElementById('score-list');
  const resetBtn = document.getElementById('score-reset');
  const RESET_LABEL = resetBtn.textContent;

  let memory = {}; // localStorage が使えないときの置き場所
  let storageOk = true;

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      console.error('スコアを読めない（このページを閉じると消えます）:', e);
      storageOk = false;
      return memory;
    }
  }
  function save(all) {
    memory = all;
    if (!storageOk) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(all));
    } catch (e) {
      console.error('スコアを保存できない（このページを閉じると消えます）:', e);
      storageOk = false;
    }
  }

  const names = games.filter(g => g.score).map(g => g.short + (g.improved ? '（当日版）' : ''));
  names.push(OTHER_GAME);
  names.forEach(n => select.append(new Option(n, n)));
  try {
    const last = localStorage.getItem(LAST_GAME_KEY);
    if (last && names.includes(last)) select.value = last;
  } catch (e) {
    console.error('前に選んだゲームを読めない:', e);
  }

  function render() {
    const rows = (load()[select.value] || []).slice().sort((a, b) => b.score - a.score || a.t - b.t);
    scoreList.textContent = '';
    if (!rows.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'まだ記録がありません';
      scoreList.append(li);
      return;
    }
    rows.slice(0, MAX_SHOWN).forEach(row => {
      const li = document.createElement('li');
      const n = document.createElement('span');
      n.className = 'who';
      n.textContent = row.name || '（名前なし）';
      const s = document.createElement('span');
      s.className = 'pts';
      s.textContent = row.score.toLocaleString('ja-JP');
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = '×';
      del.setAttribute('aria-label', `${n.textContent} の記録を消す`);
      del.addEventListener('click', () => {
        const all = load();
        all[select.value] = (all[select.value] || []).filter(r => r.t !== row.t);
        save(all);
        render();
      });
      li.append(n, s, del);
      scoreList.append(li);
    });
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const score = Number(valueInput.value);
    if (!Number.isFinite(score) || valueInput.value === '') {
      valueInput.focus();
      return;
    }
    const all = load();
    const key = select.value;
    all[key] = all[key] || [];
    all[key].push({ name: nameInput.value.trim().slice(0, 16), score, t: Date.now() });
    save(all);
    nameInput.value = '';
    valueInput.value = '';
    nameInput.focus();
    render();
  });

  select.addEventListener('change', () => {
    try {
      localStorage.setItem(LAST_GAME_KEY, select.value);
    } catch (e) {
      console.error('選んだゲームを保存できない:', e);
    }
    render();
  });

  // 消すときは2回押す（1回目で確かめる）
  let resetTimer = 0;
  resetBtn.addEventListener('click', () => {
    if (!resetTimer) {
      resetBtn.textContent = 'もう一度押すと消えます';
      resetTimer = setTimeout(() => {
        resetBtn.textContent = RESET_LABEL;
        resetTimer = 0;
      }, RESET_CONFIRM_MS);
      return;
    }
    clearTimeout(resetTimer);
    resetTimer = 0;
    resetBtn.textContent = RESET_LABEL;
    const all = load();
    delete all[select.value];
    save(all);
    render();
  });

  showHome();
  render();
})();
