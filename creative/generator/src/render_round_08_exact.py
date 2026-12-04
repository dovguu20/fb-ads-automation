#!/usr/bin/env python3
"""Render Round 08 from approved Round 03 artwork.

The photographic clean plates come from Round 04.  Original Round 03 pixels are
restored wherever they differ materially from the clean plate, except inside the
CTA exclusion rectangle.  This keeps the original typography and art direction
without retyping any copy and removes the in-image CTA without a visible patch.
"""

from __future__ import annotations

from pathlib import Path
import shutil

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[3]
SOURCE_DIR = ROOT / "creative_prototypes" / "round-03"
BASE_DIR = ROOT / "creative_prototypes" / "round-04" / "bases"
PROOF_DIR = ROOT / "creative_prototypes" / "round-08-proof"
PROJECT_DIR = ROOT / "creative_prototypes" / "round-08"
OUTPUT_DIR = PROJECT_DIR / "output"

W, H = 941, 1672

SOURCES = {
    "01A": "01A-lime-grunge-studio.png",
    "01B": "01B-lime-acrylic-aperture.png",
    "01C": "01C-lime-photobooth.png",
    "02A": "02A-pink-geometric.png",
    "02B": "02B-pink-bubble.png",
    "02C": "02C-pink-contact-sheet.png",
    "03A": "03A-dark-violet-studio.png",
    "03B": "03B-dark-chrome-mirror.png",
    "03C": "03C-dark-glass-phone.png",
    "04A": "04A-surreal-blue-phone.png",
    "04B": "04B-surreal-mint-lens.png",
    "04C": "04C-surreal-lavender-portal.png",
    "05A": "05A-red-rec-button.png",
    "05B": "05B-red-light-tunnel.png",
    "05C": "05C-red-camera-aperture.png",
}

# x, y, width, height.  The boxes deliberately include the full shadow/glow.
CTA_BOXES = {
    "01A": (20, 920, 360, 180),
    "01B": (180, 1430, 565, 225),
    "02A": (20, 1290, 405, 200),
    "02B": (255, 1300, 445, 210),
    "02C": (25, 1440, 510, 205),
    "03A": (65, 1350, 815, 285),
    "03B": (25, 1415, 640, 230),
    "03C": (175, 1460, 610, 205),
    "04A": (15, 1350, 450, 235),
    "04B": (5, 1455, 455, 210),
    "05A": (180, 1430, 605, 235),
    "05B": (170, 1430, 610, 240),
    "05C": (185, 1400, 620, 265),
}


def read(path: Path) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(path)
    if image.shape[:2] != (H, W):
        raise ValueError(f"Unexpected dimensions for {path}: {image.shape}")
    return image


def write(path: Path, image: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(path), image, [cv2.IMWRITE_PNG_COMPRESSION, 9]):
        raise RuntimeError(f"Could not write {path}")


def restore_round03_without_cta(creative_id: str) -> np.ndarray:
    original = read(SOURCE_DIR / SOURCES[creative_id])
    clean = read(BASE_DIR / f"{creative_id}.png")

    # A soft difference matte restores the exact original pixels for typography,
    # logos and graphic accents.  Low-level clean-plate texture drift stays on the
    # clean plate, so there are no rectangular repair patches.
    diff = np.max(cv2.absdiff(original, clean), axis=2).astype(np.float32)
    alpha = np.clip((diff - 10.0) / 42.0, 0.0, 1.0)

    x, y, width, height = CTA_BOXES[creative_id]
    alpha[y : y + height, x : x + width] = 0.0

    # One-pixel feathering retains antialiased type edges without creating halos.
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.55)
    alpha[y + 4 : y + height - 4, x + 4 : x + width - 4] = 0.0
    alpha3 = alpha[:, :, None]
    result = clean.astype(np.float32) * (1.0 - alpha3) + original.astype(np.float32) * alpha3
    return np.clip(result, 0, 255).astype(np.uint8)


