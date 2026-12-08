"""ページで使う字だけを残したフォント（woff2）を作る。

  uv run --with fonttools --with brotli python tools/subset-fonts.py <元のフォントのフォルダ>

元のフォントのフォルダに置くもの（どれも SIL OFL 1.1。github.com/google/fonts の ofl/ から取れる）:
  BIZUDPGothic-Regular.ttf, BIZUDPGothic-Bold.ttf
  MPLUSRounded1c-Medium.ttf, MPLUSRounded1c-ExtraBold.ttf
  NotoSansJP[wght].ttf（太さを変えられる版。700 と 900 を取り出してから字を絞る）

ページの文を書き換えたら、もう一度走らせる。入っていない字は端末の書体で出る（化けはしない）。
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent

# かな・英数・よく使う記号は、ページに無くても入れておく（あとで文を足しても崩れにくいように）
BASE = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + "".join(chr(c) for c in range(0x3041, 0x3097))
    + "".join(chr(c) for c in range(0x30A1, 0x30FD))
    + "、。，．・：；？！ー〜～（）「」『』【】〔〕［］｛｝＜＞〈〉《》／＼｜＋－＝×÷％＃＆＊＠＄￥※→←↑↓…‥―–—“”‘’０１２３４５６７８９　"
)

SITE_TEXT = ["index.html", "venue/index.html", "venue/venue.js", "venue/venue.css"]

JOBS = [
    # (元のファイル, 出力, 字を集めるファイル, 取り出す太さ（太さを変えられる版のときだけ）)
    ("BIZUDPGothic-Regular.ttf", "fonts/BIZUDPGothic-Regular.subset.woff2", SITE_TEXT, None),
    ("BIZUDPGothic-Bold.ttf", "fonts/BIZUDPGothic-Bold.subset.woff2", SITE_TEXT, None),
    ("MPLUSRounded1c-Medium.ttf", "games/amagoi/fonts/MPLUSRounded1c-Medium.subset.woff2", ["games/amagoi/index.html"], None),
    ("MPLUSRounded1c-ExtraBold.ttf", "games/amagoi/fonts/MPLUSRounded1c-ExtraBold.subset.woff2", ["games/amagoi/index.html"], None),
    ("NotoSansJP[wght].ttf", "games/synapse/fonts/NotoSansJP-Bold.subset.woff2", ["games/synapse/index.html"], 700),
    ("NotoSansJP[wght].ttf", "games/synapse/fonts/NotoSansJP-Black.subset.woff2", ["games/synapse/index.html"], 900),
]


def chars_of(files):
    text = BASE
    for f in files:
        text += (ROOT / f).read_text(encoding="utf-8")
    return "".join(sorted(set(text) - {"\n", "\r", "\t"}))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    for font, out, files, wght in JOBS:
        path = src / font
        if not path.is_file():
            sys.exit(f"元のフォントが無い: {path}")
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["*"]
        opts.name_IDs = ["*"]
        opts.name_languages = ["*"]
        opts.notdef_outline = True
        f = subset.load_font(str(path), opts)
        if wght is not None:
            instancer.instantiateVariableFont(f, {"wght": wght}, inplace=True)
        s = subset.Subsetter(opts)
        s.populate(text=chars_of(files))
        s.subset(f)
        dest = ROOT / out
        dest.parent.mkdir(parents=True, exist_ok=True)
        subset.save_font(f, str(dest), opts)
        print(f"{out}: {dest.stat().st_size:,} バイト")


if __name__ == "__main__":
    main()
