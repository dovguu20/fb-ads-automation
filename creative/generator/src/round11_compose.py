"""Round 11 step 2: draw "ДЛЯ ОНЛИФАНСА" (Druk Cyr, owner request 2026-09-22) on the cleaned plates,
rebuild the editorial creative, and export 9:16 + 4:5 versions with a contact sheet."""
import json
import subprocess
import urllib.parse
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "creative_prototypes" / "round-11"
HTML = Path(__file__).resolve().parent / "round11-line.html"
FONTS = Path.home() / "Library" / "Fonts"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TEXT = "ДЛЯ ОНЛИФАНСА"
PAD = 50

STYLE = {
    "brush": dict(font="DrukCyr-HeavyItalic.ttf", rough="1", shadow="1", glow=14, spacing="3px"),
    "block": dict(font="DrukCyr-Bold.ttf", rough="0", shadow="0", glow=0),
}
OVERRIDE = {  # per-poster tweaks to match the original line
    "R10-01-pink-five-girls": dict(inner=(118, 10, 772, 6)),  # x0, top margin, x1, bottom margin
    "R10-05-pink-side-panel": dict(align="left", inner=(28, 12, 915, 10)),
    "R10-07-red-tunnel": dict(font="DrukCyr-Heavy.ttf", glow=18, grad="#ff6a55|#e0141c", inner=(64, 10, 876, 10)),
    "R10-08-red-white": dict(align="left", inner=(26, 10, 522, 8)),
}


def render_layer(name, w, h, colour, style, extra):
    opts = {**STYLE[style], **{k: v for k, v in extra.items() if k != "inner"}}
    params = dict(w=w, h=h, pad=PAD, font=(FONTS / opts["font"]).as_uri(), text=TEXT,
                  color="rgb({},{},{})".format(*colour), align=opts.get("align", "center"),
                  glow=opts["glow"], rough=opts["rough"], shadow=opts["shadow"], grad=opts.get("grad", ""), spacing=opts.get("spacing", "0px"))
    url = HTML.as_uri() + "?" + urllib.parse.urlencode(params)
    shot = OUT / "debug" / f"layer-{name}.png"
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                    f"--window-size={w + 2 * PAD},{h + 2 * PAD}", "--force-device-scale-factor=1",
                    "--default-background-color=00000000", "--virtual-time-budget=6000",
                    f"--screenshot={shot}", url], check=True, capture_output=True)
    layer = cv2.imread(str(shot), cv2.IMREAD_UNCHANGED)
    if layer is None or layer.shape[2] != 4 or layer[..., 3].max() == 0:
        raise RuntimeError(f"empty text layer for {name}")
    return layer


def over(img, layer, x, y):
    h, w = layer.shape[:2]
    X0, Y0, X1, Y1 = max(0, x), max(0, y), min(img.shape[1], x + w), min(img.shape[0], y + h)
    lay = layer[Y0 - y:Y1 - y, X0 - x:X1 - x].astype(np.float32)
    a = lay[..., 3:4] / 255.0
    base = img[Y0:Y1, X0:X1].astype(np.float32)
    img[Y0:Y1, X0:X1] = np.clip(base * (1 - a) + lay[..., :3] * a, 0, 255).astype(np.uint8)


def feed_version(img, content=None):
    H, W = img.shape[:2]
    top, height = content or (0, H)
    src = img[top:top + height]
    fh = round(W * 5 / 4)
    fw = round(W * fh / height)
    fg = cv2.resize(src, (fw, fh), interpolation=cv2.INTER_AREA)
    bg = cv2.resize(src, (W, fh))
    bg = (cv2.GaussianBlur(bg, (0, 0), 40) * 0.55).astype(np.uint8)
    x = (W - fw) // 2
    bg[:, x:x + fw] = fg
    return bg


meta = json.loads((OUT / "clean-meta.json").read_text())
(OUT / "9x16").mkdir(exist_ok=True)
(OUT / "4x5").mkdir(exist_ok=True)
for name, m in meta.items():
    img = cv2.imread(str(OUT / f"clean-{name}.png"))
    x0, y0, x1, y1 = m["box"]
    extra = OVERRIDE.get(name, {})
    ix0, mt, ix1, mb = extra.get("inner", (x0 + 6, 10, x1 - 6, 10))
    w, h = ix1 - ix0, (y1 - mb) - (y0 + mt)
    layer = render_layer(name, w, h, m["colour_rgb"], m["style"], extra)
    over(img, layer, ix0 - PAD, y0 + mt - PAD)
    new = name.replace("R10-", "R11-")
    cv2.imwrite(str(OUT / "9x16" / f"{new}.png"), img)
    content = (int((1672 - 1262) / 2), 1262) if name.startswith("R10-08") else None
    cv2.imwrite(str(OUT / "4x5" / f"{new}.png"), feed_version(img, content))
    print("ready", new)
