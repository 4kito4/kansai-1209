// 編み地を canvas に描く。告知画像と同じ編み目・同じ図案。
(function () {
  'use strict';

  // 糸の色：本体・影・光
  const YARN = {
    r: ['#c4122f', '#7d0a1e', '#e0506a'],
    w: ['#f5f6f6', '#b3b8b8', '#ffffff'],
    p: ['#f48fb1', '#b9536f', '#ffc2d4'],
    g: ['#0f4a35', '#05271a', '#3a7a5f']
  };
  const GAP = '#3d0410';
  const SW = 15; // 編み目1つの幅（描くときの画素）
  const SH = 10; // 編み目1つの高さ
  const MIN_COLS = 72;
  const MAX_STITCH_CSS = 8; // 広い画面での編み目1つの幅（CSS px）

  // 1文字が編み目1つ。# が白、. が赤の地。横62目×縦29段
  const DATE = [
    '..####.....#######............#######.......##...##...##...##.',
    '.#####....#########..........#########.....####.####.####.####',
    '######...###########........###########....#..#.#..#.#..#.#..#',
    '######...###########........###########.......#.#..#....#.#...',
    '######...###########........###########.......#.#..#....#.#...',
    '######...###########........###########......##.#..#...##.###.',
    '..####...####...####........####...####.....##..#..#..##..####',
    '..####...####...####........####...####....##...#..#.##...#..#',
    '..####...####...####........####...####....#....#..#.#....#..#',
    '..####...####...####........####...####....#....#..#.#....#..#',
    '..####..........####........####...####....####.####.####.####',
    '..####..........####........####...####....####..##..####..##.',
    '..####.........#####........###########.......................',
    '..####.........####.........###########.......................',
    '..####........#####.........###########....###################',
    '..####........####..........###########.......................',
    '..####.......#####...........##########.......................',
    '..####.......####.............#########....#..#..#..####..###.',
    '..####......#####..................####....#..#..#..####..####',
    '..####......####...................####....#..#..#..#.....#..#',
    '..####.....#####...................####....#..#..#..#.....#..#',
    '..####.....####...##........####...####....#..#..#..#.....#..#',
    '..####....#####...##........####...####....#..#..#..###...#..#',
    '#######..###########..####..###########....#..#..#..###...#..#',
    '#######..###########..####..###########....#..#..#..#.....#..#',
    '#######..###########..####..###########....#..#..#..#.....#..#',
    '#######..###########..####..###########....#..#..#..#.....#..#',
    '#######..###########..####...#########.....#######..####..####',
    '#######..###########..####....#######.......##.##...####..###.'
  ];
  const DATE_COLS = 62;

  // 柄。w 白、p ピンク、r 赤、. 深緑の地
  const MOTIFS = [
    ['.rrrrrrrrrrrr.', 'rrrrrrrrrrrrrr', 'rrrrrrrrrrrrrr', 'rrrrrrrrrrrrrr', 'rrwwwwwwwwwwrr', '..wwwwwwwwww..', '..wwwwwwwwww..', '...wwwwwwww...', '..............', 'pppppppppppppp', 'pppppppppppppp', '..pp......pp..', '..pp......pp..'],
    ['.wwwwwwww.', 'wrrwwwwrrw', 'wrrwwwwrrw', 'wrrwwwwrrw', 'wwwwwwwwww', 'wwwwwwwwww', 'wwwwrrwwww', 'wwwwrrwwww', 'wwwwrrwwww', 'wwwwwwwwww', 'wwwwwwwwww', 'wrrwwwwrrw', 'wrrwwwwrrw', 'wrrwwwwrrw', '.wwwwwwww.'],
    ['..wwwwwwwwww..', '..wppppppppw..', '..wpprpprppw..', '..wpprpprppw..', '..wppppppppw..', '..wprpppprpw..', '..wpprrrrppw..', '..wppppppppw..', '..wwwwwwwwww..', '..............', '.wwwwwwwwwwww.', 'wwwwwwwwwwwwww', 'wwwwwwwwwwwwww'],
    ['......pp......', '......pp......', '.....wwww.....', '....wwwwww....', '...wwwrwwww...', '.....wwww.....', '....wwwwww....', '...wrwwwwww...', '..wwwwwwrwww..', '....wwwwww....', '...wwwwwwww...', '..wwrwwwwwww..', '.wwwwwwwwrwww.', '......pp......', '......pp......']
  ];
  const MOTIF_PITCH = 18;
  const BAND_ROWS = 19;

  // ---- 図案（1文字＝編み目1つ） ----
  const blank = (rows, cols, k) => Array.from({ length: rows }, () => Array(cols).fill(k));
  const fill = (g, y0, y1, f) => {
    for (let r = y0; r <= y1; r++) for (let c = 0; c < g[r].length; c++) g[r][c] = f(c, r - y0);
  };
  const put = (g, map, x, y, color) => map.forEach((s, r) => [...s].forEach((ch, i) => {
    if (ch !== '.') g[y + r][x + i] = color || ch;
  }));
  const dotted = (g, y) => fill(g, y, y + 2, c => ((c + 1) >> 1) % 2 ? 'w' : 'p');
  const rib = (g, a, b) => fill(g, a, b, c => ((c + 1) >> 1) % 2 ? 'p' : 'g');

  function motifBand(g, y, cols) {
    fill(g, y, y + BAND_ROWS - 1, () => 'g');
    const n = Math.floor(cols / MOTIF_PITCH);
    const x0 = Math.floor((cols - n * MOTIF_PITCH) / 2);
    for (let i = 0; i < n; i++) {
      const m = MOTIFS[i % MOTIFS.length];
      put(g, m, x0 + i * MOTIF_PITCH + Math.floor((MOTIF_PITCH - m[0].length) / 2), y + BAND_ROWS - 2 - m.length);
    }
  }

  const GRIDS = {
    // 柄の帯・点線・赤・日付・赤・点線（告知画像の上60段と同じ割りふり）
    header(cols) {
      const g = blank(60, cols, 'r');
      motifBand(g, 0, cols);
      dotted(g, 19);
      put(g, DATE, Math.floor((cols - DATE_COLS) / 2), 25, 'w');
      dotted(g, 57);
      return g;
    },
    dotted(cols) {
      const g = blank(3, cols, 'r');
      dotted(g, 0);
      return g;
    },
    footer(cols) {
      const g = blank(12, cols, 'g');
      dotted(g, 0);
      rib(g, 3, 11);
      return g;
    }
  };

  // ---- 編み目を描く ----
  const SPRITE = {};
  for (const k in YARN) {
    const cv = SPRITE[k] = document.createElement('canvas');
    cv.width = SW;
    cv.height = 18;
    const x = cv.getContext('2d');
    x.lineCap = 'round';
    for (const m of [1, -1]) {
      for (const [w, col, d] of [[5.4, YARN[k][1], 0], [4, YARN[k][0], 0], [1.2, YARN[k][2], 0.7]]) {
        const X = t => SW / 2 + m * t;
        x.strokeStyle = col;
        x.lineWidth = w;
        x.beginPath();
        x.moveTo(X(4.8 + d), 3.5);
        x.quadraticCurveTo(X(4.8 + d), 9, X(1.2 + d), 15);
        x.stroke();
      }
    }
  }

  // 下の段から上の段へ描く（上の段の編み目が下の段に少しかぶる）
  function knitInto(cv, grid, rowOffset) {
    const x = cv.getContext('2d');
    x.fillStyle = GAP;
    x.fillRect(0, 0, cv.width, cv.height);
    for (let r = grid.length - 1; r >= 0; r--) {
      grid[r].forEach((k, c) => x.drawImage(SPRITE[k], c * SW, (r - rowOffset) * SH - 4));
    }
  }

  function colsFor(el) {
    const w = el.clientWidth || window.innerWidth;
    return Math.max(MIN_COLS, Math.ceil(w / MAX_STITCH_CSS));
  }

  function draw(cv) {
    const build = GRIDS[cv.dataset.knit];
    if (!build) {
      console.error('編み地の種類が不明:', cv.dataset.knit);
      return;
    }
    const cols = colsFor(cv.parentElement);
    if (Number(cv.dataset.cols) === cols) return;
    const grid = build(cols);
    cv.width = cols * SW;
    cv.height = grid.length * SH;
    knitInto(cv, grid, 0);
    cv.dataset.cols = String(cols);
  }

  // 雪の柄（深緑の地に白い点）を背景のタイルにする。横6目×縦9段で1周期
  function snowTile() {
    const COLS = 6, ROWS = 9;
    const g = blank(ROWS + 2, COLS, 'g');
    for (let r = 0; r < ROWS + 2; r++) {
      const rr = (r - 1 + ROWS) % ROWS;
      for (let c = 0; c < COLS; c++) {
        if ((c === 2 || c === 3) && rr >= 4 && rr <= 6) g[r][c] = 'w';
      }
    }
    const big = document.createElement('canvas');
    big.width = COLS * SW;
    big.height = (ROWS + 2) * SH;
    knitInto(big, g, 0);
    const tile = document.createElement('canvas');
    tile.width = COLS * SW;
    tile.height = ROWS * SH;
    tile.getContext('2d').drawImage(big, 0, SH, tile.width, tile.height, 0, 0, tile.width, tile.height);
    return tile;
  }

  function drawAll() {
    document.querySelectorAll('canvas[data-knit]').forEach(draw);
  }

  function init() {
    drawAll();
    const tile = snowTile();
    const size = 6 * MAX_STITCH_CSS;
    document.body.style.backgroundImage = 'url(' + tile.toDataURL('image/png') + ')';
    document.body.style.backgroundSize = size + 'px ' + size + 'px';
    let timer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(drawAll, 150);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
