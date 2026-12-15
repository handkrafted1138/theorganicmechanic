"""Past Works Archives: static data, page render, and product-URL redirects."""

from __future__ import annotations

import json
import re
from html import escape
from pathlib import Path

import catalog as cat

ROOT = Path(__file__).resolve().parent
SITE = cat.SITE
ARCHIVE_DATA = SITE / "data" / "archive.json"
RETIRED_PATH = ROOT / "retired_slugs.json"
ARCHIVE_IMG = SITE / "assets" / "images" / "archive"
BANNER = (
    "If any of these past works speak to you let me know and "
    "I'll pull it out of the archives for you."
)
CONTACT_EMAIL = "theorganicmechanicshop@gmail.com"

SLUG_ORDER = [
    "choose-your-path",
    "ghostwhispers",
    "cant-put-my-thumb-on-it",
    "zeus-the-dog",
    "pendants",
    "in-the-depths-shower-curtian",
    "tapered-stainless-steel-tumbler",
    "higher-horizons-tapered-stainless-steel-tumbler",
    "tellie-ellie-tapered-stainless-steel-tumbler",
]


def load_retired_slugs() -> set[str]:
    """Manually retired slugs plus products archived automatically (sold out)."""
    if not RETIRED_PATH.exists():
        base = set(SLUG_ORDER)
    else:
        data = json.loads(RETIRED_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            base = set(data.get("slugs") or SLUG_ORDER)
        elif isinstance(data, list):
            base = set(data)
        else:
            base = set(SLUG_ORDER)
    return base | auto_archived_slugs()


def load_archive() -> dict:
    """Manual archive entries (data/archive.json) followed by auto-archived sold-out items."""
    if not ARCHIVE_DATA.exists():
        raise FileNotFoundError(f"archive data missing: {ARCHIVE_DATA}")
    data = json.loads(ARCHIVE_DATA.read_text(encoding="utf-8"))
    manual = list(data.get("items") or [])
    seen = {i.get("slug") for i in manual}
    auto = [i for i in load_auto_archive().get("items") or [] if i.get("slug") not in seen]
    merged = dict(data)
    merged["items"] = manual + auto
    return merged


def shop_items(items: list[dict]) -> list[dict]:
    retired = load_retired_slugs()
    return [p for p in items if p.get("permalink") not in retired]


def _picture_html(pic: dict, alt: str, sizes: str, eager: bool = False) -> str:
    avif = pic.get("avif_srcset") or ""
    webp = pic.get("webp_srcset") or ""
    src = pic.get("src") or pic.get("full")
    w, h = pic.get("width") or "", pic.get("height") or ""
    loading = "eager" if eager else "lazy"
    parts = ["<picture>"]
    if avif:
        parts.append(f'  <source type="image/avif" srcset="{avif}" sizes="{sizes}">')
    if webp:
        parts.append(f'  <source type="image/webp" srcset="{webp}" sizes="{sizes}">')
    parts.append(
        f'  <img src="{src}" alt="{escape(alt, quote=True)}" width="{w}" height="{h}" '
        f'loading="{loading}" decoding="async">'
    )
    parts.append("</picture>")
    return "\n".join(parts)


def pictures_for(item: dict) -> list[dict]:
    title = item.get("display_name") or item.get("name") or item["slug"]
    out = []
    images = item.get("images") or []
    sizes = "(max-width: 900px) 100vw, 42vw"
    for i, pic in enumerate(images):
        alt = f"{title}" + ("" if i == 0 else f", view {i + 1}")
        src = pic.get("src") or pic.get("full")
        out.append({
            "html": _picture_html(pic, alt, sizes, eager=(i == 0)),
            "full": pic.get("full") or src,
            "webp_srcset": pic.get("webp_srcset") or "",
            "avif_srcset": pic.get("avif_srcset") or "",
            "alt": alt,
            "thumb": src,
        })
    return out


def render_archive(jinja) -> Path:
    data = load_archive()
    items = []
    for item in data.get("items") or []:
        row = dict(item)
        row["pictures"] = pictures_for(item)
        items.append(row)
    n = len(items)
    noun = "piece" if n == 1 else "pieces"
    email = data.get("email") or CONTACT_EMAIL
    socials = data.get("socials") or []
    crumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{cat.SITE_ORIGIN}/"},
            {"@type": "ListItem", "position": 2, "name": "Past Works Archives", "item": f"{cat.SITE_ORIGIN}/archive/"},
        ],
    }
    html = jinja.get_template("archive.html").render(
        title="Past Works Archives | the Organic Mechanic",
        description=(
            "Past works from The Organic Mechanic — paintings, handmade objects, "
            "and pieces that have left the shop, kept in the studio archives."
        ),
        canonical=f"{cat.SITE_ORIGIN}/archive/",
        og_type="website",
        og_title="Past Works Archives",
        og_image=f"{cat.SITE_ORIGIN}/assets/images/brand/og-default.jpg",
        og_image_alt="The Organic Mechanic — gold gear and Om seal, Hand Krafted Art",
        body_class="page-archive",
        nav="archive",
        json_ld=[json.dumps(crumbs, separators=(",", ":"))],
        email=email,
        socials=socials,
        banner=data.get("banner") or BANNER,
        count_label=f"{n} {noun}",
        items=items,
    )
    dest = cat.SITE / "archive" / "index.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(html, encoding="utf-8")
    return dest


