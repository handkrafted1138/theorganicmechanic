"""Hall of Crowns: renders /hall-of-crowns/ from data/hall_of_crowns.json.

The photos (assets/images/hall-of-crowns/) and data/hall_of_crowns.json are made once by
tools/hall_of_crowns_prep.py and committed. The daily sync only calls
render_hall_of_crowns(), which rewrites hall-of-crowns/index.html from them, so the page is
never dropped or overwritten by a catalog rebuild (same pattern as archive.py).
"""

from __future__ import annotations

import json
from pathlib import Path

import catalog as cat

SITE = cat.SITE
DATA = SITE / "data" / "hall_of_crowns.json"
IMG_URL = "/assets/images/hall-of-crowns"
CONTACT_EMAIL = "theorganicmechanicshop@gmail.com"
EAGER = 6  # first tiles load right away; the rest are lazy


def load_photos() -> list[dict]:
    if not DATA.exists():
        return []
    photos = json.loads(DATA.read_text(encoding="utf-8")).get("photos") or []
    root = SITE / "assets" / "images" / "hall-of-crowns"
    ok = []
    for p in photos:
        hid = p["id"]
        if all((root / f"{hid}-{s}").exists() for s in ("400.avif", "400.webp", "1200.webp")):
            ok.append(p)
    # Featured first (in the order they were picked), then newest photos first.
    feat = sorted((p for p in ok if p.get("featured")), key=lambda p: p["featured"])
    rest = sorted((p for p in ok if not p.get("featured")), key=lambda p: (p.get("date") or "", p["src"]), reverse=True)
    return feat + rest


def render_hall_of_crowns(jinja) -> Path | None:
    photos = load_photos()
    if not photos:
        return None
    n = len(photos)
    tiles = []
    for i, p in enumerate(photos):
        hid = p["id"]
        tiles.append({
            "i": i,
            "n": i + 1,
            "thumb_avif": f"{IMG_URL}/{hid}-400.avif",
            "thumb_webp": f"{IMG_URL}/{hid}-400.webp",
            "full": f"{IMG_URL}/{hid}-1200.webp",
            "tw": p["tw"], "th": p["th"],
            "fw": p["fw"], "fh": p["fh"],
            "ar": round(p["tw"] / p["th"], 4),
            "eager": i < EAGER,
        })
    desc = (
        f"Hall of Crowns: {n} hand-painted hats by William Bowers of The Organic Mechanic in Jacksonville, FL. "
        "Browse the gallery, then commission a hat of your own."
    )
    og_img = f"{cat.SITE_ORIGIN}{tiles[0]['full']}"
    crumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{cat.SITE_ORIGIN}/"},
            {"@type": "ListItem", "position": 2, "name": "Hall of Crowns", "item": f"{cat.SITE_ORIGIN}/hall-of-crowns/"},
        ],
    }
    gallery = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Hall of Crowns: hand-painted hats by William Bowers",
        "url": f"{cat.SITE_ORIGIN}/hall-of-crowns/",
        "description": desc,
        "creator": {"@type": "Person", "name": "William Bowers"},
        "publisher": {"@type": "Organization", "name": "The Organic Mechanic", "url": f"{cat.SITE_ORIGIN}/"},
        "mainEntity": {
            "@type": "ImageGallery",
            "numberOfItems": n,
            "image": [
                {
                    "@type": "ImageObject",
                    "contentUrl": f"{cat.SITE_ORIGIN}{t['full']}",
                    "name": f"Hand-painted hat {t['n']} by William Bowers",
                    "creator": {"@type": "Person", "name": "William Bowers"},
                    "width": t["fw"], "height": t["fh"],
                }
                for t in tiles[:20]
            ],
        },
    }
    html = jinja.get_template("hall_of_crowns.html").render(
        title="Hall of Crowns | Hand-Painted Hats by William Bowers",
        description=desc,
        canonical=f"{cat.SITE_ORIGIN}/hall-of-crowns/",
        og_type="website",
        og_title="Hall of Crowns: hand-painted hats",
        og_image=og_img,
        og_image_alt="A hand-painted hat by William Bowers, The Organic Mechanic",
        body_class="page-hall-of-crowns",
        nav="commissions",
        json_ld=[json.dumps(crumbs, separators=(",", ":")), json.dumps(gallery, separators=(",", ":"))],
        email=CONTACT_EMAIL,
        count=n,
        tiles=tiles,
    )
    dest = SITE / "hall-of-crowns" / "index.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(html, encoding="utf-8")
    return dest
