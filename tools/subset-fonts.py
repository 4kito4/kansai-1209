"""ページで使う字だけを残したフォント（woff2）を作る。

  uv run --with fonttools --with brotli python tools/subset-fonts.py <元のフォントのフォルダ>

元のフォントのフォルダに置くもの（どれも SIL OFL 1.1。github.com/google/fonts の ofl/ から取れる）:
  BIZUDPGothic-Regular.ttf, BIZUDPGothic-Bold.ttf
  MPLUSRounded1c-Medium.ttf, MPLUSRounded1c-ExtraBold.ttf

ページの文を書き換えたら、もう一度走らせる。入っていない字は端末の書体で出る（化けはしない）。
"""
import sys
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent

# かな・英数・よく使う記号は、ページに無くても入れておく（あとで文を足しても崩れにくいように）
BASE = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + "".join(chr(c) for c in range(0x3041, 0x3097))
    + "".join(chr(c) for c in range(0x30A1, 0x30FD))
    + "、。，．・：；？！ー〜～（）「」『』【】〔〕［］｛｝＜＞〈〉《》／＼｜＋－＝×÷％＃＆＊＠＄￥※→←↑↓…‥―–—“”‘’０１２３４５６７８９　"
)

JOBS = [
    # (元のファイル, 出力, 字を集めるファイル)
    ("BIZUDPGothic-Regular.ttf", "fonts/BIZUDPGothic-Regular.subset.woff2", ["index.html"]),
    ("BIZUDPGothic-Bold.ttf", "fonts/BIZUDPGothic-Bold.subset.woff2", ["index.html"]),
    ("MPLUSRounded1c-Medium.ttf", "games/amagoi/fonts/MPLUSRounded1c-Medium.subset.woff2", ["games/amagoi/index.html"]),
    ("MPLUSRounded1c-ExtraBold.ttf", "games/amagoi/fonts/MPLUSRounded1c-ExtraBold.subset.woff2", ["games/amagoi/index.html"]),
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
    for font, out, files in JOBS:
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
        s = subset.Subsetter(opts)
        s.populate(text=chars_of(files))
        s.subset(f)
        dest = ROOT / out
        dest.parent.mkdir(parents=True, exist_ok=True)
        subset.save_font(f, str(dest), opts)
        print(f"{out}: {dest.stat().st_size:,} バイト")


if __name__ == "__main__":
    main()