def write_product_redirect(jinja, slug: str, title: str | None = None) -> Path:
    dest = cat.SITE / "product" / slug / "index.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    name = title or slug
    html = jinja.get_template("redirect.html").render(
        title=f"{name} has been archived",
        description=f"{name} has moved to the Past Works Archives.",
        canonical=f"{cat.SITE_ORIGIN}/archive/#{slug}",
        og_type="website",
        og_title=f"{name} — Past Works Archives",
        og_image=f"{cat.SITE_ORIGIN}/assets/images/brand/og-default.jpg",
        og_image_alt="The Organic Mechanic — gold gear and Om seal, Hand Krafted Art",
        body_class="page-archive-redirect",
        nav="archive",
        json_ld=[],
        redirect_to=f"/archive/#{slug}",
    )
    dest.write_text(html, encoding="utf-8")
    return dest


def write_retired_redirects(jinja) -> list[Path]:
    data = load_archive()
    titles = {item["slug"]: item.get("display_name") or item.get("name") for item in data.get("items") or []}
    written = []
    for slug in load_retired_slugs():
        written.append(write_product_redirect(jinja, slug, titles.get(slug)))
    return written



# ---------------------------------------------------------------------------
# Automatic archiving of sold-out Big Cartel products.
#
# Any product whose Big Cartel status is "sold-out" is copied into
# data/archive_auto.json (with its photographs saved under
# assets/images/archive/<slug>/) during the daily build, and treated as
# retired: hidden from shop listings, categories, counts and the sitemap,
# with /product/<slug>/ redirected to /archive/. Manual entries in
# data/archive.json and tools/retired_slugs.json keep working unchanged.
# An auto-archived piece that is listed again as available on Big Cartel
# goes back to the shop on the next build.
# ---------------------------------------------------------------------------

import shutil
from datetime import date

AUTO_ARCHIVE_DATA = SITE / "data" / "archive_auto.json"
ARCHIVE_URL = "/assets/images/archive"

# Descriptions to use when a sold item's Big Cartel text is only "Sold" and no
# earlier good description was stored.
DESCRIPTION_OVERRIDES = {
    "jewelry-box": "<p>Cherry Blossom Jewelry Box by William Bowers for the Organic Mechanic.</p>",
}

_SOLD_WORDS = {"sold", "soldout", "sold out"}


def _plain(html_text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html_text or "")
    text = text.replace("&nbsp;", " ").replace("\u200b", "")
    return re.sub(r"\s+", " ", text).strip()


def is_placeholder_description(html_text: str) -> bool:
    """True when a description is empty or only says 'Sold' (e.g. 'Sold!')."""
    text = _plain(html_text).lower().strip(" .!:;,-–—")
    return (not text) or text in _SOLD_WORDS


def load_auto_archive() -> dict:
    if not AUTO_ARCHIVE_DATA.exists():
        return {"note": "Sold-out Big Cartel products archived automatically by the daily build.", "items": []}
    return json.loads(AUTO_ARCHIVE_DATA.read_text(encoding="utf-8"))


def save_auto_archive(data: dict) -> None:
    AUTO_ARCHIVE_DATA.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    if not AUTO_ARCHIVE_DATA.exists() or AUTO_ARCHIVE_DATA.read_text(encoding="utf-8") != text:
        AUTO_ARCHIVE_DATA.write_text(text, encoding="utf-8")


def auto_archived_slugs() -> set[str]:
    """Auto-archived slugs, minus any that are also manual archive entries."""
    manual = set()
    if ARCHIVE_DATA.exists():
        manual = {i.get("slug") for i in json.loads(ARCHIVE_DATA.read_text(encoding="utf-8")).get("items") or []}
    return {i["slug"] for i in load_auto_archive().get("items") or [] if i.get("slug")} - manual


