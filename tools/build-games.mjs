// data/games.json の中身を、index.html のゲーム一覧と venue/index.html（会場の画面用）に書き込む。
//
//   node tools/build-games.mjs
//
// 外部のパッケージは使わない。Node 18 以上。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data', 'games.json');
const PAGE = join(ROOT, 'index.html');
const VENUE = join(ROOT, 'venue', 'index.html');
const START = '<!-- games:start -->';
const END = '<!-- games:end -->';

const GROUPS = [
  ['A', 'みんなで同時に遊ぶ'],
  ['B', '交代で遊ぶ'],
  ['C', '見て楽しむ・道具として使う']
];
const ACCESS = {
  phone: 'スマホで遊べる（ログイン不要）',
  login: 'Google にログインしたスマホ・PC で',
  venue: '会場の画面で遊ぶ'
};
const HIDDEN_AUTHOR = '作者名は伏せています';

function fail(msg) {
  console.error('エラー: ' + msg);
  process.exit(1);
}

function readJson(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (e) {
    fail(`${path} を読めない（${e.message}）`);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    fail(`${path} が JSON として読めない（${e.message}）`);
  }
}

const esc = s => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

function checkGame(g, i) {
  const where = `${i + 1} 件目（${g && g.title ? g.title : '題名なし'}）`;
  if (!g || typeof g !== 'object') fail(`${where} がオブジェクトでない`);
  for (const k of ['title', 'how_to_play', 'url']) {
    if (typeof g[k] !== 'string' || !g[k].trim()) fail(`${where} の ${k} が空`);
  }
  if (g.author !== null && (typeof g.author !== 'string' || !g.author.trim())) {
    fail(`${where} の author は表示名か null（伏せる）にする`);
  }
  if (typeof g.author === 'string' && g.author.includes('_')) {
    fail(`${where} の author に「_」がある。ハンドルの「_」より前だけを書く（大学名は出さない）`);
  }
  if (!GROUPS.some(([k]) => k === g.category)) fail(`${where} の category は A・B・C のどれか`);
  if (!ACCESS[g.access]) fail(`${where} の access は phone・login・venue のどれか`);
  if (!/^https:\/\/[^\s"'<>]+$/.test(g.url)) fail(`${where} の url が https で始まらない: ${g.url}`);
  if (g.improved !== undefined && !/^games\/[a-z0-9-]+\/index\.html$/.test(g.improved)) {
    fail(`${where} の improved は games/英小文字/index.html の形にする: ${g.improved}`);
  }
}

function renderGame(g) {
  const lines = [
    '<article class="game">',
    `  <h4>${esc(g.title)}</h4>`,
    `  <p class="by">${g.author ? `作：${esc(g.author)}` : HIDDEN_AUTHOR}</p>`,
    `  <p class="access access-${g.access}">${ACCESS[g.access]}</p>`,
    `  <p>${esc(g.how_to_play)}</p>`
  ];
  const facts = [];
  if (g.players) facts.push(`人数：${esc(g.players)}`);
  if (g.minutes) facts.push(`時間：${esc(g.minutes)}`);
  if (facts.length) lines.push(`  <p class="facts">${facts.join('<br>')}</p>`);
  if (g.origin && !g.improved) lines.push(`  <p class="origin">${esc(g.origin)}</p>`);
  if (g.note) lines.push(`  <p class="note">${esc(g.note)}</p>`);
  lines.push('  <p class="play">');
  if (g.improved) {
    lines.push(`    <a class="btn" href="${esc(g.improved)}">当日版で遊ぶ</a>`);
    lines.push(`    <a class="btn sub" href="${esc(g.url)}">原作で遊ぶ</a>`);
  } else {
    lines.push(`    <a class="btn" href="${esc(g.url)}">${g.category === 'C' ? '開く' : '遊ぶ'}</a>`);
  }
  lines.push('  </p>');
  if (g.improved) {
    const where = g.origin_short ? `（${esc(g.origin_short)}）` : '';
    const link = g.author ? `<a href="${esc(g.url)}">${esc(g.author)} さん${where}</a>` : `<a href="${esc(g.url)}">元のページ${where}</a>（${HIDDEN_AUTHOR}）`;
    lines.push(`  <p class="credit">原作：${link}／当日用に表示を調整</p>`);
  }
  lines.push('</article>');
  return lines;
}

function renderList(games) {
  const out = [];
  for (const [key, label] of GROUPS) {
    const list = games.filter(g => g.category === key);
    if (!list.length) continue;
    out.push(`<h3 class="group">${label}</h3>`);
    for (const g of list) out.push(...renderGame(g));
  }
  return out.map(l => '      ' + l).join('\n');
}

// 会場の画面用ページに渡すもの（URL は当日版があればそちら）
function venueData(games) {
  return games.map(g => ({
    title: g.title,
    short: g.short || g.title.replace(/（[^）]*）$/, ''),
    author: g.author,
    category: g.category,
    access: g.access,
    url: g.improved || g.url,
    improved: Boolean(g.improved),
    score: Boolean(g.score),
    pick: Boolean(g.pick)
  }));
}

function replaceBetween(path, body) {
  const page = readFileSync(path, 'utf8');
  const a = page.indexOf(START);
  const b = page.indexOf(END);
  if (a < 0 || b < a) fail(`${path} に ${START} と ${END} が見つからない`);
  writeFileSync(path, page.slice(0, a + START.length) + '\n' + body + '\n' + page.slice(b), 'utf8');
}

const games = readJson(DATA);
if (!Array.isArray(games)) fail('data/games.json が配列でない');
games.forEach(checkGame);

replaceBetween(PAGE, renderList(games) + '\n      ');
// JSON を script の中に置くので、「</」を崩しておく
const json = JSON.stringify(venueData(games), null, 1).replace(/<\//g, '<\\/');
replaceBetween(VENUE, `<script type="application/json" id="games-data">\n${json}\n</script>\n`);
console.log(`index.html と venue/index.html にゲームを ${games.length} 件書き込んだ`);
