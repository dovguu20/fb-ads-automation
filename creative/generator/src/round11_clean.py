"""Round 11 step 1: remove the Latin "ДЛЯ ONLYFANS" line from the owner's ChatGPT posters and
half-blur every dollar sign. Output: cleaned 9:16 plates + a JSON of line boxes and text colours.

Line removal: text pixels are found by colour inside a hand-measured box (pink or red), dilated to
include antialiasing and glow, and filled by normalized convolution of the surrounding pixels plus
matching grain. The new Cyrillic line is drawn over the same box in step 2.
Dollar signs: the last glyph of each amount is located by column projection and blurred.
"""
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / "creative_prototypes" / "round-10" / "9x16"
OUT = ROOT / "creative_prototypes" / "round-11"
DEBUG = OUT / "debug"
OUT.mkdir(exist_ok=True)
DEBUG.mkdir(exist_ok=True)

# box = x0, y0, x1, y1 of the "ДЛЯ ONLYFANS" line; money = boxes of amounts whose last glyph is "$".
CFG = {
    "R10-01-pink-five-girls": dict(color="pink", style="brush", box=(96, 722, 780, 858),
        money=[(288, 912, 452, 992), (546, 912, 732, 992)], small_money=[(88, 1191, 100, 1208), (169, 1191, 182, 1208)]),
    "R10-02-pink-checklist": dict(color="pink", style="brush", box=(40, 695, 912, 868),
        money=[(343, 888, 510, 952), (596, 888, 780, 952)]),
    "R10-03-pink-no-experience": dict(color="pink", style="brush", box=(34, 805, 918, 962),
        money=[(296, 998, 510, 1080), (610, 998, 855, 1080)]),
    "R10-04-pink-record": dict(color="pink", style="brush", box=(34, 795, 918, 962),
        money=[(296, 998, 510, 1080), (610, 998, 855, 1080)], sup_money=[(606, 1166, 642, 1204)]),
    "R10-05-pink-side-panel": dict(color="pink", style="block", box=(20, 200, 922, 366),
        money=[(40, 462, 270, 558), (36, 602, 278, 702)]),
    "R10-06-red-bedroom": dict(color="red", style="brush", box=(34, 845, 920, 1012),
        money=[(290, 1062, 510, 1148), (620, 1062, 865, 1148)]),
    "R10-07-red-tunnel": dict(color="red", style="block", box=(52, 186, 888, 318),
        money=[(336, 338, 504, 402), (600, 338, 800, 402)]),
    "R10-08-red-white": dict(color="red", style="block", box=(18, 456, 532, 598),
        money=[(170, 628, 282, 694), (352, 628, 480, 694)], light=True),
}


def colour_mask(img, colour):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0].astype(int), hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    if colour == "pink":
        return ((h >= 135) & (h <= 179) & (s > 70) & (v > 110)).astype(np.uint8)
    return (((h <= 12) | (h >= 168)) & (s > 110) & (v > 100)).astype(np.uint8)