def _image_key(rec: dict) -> str:
    return (rec.get("source_url") or rec.get("full_res_url") or "").split("?")[0]


def _source_path(rec: dict, slug: str, index: int):
    src = Path(rec.get("local_path") or "")
    if src.is_file():
        return src
    alt = cat.SCRAPE_IMG_DIR / (rec.get("filename") or src.name)
    if alt.is_file():
        return alt
    stem = f"{slug}__{int(index):02d}"
    best = None
    for p in cat.PRODUCT_IMG_DIR.glob(f"{stem}--*.jpg"):
        m = re.search(r"--(\d+)\.jpg$", p.name)
        if m and (best is None or int(m.group(1)) > best[0]):
            best = (int(m.group(1)), p)
    return best[1] if best else None


def _save(im, dest: Path, **kw) -> None:
    tmp = dest.with_suffix(dest.suffix + ".tmp")
    im.save(tmp, **kw)
    tmp.replace(dest)


def build_archive_images(item: dict) -> list[dict]:
    """Save full-resolution copies + responsive variants, in the archive.json image format."""
    slug = item["permalink"]
    out_dir = ARCHIVE_IMG / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    records = []
    keep: set[str] = set()
    for n, rec in enumerate(item.get("images") or [], start=1):
        index = rec.get("index") or n
        src = _source_path(rec, slug, index)
        if src is None:
            print(f"  archive: missing image for {slug} #{index}")
            continue
        parts = src.stem.split("__", 2)
        base = parts[-1] if len(parts) == 3 else src.stem
        base = re.sub(r"[^A-Za-z0-9._-]+", "-", base).strip("-") or slug
        name = f"{int(index):02d}-{base}"
        full = out_dir / f"{name}.jpg"
        with cat._open_rgb(src) as original:
            w, h = original.size
            if not full.exists():
                if src.suffix.lower() in (".jpg", ".jpeg"):
                    shutil.copyfile(src, full)
                else:
                    _save(original, full, format="JPEG", quality=92, optimize=True)
            keep.add(full.name)
            webp_ws = {x for x in (800, 1600) if x < w}
            webp_ws.add(min(w, 1600))
            jpg_w = min(1200, w)
            variants: dict[str, dict] = {}
            for tw in sorted(webp_ws | {jpg_w}):
                resized = cat._fit_width(original, tw)
                entry = variants.setdefault(str(tw), {})
                if tw in webp_ws:
                    for ext, kw in ((".webp", dict(format="WEBP", quality=86, method=6)),
                                    (".avif", dict(format="AVIF", quality=62))):
                        dest = out_dir / f"{name}--{tw}{ext}"
                        if not dest.exists():
                            try:
                                _save(resized, dest, **kw)
                            except Exception as exc:
                                if ext == ".avif":
                                    print(f"  archive: avif skipped {dest.name}: {exc}")
                                    continue
                                raise
                        if dest.exists():
                            entry[ext] = dest.name
                            keep.add(dest.name)
                if tw == jpg_w:
                    dest = out_dir / f"{name}--{tw}.jpg"
                    if not dest.exists():
                        _save(resized, dest, format="JPEG", quality=90, optimize=True, progressive=True)
                    entry[".jpg"] = dest.name
                    keep.add(dest.name)
                resized.close()
        prefix = f"{ARCHIVE_URL}/{slug}/"

        def srcset(ext: str) -> str:
            return ", ".join(
                f"{prefix}{files[ext]} {tw}w"
                for tw, files in sorted(variants.items(), key=lambda kv: int(kv[0]))
                if ext in files
            )

        records.append({
            "file": full.name,
            "path": prefix + full.name,
            "width": w,
            "height": h,
            "bytes": full.stat().st_size,
            "src": prefix + variants[str(jpg_w)][".jpg"],
            "full": prefix + full.name,
            "webp_srcset": srcset(".webp"),
            "avif_srcset": srcset(".avif"),
            "variants": variants,
            "source_key": _image_key(rec),
        })
    for p in out_dir.iterdir():
        if p.is_file() and p.name not in keep and not p.name.endswith(".tmp"):
            p.unlink()
    return records


def _price_label(item: dict) -> str:
    value = item.get("price")
    if value is None:
        value = item.get("price_min") or 0
    return cat.fmt_price(value)