def render_04c() -> np.ndarray:
    """Move the exact lower copy block above the clean photographic composition."""
    original = read(SOURCE_DIR / SOURCES["04C"])
    clean = read(BASE_DIR / "04C.png")

    # Build a calm lavender header from the clean lower background and softly
    # blend it into the photographic composition; no hard horizontal seam.
    header_sample = clean[930:1540, 0:470]
    header = cv2.resize(header_sample, (W, 720), interpolation=cv2.INTER_CUBIC)
    canvas = np.empty_like(clean)
    canvas[:720] = header
    canvas[720:] = clean[720:]

    visual_y = 610
    visual = clean[: H - visual_y]
    ramp = np.ones((visual.shape[0], 1, 1), dtype=np.float32)
    ramp[:120, 0, 0] = np.linspace(0.0, 1.0, 120)
    dst = canvas[visual_y : visual_y + visual.shape[0]].astype(np.float32)
    canvas[visual_y : visual_y + visual.shape[0]] = np.clip(
        dst * (1.0 - ramp) + visual.astype(np.float32) * ramp, 0, 255
    ).astype(np.uint8)

    # Extract only the original white and deep-blue lettering.  A colour matte
    # avoids carrying any of the old lavender wall texture into the new header.
    copy_roi = (0, 925, 495, 625)
    x, y, width, height = copy_roi
    src = original[y : y + height, x : x + width]
    blue, green, red = cv2.split(src.astype(np.float32))
    minimum = np.minimum(np.minimum(blue, green), red)
    maximum = np.maximum(np.maximum(blue, green), red)
    chroma = maximum - minimum
    white = np.clip((minimum - 225.0) / 24.0, 0.0, 1.0) * np.clip(
        (42.0 - chroma) / 24.0, 0.0, 1.0
    )
    blue_ink = np.clip((blue - 1.45 * np.maximum(green, red) - 18.0) / 55.0, 0.0, 1.0)
    matte = np.maximum(white, blue_ink)
    allowed = np.zeros_like(matte, dtype=np.float32)
    allowed[35:365, :475] = 1.0
    allowed[335:570, :475] = 1.0
    allowed[570:625, :310] = 1.0
    matte *= allowed

    # Remove isolated specular highlights from the old set while retaining every
    # connected letter, including the smaller Europe Agency signature.
    seed = (matte > 0.12).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(seed, 8)
    keep = np.zeros_like(seed)
    for label in range(1, count):
        if stats[label, cv2.CC_STAT_AREA] >= 60:
            keep[labels == label] = 1
    matte *= keep.astype(np.float32)
    matte = cv2.GaussianBlur(matte, (0, 0), 0.35)
    target_x, target_y = 38, 30
    target = canvas[target_y : target_y + height, target_x : target_x + width].astype(np.float32)
    a = matte[:, :, None]
    canvas[target_y : target_y + height, target_x : target_x + width] = np.clip(
        target * (1.0 - a) + src.astype(np.float32) * a, 0, 255
    ).astype(np.uint8)
    return canvas


def make_contact_sheet(ids: list[str]) -> None:
    thumb_w, thumb_h, gap = 282, 501, 10
    sheet = np.full((5 * thumb_h + 6 * gap, 3 * thumb_w + 4 * gap, 3), 17, dtype=np.uint8)
    for index, creative_id in enumerate(ids):
        image = read(OUTPUT_DIR / f"EA-R08-{creative_id}.png")
        thumb = cv2.resize(image, (thumb_w, thumb_h), interpolation=cv2.INTER_AREA)
        x = gap + (index % 3) * (thumb_w + gap)
        y = gap + (index // 3) * (thumb_h + gap)
        sheet[y : y + thumb_h, x : x + thumb_w] = thumb
    cv2.imwrite(str(PROJECT_DIR / "contact-sheet.jpg"), sheet, [cv2.IMWRITE_JPEG_QUALITY, 94])


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    ids = list(SOURCES)
    for creative_id in ids:
        destination = OUTPUT_DIR / f"EA-R08-{creative_id}.png"
        if creative_id == "01C":
            approved = PROOF_DIR / "EA-R08-PROOF-01C.png"
            if not approved.exists():
                raise FileNotFoundError(approved)
            shutil.copy2(approved, destination)
        elif creative_id == "04C":
            write(destination, render_04c())
        else:
            write(destination, restore_round03_without_cta(creative_id))
        print(f"Rendered {destination.name}")
    make_contact_sheet(ids)
    print("Rendered contact-sheet.jpg")


if __name__ == "__main__":
    main()
