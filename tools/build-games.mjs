// data/games.json の中身を index.html のゲーム一覧に書き込む。
//
//   node tools/build-games.mjs                 一覧を作り直す
//   node tools/build-games.mjs --import 別の.json
//                                              別の JSON（title, handle, how_to_play, players, minutes,
//                                              url, verified …）を data/games.json に取り込んでから作り直す
//
// 外部のパッケージは使わない。Node 18 以上。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data', 'games.json');
const PAGE = join(ROOT, 'index.html');
const START = '<!-- games:start -->';
const END = '<!-- games:end -->';
// 取り込むときに data/games.json 側の値を残す項目（ここで書き足したもの）
const LOCAL_FIELDS = ['credit_name', 'posted', 'improved', 'note'];
const IMPROVED_FIELDS = ['how_to_play', 'players', 'minutes'];
const IMPORT_FIELDS =['title', 'handle', 'how_to_play', 'players', 'minutes', 'url', 'source_url', 'verified'];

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
  for (const k of ['title', 'handle', 'how_to_play', 'url']) {
    if (typeof g[k] !== 'string' || !g[k].trim()) fail(`${where} の ${k} が空`);
  }
  if (!/^https:\/\/[^\s"'<>]+$/.test(g.url)) fail(`${where} の url が https で始まらない: ${g.url}`);
  if (g.improved !== undefined && !/^games\/[a-z0-9-]+\/index\.html$/.test(g.improved)) {
    fail(`${where} の improved は games/英小文字/index.html の形にする: ${g.improved}`);
  }
  if (g.posted !== undefined && !/^\d{4}\/\d{2}$/.test(g.posted)) fail(`${where} の posted は 2026/05 の形にする`);
}

const withUnit = (v, unit) => (typeof v === 'number' ? `${v}${unit}` : String(v));

function renderGame(g) {
  const credit = g.credit_name || g.handle;
  const posted = g.posted ? `（${esc(g.posted)}）` : '';
  const facts = [];
  if (g.players !== undefined && g.players !== '') facts.push(`人数：${esc(withUnit(g.players, '人'))}`);
  if (g.minutes !== undefined && g.minutes !== '') facts.push(`時間：${esc(withUnit(g.minutes, '分くらい'))}`);
  const lines = [
    '<article class="game">',
    `  <h3>${esc(g.title)}</h3>`,
    `  <p class="by">作：${esc(g.handle)}</p>`,
    `  <p>${esc(g.how_to_play)}</p>`
  ];
  if (facts.length) lines.push(`  <p class="facts">${facts.join('<br>')}</p>`);
  // 当日版のあるものは、下の「原作：…」の行が投稿作品であることを示すので、この行は出さない
  if (!g.improved) lines.push(`  <p class="origin">Gemini Challenge への投稿作品${posted}</p>`);
  if (g.note) lines.push(`  <p class="note">${esc(g.note)}</p>`);
  lines.push('  <p class="play">');
  if (g.improved) {
    lines.push(`    <a class="btn" href="${esc(g.improved)}">当日版で遊ぶ</a>`);
    lines.push(`    <a class="btn sub" href="${esc(g.url)}">原作で遊ぶ</a>`);
  } else {
    lines.push(`    <a class="btn" href="${esc(g.url)}">遊ぶ</a>`);
  }
  lines.push('  </p>');
  if (g.improved) {
    const label = g.posted ? `Gemini Challenge・${esc(g.posted)}` : 'Gemini Challenge';
    lines.push(`  <p class="credit">原作：<a href="${esc(g.url)}">${esc(credit)} さん（${label}）</a>／当日用に表示を調整</p>`);
  }
  lines.push('</article>');
  return lines.map(l => '      ' + l).join('\n');
}

function importFrom(path, games) {
  const incoming = readJson(path);
  if (!Array.isArray(incoming)) fail(`${path} が配列でない`);
  let added = 0, updated = 0, skipped = 0;
  for (const item of incoming) {
    if (!item || item.verified !== true) {
      console.warn(`取り込まない（verified が true でない）: ${item && item.title}`);
      skipped++;
      continue;
    }
    if (item.runs_in_browser === false) {
      console.warn(`取り込まない（ブラウザで動かない）: ${item.title}`);
      skipped++;
      continue;
    }
    const picked = {};
    for (const k of IMPORT_FIELDS) if (item[k] !== undefined && item[k] !== null) picked[k] = item[k];
    const same = games.find(g => g.url === picked.url || (picked.source_url && g.source_url === picked.source_url));
    if (same) {
      // 当日版を置いたものは、遊び方・人数・時間も当日版に合わせて書いてあるので残す
      const keep = same.improved ? [...LOCAL_FIELDS, ...IMPROVED_FIELDS] : LOCAL_FIELDS;
      for (const k of keep) if (same[k] !== undefined) picked[k] = same[k];
      Object.keys(same).forEach(k => delete same[k]);
      Object.assign(same, picked);
      updated++;
    } else {
      games.push(picked);
      added++;
    }
  }
  console.log(`取り込み: 追加 ${added}・更新 ${updated}・見送り ${skipped}`);
}

const args = process.argv.slice(2);
const games = readJson(DATA);
if (!Array.isArray(games)) fail('data/games.json が配列でない');
if (args[0] === '--import') {
  if (!args[1]) fail('--import のあとに JSON のパスを書く');
  importFrom(args[1], games);
}
games.forEach(checkGame);
const shown = games.filter(g => g.verified !== false);
if (args[0] === '--import') writeFileSync(DATA, JSON.stringify(games, null, 2) + '\n', 'utf8');

const page = readFileSync(PAGE, 'utf8');
const a = page.indexOf(START);
const b = page.indexOf(END);
if (a < 0 || b < a) fail(`index.html に ${START} と ${END} が見つからない`);
const body = shown.map(renderGame).join('\n');
const next = page.slice(0, a + START.length) + '\n' + body + '\n      ' + page.slice(b);
writeFileSync(PAGE, next, 'utf8');
console.log(`index.html にゲームを ${shown.length} 件書き込んだ`);