def description_from_product_page(slug: str) -> str:
    """Last description shown on the site's own product page (before it becomes a redirect)."""
    page = SITE / "product" / slug / "index.html"
    if not page.exists():
        return ""
    html_text = page.read_text(encoding="utf-8")
    if "page-archive-redirect" in html_text or 'http-equiv="refresh"' in html_text:
        return ""
    start = html_text.find('<div class="prose">')
    if start < 0:
        return ""
    start += len('<div class="prose">')
    # Walk nested <div>s to find the matching close.
    depth, pos = 1, start
    import re as _re
    for m in _re.finditer(r"<div\b|</div>", html_text[start:]):
        depth += 1 if m.group(0) != "</div>" else -1
        if depth == 0:
            pos = start + m.start()
            break
    body = html_text[start:pos].strip()
    return "" if is_placeholder_description(body) else body


def _manual_retired() -> set[str]:
    if not RETIRED_PATH.exists():
        return set(SLUG_ORDER)
    rd = json.loads(RETIRED_PATH.read_text(encoding="utf-8"))
    if isinstance(rd, dict):
        return set(rd.get("slugs") or SLUG_ORDER)
    if isinstance(rd, list):
        return set(rd)
    return set(SLUG_ORDER)


def sync_sold_out_archive(products: list[dict]) -> dict:
    """Archive every sold-out product; restore auto-archived ones that are back on sale."""
    manual = set()
    if ARCHIVE_DATA.exists():
        manual = {i.get("slug") for i in json.loads(ARCHIVE_DATA.read_text(encoding="utf-8")).get("items") or []}
    retired_manual = _manual_retired()
    data = load_auto_archive()
    existing = {i["slug"]: i for i in data.get("items") or []}
    titles = cat.load_titles()
    by_slug = {p.get("permalink"): p for p in products}
    added, restored, refreshed = [], [], []

    for slug, item in by_slug.items():
        if not slug or slug in manual or slug in retired_manual:
            continue
        if item.get("status") != "sold-out":
            continue
        prev = existing.get(slug)
        desc_html = item.get("description_html") or ""
        if is_placeholder_description(desc_html):
            if prev and not is_placeholder_description(prev.get("description_html") or ""):
                desc_html = prev["description_html"]
                desc_text = prev.get("description_text") or _plain(desc_html)
            elif description_from_product_page(slug):
                desc_html = description_from_product_page(slug)
                desc_text = _plain(desc_html)
            elif slug in DESCRIPTION_OVERRIDES:
                desc_html = DESCRIPTION_OVERRIDES[slug]
                desc_text = _plain(desc_html)
            else:
                desc_html, desc_text = "", ""
        else:
            desc_text = item.get("description_text") or _plain(desc_html)

        keys = [_image_key(r) for r in item.get("images") or []]
        prev_imgs = (prev or {}).get("images") or []
        need_images = (
            prev is None
            or [im.get("source_key") for im in prev_imgs] != keys
            or not prev_imgs
            or not all((SITE / (im.get("full") or "/x").lstrip("/")).exists() for im in prev_imgs)
        )
        images = build_archive_images(item) if need_images else prev_imgs
        cats_ = [{"name": c.get("name"), "permalink": c.get("permalink")} for c in item.get("categories") or []]
        entry = {
            "slug": slug,
            "name": item.get("name") or slug,
            "display_name": cat.display_title(slug, item.get("name") or "", titles),
            "description_html": desc_html,
            "description_text": desc_text,
            "category": cats_[0]["name"] if cats_ else "",
            "categories": cats_,
            "price": item.get("price"),
            "price_label": _price_label(item),
            "status": "sold-out",
            "source_url": f"https://theorganicmechanic.bigcartel.com/product/{slug}",
            "archived_on": (prev or {}).get("archived_on") or date.today().isoformat(),
            "auto": True,
            "images": images,
        }
        if prev is None:
            added.append(slug)
        elif prev != entry:
            refreshed.append(slug)
        existing[slug] = entry

    for slug in list(existing):
        p = by_slug.get(slug)
        if p is not None and p.get("status") == "active":
            existing.pop(slug)
            restored.append(slug)

    order = [i["slug"] for i in data.get("items") or [] if i["slug"] in existing]
    order += [s for s in existing if s not in order]
    data["items"] = [existing[s] for s in order]
    save_auto_archive(data)
    for slug in added + refreshed:
        print(f"  auto-archive {slug}")
    for slug in restored:
        print(f"  un-archive (available again) {slug}")
    return {"added": added, "refreshed": refreshed, "restored": restored}
