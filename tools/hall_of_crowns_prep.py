#!/usr/bin/env python3
"""Prepare the Hall of Crowns photos (one-off; NOT part of the daily Big Cartel sync).

Reads the upright hat photos (Google Drive folder "Hall of Crowns", downloaded to
/workspace/organic-mechanic/hoc-src), softens harsh flash glare, and writes
  assets/images/hall-of-crowns/<id>-400.avif / -400.webp   (grid thumbnails)
  assets/images/hall-of-crowns/<id>-1200.webp              (lightbox view)
plus data/hall_of_crowns.json, which tools/hall_of_crowns.py renders into
/hall-of-crowns/ on every build. The daily build never touches the photos: it only
re-renders the page from the JSON.

Needs numpy + opencv + Pillow with AVIF support (system python3 has them):
  python3 tools/hall_of_crowns_prep.py [--src DIR] [--only NAME ...]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
SITE = ROOT.parent
OUT = SITE / "assets" / "images" / "hall-of-crowns"
DATA = SITE / "data" / "hall_of_crowns.json"
DEFAULT_SRC = Path("/workspace/organic-mechanic/hoc-src")

THUMB_W = 400
FULL_EDGE = 1200  # longest edge of the lightbox image


def reduce_glare(rgb: np.ndarray) -> tuple[np.ndarray, float]:
    """Soften blown-out flash highlights; returns (image, share of pixels touched).

    Only small, near-white, low-saturation blobs are treated (big white areas such as
    walls or white hats are left alone). Inside them the brightness is pulled toward the
    surrounding paint colour while keeping the original texture, so it looks natural.
    """
    h, w = rgb.shape[:2]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    v = hsv[..., 2].astype(np.float32) / 255
    s = hsv[..., 1].astype(np.float32) / 255
    raw = ((v > 0.93) & (s < 0.30)).astype(np.uint8)
    raw = cv2.morphologyEx(raw, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(raw, connectivity=8)
    area = h * w
    mask = np.zeros((h, w), np.uint8)
    for i in range(1, n):
        a = stats[i, cv2.CC_STAT_AREA]
        if 0.0008 * area <= a <= 0.03 * area:
            mask[lab == i] = 1
    share = float(mask.mean())
    # Lots of near-white area means intentional white paint, not flash: leave it alone.
    if share < 0.0008 or share > 0.05:
        return rgb, 0.0
    k = max(5, int(0.012 * max(h, w)) | 1)
    grown = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    sc = 4
    small = cv2.resize(rgb, (w // sc, h // sc), interpolation=cv2.INTER_AREA)
    msmall = cv2.resize(grown, (w // sc, h // sc), interpolation=cv2.INTER_NEAREST)
    fill = cv2.inpaint(small, msmall, 5, cv2.INPAINT_TELEA)
    fill = cv2.GaussianBlur(fill, (0, 0), 3)
    fill = cv2.resize(fill, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    f = rgb.astype(np.float32)
    detail = f - cv2.GaussianBlur(f, (0, 0), max(h, w) * 0.01)
    target = fill + detail * 0.5
    soft = cv2.GaussianBlur(grown.astype(np.float32), (0, 0), max(h, w) * 0.006)
    soft = np.clip(soft * 1.2, 0, 1)[..., None] * 0.65
    out = f * (1 - soft) + target * soft
    # never brighten
    out = np.minimum(out, f)
    return np.clip(out, 0, 255).astype(np.uint8), share


def photo_date(name: str) -> str:
    m = re.match(r"IMG_(\d{4})(\d{2})(\d{2})_", name)
    if m:
        return f"{m[1]}-{m[2]}-{m[3]}"
    m = re.match(r"(?:FB_IMG_)?(\d{10})\d*", Path(name).stem)
    if m:
        try:
            return datetime.fromtimestamp(int(m[1]), timezone.utc).strftime("%Y-%m-%d")
        except (ValueError, OSError):
            pass
    return ""


def process(src: Path, glare: bool = True) -> dict:
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    w0, h0 = im.size
    longest = max(w0, h0)
    if longest > 1800:  # work at a sensible size
        r = 1800 / longest
        im = im.resize((round(w0 * r), round(h0 * r)), Image.LANCZOS)
    rgb = np.array(im)
    share = 0.0
    if glare:
        rgb, share = reduce_glare(rgb)
    im = Image.fromarray(rgb)
    hid = hashlib.md5(src.read_bytes()).hexdigest()[:10]
    OUT.mkdir(parents=True, exist_ok=True)
    full = im.copy()
    full.thumbnail((FULL_EDGE, FULL_EDGE), Image.LANCZOS)
    full.save(OUT / f"{hid}-{FULL_EDGE}.webp", "WEBP", quality=74, method=6)
    th = im.copy()
    th.thumbnail((THUMB_W, THUMB_W * 2), Image.LANCZOS)
    ratio = th.width / th.height
    tw = THUMB_W
    th = im.resize((tw, round(tw / (im.width / im.height))), Image.LANCZOS)
    th.save(OUT / f"{hid}-{THUMB_W}.webp", "WEBP", quality=72, method=6)
    th.save(OUT / f"{hid}-{THUMB_W}.avif", "AVIF", quality=52, speed=6)
    return {
        "id": hid,
        "src": src.name,
        "date": photo_date(src.name),
        "tw": th.width, "th": th.height,
        "fw": full.width, "fh": full.height,
        "glare": round(share, 4),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(DEFAULT_SRC))
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--no-glare", action="store_true")
    ap.add_argument("--out-json", default=str(DATA))
    a = ap.parse_args()
    src = Path(a.src)
    names = sorted(p.name for p in src.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"})
    if a.only:
        names = [n for n in names if n in a.only]
    rows = []
    for i, n in enumerate(names, 1):
        rows.append(process(src / n, glare=not a.no_glare))
        if i % 50 == 0:
            print(f"  {i}/{len(names)}", flush=True)
    old = {}
    if Path(a.out_json).exists():
        old = {r["src"]: r for r in json.loads(Path(a.out_json).read_text(encoding="utf-8")).get("photos", [])}
    for r in rows:
        if old.get(r["src"], {}).get("featured"):
            r["featured"] = old[r["src"]]["featured"]
    Path(a.out_json).write_text(json.dumps({"photos": rows}, indent=1), encoding="utf-8")
    print(f"{len(rows)} photos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
