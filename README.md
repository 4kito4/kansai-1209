# kansai-1209

12/9（水）Google AI 学生コミュニティ 関西地域イベントのまとめページ。
当日、スライドの QR からスマホで開く。今日のお題・当日遊ぶゲーム・コミュニティへの入り方を載せる。

静的なファイルだけで動く（ビルド不要）。パスはすべて相対パスなので、どのフォルダ・どのドメインに置いても動く。
外への通信はリンクを押したときだけ（フォント・解析・Cookie なし）。

## ファイル

| ファイル | 中身 |
| --- | --- |
| `index.html` | ページ本体 |
| `style.css` | 見た目 |
| `knit.js` | 編み地（ヘッダー・フッター・背景）を canvas に描く。告知画像と同じ編み目と図案 |
| `img/x.svg` | 布の四隅の赤い糸の × |
| `fonts/` | BIZ UDPGothic（ページで使う字だけ。SIL OFL 1.1、`fonts/OFL.txt`） |
| `data/games.json` | ゲーム一覧の元データ |
| `games/amagoi/` | 「あまごいガエルの雨粒キャッチ」の当日版。直したところは `games/amagoi/CHANGES.md` |
| `tools/build-games.mjs` | `data/games.json` を `index.html` のゲーム一覧に書き込む |
| `tools/subset-fonts.py` | ページで使う字だけのフォントを作り直す |

## 直し方

### お題を差し替える

`index.html` の `<!-- お題（差し替えはこの ol の中だけ） -->` の下の `<li>` を書き換える。

### ゲームを足す・直す

1. `data/games.json` に足す。項目は `title`・`handle`・`how_to_play`・`players`・`minutes`・`url`（https のみ）。
   当日版を置いたときは `improved`（例 `games/amagoi/index.html`）・`credit_name`（原作の表示名）・`posted`（例 `2026/05`）も書く。
   `verified` が `false` のものは載せない。
2. `node tools/build-games.mjs` を走らせる（`index.html` の `<!-- games:start -->` から `<!-- games:end -->` までを書き直す）。

別の担当が集めた JSON（`title, handle, how_to_play, runs_in_browser, players, minutes, url, source_url, projector_notes, improvement_ideas, discord_post_url, verified`）は、そのまま取り込める。

```sh
node tools/build-games.mjs --import 集めたゲーム.json
```

- `verified` が `true` のものだけ取り込む。`runs_in_browser` が `false` のものは取り込まない。
- 同じ `url` のものは上書きし、`credit_name`・`posted`・`improved`・`note` は残す。当日版のあるもの（`improved` あり）は、当日版に合わせて書いた `how_to_play`・`players`・`minutes` も残す。
- `projector_notes`・`improvement_ideas`・`discord_post_url` はページに出さない。順位・得票・本名は載せない。

### 文を書き換えたあと

新しい漢字を足したら、フォントを作り直す（入っていない字は端末の書体で出るので、化けはしない）。

```sh
uv run --with fonttools --with brotli python tools/subset-fonts.py <元のフォントのフォルダ>
```

元のフォントは github.com/google/fonts の `ofl/bizudpgothic/` と `ofl/mplusrounded1c/` から取る（ファイル名は `tools/subset-fonts.py` の先頭）。

## 手元で見る

```sh
python -m http.server 8000
```

`http://localhost:8000/` を開く。`index.html` を直接開いても動くが、Chrome は file:// からのフォントファイルを止める。Windows では入っている BIZ UDPGothic で出るので見た目は同じ。