def white_text(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    return ((hsv[..., 1] < 60) & (hsv[..., 2] > 160)).astype(np.uint8)


def exclude_for_sampling(img, colour, light=False):
    """Pixels that must not feed the background estimate: any tint of the text colour and (on dark
    posters) white text."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0].astype(int), hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    tint = ((h >= 130) | (h <= 14)) & (s > 55) & (v > 45)
    if light:  # white poster: only clean near-white paper may be sampled
        return (tint | (v < 200)).astype(np.uint8)
    return (tint | white_text(img).astype(bool)).astype(np.uint8)


def fill_region(img, mask, sample_ok, sigma=28):
    """Normalized convolution from allowed background pixels only, plus matching grain."""
    keep = ((1 - mask) * sample_ok).astype(np.float32)
    src = img.astype(np.float32) * keep[..., None]
    out_fill = None
    for sg in (sigma, sigma * 2.5, sigma * 6):
        num = cv2.GaussianBlur(src, (0, 0), sg)
        den = cv2.GaussianBlur(keep, (0, 0), sg)[..., None]
        est = num / np.maximum(den, 1e-5)
        conf = np.clip(den / 0.15, 0, 1)
        out_fill = est if out_fill is None else out_fill * conf_prev + est * (1 - conf_prev)
        conf_prev = conf if out_fill is est else np.maximum(conf_prev, conf)
    bg = img[keep.astype(bool)].astype(np.float32)
    grain = float(np.clip(bg.std() * 0.06, 1.2, 5)) if len(bg) else 2.0
    out_fill = out_fill + np.random.default_rng(7).normal(0, grain, out_fill.shape).astype(np.float32)
    soft = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 3)[..., None]
    out = img.astype(np.float32) * (1 - soft) + out_fill * soft
    return np.clip(out, 0, 255).astype(np.uint8)


def remove_line(img, box, colour, light=False):
    x0, y0, x1, y1 = box
    pad = 90
    X0, Y0, X1, Y1 = max(0, x0 - pad), max(0, y0 - pad), min(img.shape[1], x1 + pad), min(img.shape[0], y1 + pad)
    roi = img[Y0:Y1, X0:X1].copy()
    core = colour_mask(roi, colour)
    inside = np.zeros_like(core)
    inside[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0] = 1
    core &= inside
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25) if not light else (19, 19))
    mask = cv2.dilate(core, k)
    mask &= cv2.dilate(inside, cv2.getStructuringElement(cv2.MORPH_RECT, (15, 15)))
    # never touch the first line ("ИЩЕМ МОДЕЛЕЙ"): white on dark posters, black on the white one
    first_line = white_text(roi) if not light else ((cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY) < 90) & (cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)[..., 1] < 90)).astype(np.uint8)
    protect = cv2.dilate(first_line, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    mask &= (1 - protect)
    text_px = roi[core.astype(bool)]
    colour_bgr = np.median(text_px, axis=0).astype(int).tolist() if len(text_px) else [0, 0, 255]
    sample_ok = 1 - exclude_for_sampling(roi, colour, light)
    filled = fill_region(roi, mask, sample_ok, sigma=12 if light else 22)
    out = img.copy()
    out[Y0:Y1, X0:X1] = filled
    return out, colour_bgr, int(core.sum())


def glyph_segments(roi, colour):
    m = colour_mask(roi, colour) if colour else None
    if m is None or m.sum() < 30:
        gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
        m = (gray > 170).astype(np.uint8)
    cols = m.sum(axis=0)
    on = cols > max(1, m.shape[0] * 0.04)
    segs, start = [], None
    for x, v in enumerate(on):
        if v and start is None:
            start = x
        if not v and start is not None:
            if x - start > 2:
                segs.append((start, x))
            start = None
    if start is not None:
        segs.append((start, len(on)))
    return segs, m


def blur_last_glyph(img, box, colour, glyphs, strength=1.0):
    x0, y0, x1, y1 = box
    roi = img[y0:y1, x0:x1]
    segs, m = glyph_segments(roi, colour)
    if len(segs) >= 2 and len(segs) >= glyphs - 1:
        gx0, gx1 = segs[-1]
    else:  # fallback: equal division
        w = (x1 - x0) / glyphs
        gx0, gx1 = int((glyphs - 1) * w), x1 - x0
    rows = np.where(m[:, gx0:gx1].sum(axis=1) > 0)[0]
    gy0, gy1 = (rows[0], rows[-1] + 1) if len(rows) else (0, y1 - y0)
    pad, vpad = 6, 12  # the $ stroke overshoots the digits above and below
    bx0, by0 = max(0, x0 + gx0 - pad), max(0, y0 + gy0 - vpad)
    bx1, by1 = min(img.shape[1], x0 + gx1 + pad), min(img.shape[0], y0 + gy1 + vpad)
    h = by1 - by0
    sigma = max(1.6, h * 0.035) * strength  # owner: blur the dollar sign only halfway
    region = img[by0 - 20:by1 + 20, bx0 - 20:bx1 + 20]
    blurred = cv2.GaussianBlur(region, (0, 0), sigma)
    mask = np.zeros(region.shape[:2], np.float32)
    mask[20:20 + h, 20:20 + (bx1 - bx0)] = 1
    mask = cv2.GaussianBlur(mask, (0, 0), 3)[..., None]
    img[by0 - 20:by1 + 20, bx0 - 20:bx1 + 20] = (region * (1 - mask) + blurred * mask).astype(np.uint8)
    return tuple(int(v) for v in (bx0, by0, bx1, by1))


meta = {}
for name, c in CFG.items():
    img = cv2.imread(str(SRC / f"{name}.png"))
    cleaned, colour_bgr, npx = remove_line(img, c["box"], c["color"], c.get("light", False))
    dollars = []
    money_colour = None if c.get("light") else c["color"]
    for i, b in enumerate(c["money"]):
        dollars.append(blur_last_glyph(cleaned, b, money_colour, glyphs=5 if i == 0 else 6))
    for b in c.get("small_money", []):
        # tiny grey text "от 3000$ до 10000$": blur each "$" found as narrow bright glyph after digits
        x0, y0, x1, y1 = b
        cleaned[y0:y1, x0:x1] = cv2.GaussianBlur(cleaned[y0:y1, x0:x1], (0, 0), 0.9)
        dollars.append(b)
    for b in c.get("sup_money", []):
        x0, y0, x1, y1 = b
        region = cleaned[y0:y1, x0:x1]
        cleaned[y0:y1, x0:x1] = cv2.GaussianBlur(region, (0, 0), 1.3)
        dollars.append(b)
    cv2.imwrite(str(OUT / f"clean-{name}.png"), cleaned)
    x0, y0, x1, y1 = c["box"]
    crop = np.hstack([img[y0 - 20:y1 + 20, :], cleaned[y0 - 20:y1 + 20, :]])
    cv2.imwrite(str(DEBUG / f"line-{name}.jpg"), crop)
    meta[name] = dict(box=c["box"], style=c["style"], colour_rgb=colour_bgr[::-1], text_px=npx,
                      dollars=[list(map(int, d)) for d in dollars], light=c.get("light", False))
    print(name, "text px", npx, "colour rgb", colour_bgr[::-1], "dollars", meta[name]["dollars"])
(OUT / "clean-meta.json").write_text(json.dumps(meta, indent=1))
