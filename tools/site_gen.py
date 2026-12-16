"""Render product pages, shop listings, and the sitemap from the scrape catalog."""

from __future__ import annotations

import html as html_lib
import json
import re
from datetime import date
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

import archive as arch
import hall_of_crowns as hoc
import catalog as cat

ROOT = Path(__file__).resolve().parent
SITE = cat.SITE
TODAY = date.today().isoformat()


def env() -> Environment:
    return Environment(
        loader=FileSystemLoader(str(ROOT / "templates")),
        autoescape=select_autoescape(["html"]),
        trim_blocks=True,
        lstrip_blocks=True,
    )


def meta_from_prose(item: dict, title: str) -> str:
    return cat.meta_desc(item, title)


def pictures_for(item: dict, images: list[dict], title: str, section_name: str) -> list[dict]:
    out = []
    sizes = "(max-width: 900px) 100vw, 52vw"
    for i, info in enumerate(images):
        alt = f"{title} — {section_name} by William Bowers" + ("" if i == 0 else f", view {i+1}")
        webp, avif = cat.srcset(info["stem"], ".webp", info), cat.srcset(info["stem"], ".avif", info)
        out.append({
            "html": cat.picture_html(info["stem"], info, alt, sizes, eager=(i == 0), prefer=1200 if i == 0 else 2000),
            "full": cat.largest_webp(info["stem"], info),
            "webp_srcset": webp,
            "avif_srcset": avif,
            "alt": alt,
            "thumb": cat.thumb_url(info["stem"], info),
        })
    return out


def og_image_url(images: list[dict]) -> str:
    if not images:
        return f"{cat.SITE_ORIGIN}/assets/images/brand/og-default.jpg"
    return f"{cat.SITE_ORIGIN}{cat.largest_webp(images[0]['stem'], images[0])}"


def render_product(jinja, item, images, titles, all_items, all_images):
    slug = item["permalink"]
    title = cat.display_title(slug, item["name"], titles)
    section_slug = cat.primary_section(item)
    section = cat.SECTIONS[section_slug]
    sold = item.get("status") == "sold-out"
    pics = pictures_for(item, images, title, section["crumb"])
    desc = meta_from_prose(item, title)
    related_items = [
        p for p in all_items
        if p["permalink"] != slug and cat.in_section(p, section_slug)
    ][:3]
    related = [
        cat.card_html(p, all_images.get(p["permalink"], []), titles, "(max-width: 700px) 50vw, 30vw", section_slug)
        for p in related_items
    ]
    product = {
        "title": title,
        "eyebrow": section["crumb"],
        "on_sale": bool(item.get("on_sale")) and not sold,
        "one_of_one": section_slug == "original-paintings",
        "sold_out": sold,
        "price_label": cat.price_label(item),
        "prose": cat.prose_html(item),
        "specs": cat.specs_for(item, section_slug),
        "buy_url": f"{cat.BUY}/{slug}",
        "buy_label": cat.buy_label(item, section_slug),
        "options_note": cat.options_note(item),
        "pictures": pics,
    }
    ld = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": title,
        "description": desc,
        "image": [og_image_url([im]) for im in images] or [og_image_url([])],
        "sku": f"om-{slug}",
        "brand": {"@type": "Brand", "name": "the Organic Mechanic"},
        "url": f"{cat.SITE_ORIGIN}/product/{slug}/",
        "category": section["crumb"],
        "offers": {
            "@type": "Offer",
            "url": f"{cat.BUY}/{slug}",
            "priceCurrency": "USD",
            "price": f"{float(item.get('price') or 0):.2f}",
            "availability": "https://schema.org/SoldOut" if sold else (
                "https://schema.org/LimitedAvailability" if section_slug == "original-paintings" else "https://schema.org/InStock"
            ),
            "itemCondition": "https://schema.org/NewCondition",
            "seller": {"@type": "Organization", "name": "the Organic Mechanic"},
        },
        "creator": {"@type": "Person", "name": "William Bowers"},
    }
    crumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{cat.SITE_ORIGIN}/"},
            {"@type": "ListItem", "position": 2, "name": "Shop", "item": f"{cat.SITE_ORIGIN}/shop/"},
            {"@type": "ListItem", "position": 3, "name": section["crumb"], "item": f"{cat.SITE_ORIGIN}{section['path']}"},
            {"@type": "ListItem", "position": 4, "name": title, "item": f"{cat.SITE_ORIGIN}/product/{slug}/"},
        ],
    }
    html = jinja.get_template("product.html").render(
        title=f"{title} | O.M.",
        description=desc,
        canonical=f"{cat.SITE_ORIGIN}/product/{slug}/",
        og_type="product",
        og_title=title,
        og_image=og_image_url(images),
        og_image_alt=f"{title} — {section['crumb']} by William Bowers",
        body_class="page-product",
        nav="shop",
        json_ld=[json.dumps(ld, separators=(",", ":")), json.dumps(crumbs, separators=(",", ":"))],
        product=product,
        section=section,
        related=related,
    )
    dest = SITE / "product" / slug / "index.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(html, encoding="utf-8")
    return dest


def render_shop(jinja, section_slug: str | None, items, images, titles):
    if section_slug:
        section = cat.SECTIONS[section_slug]
        filtered = [p for p in items if cat.in_section(p, section_slug)]
        path = SITE / "shop" / section_slug / "index.html"
        url = f"{cat.SITE_ORIGIN}{section['path']}"
        heading, eyebrow, blurb = section["heading"], section["eyebrow"], section["blurb"]
        title, desc = section["meta_title"], section["meta_desc"]
        grid = section["grid"]
        sizes = "(max-width: 700px) 100vw, 46vw" if grid == "grid-2" else "(max-width: 700px) 50vw, 30vw"
    else:
        filtered = list(items)
        path = SITE / "shop" / "index.html"
        url = f"{cat.SITE_ORIGIN}/shop/"
        heading, eyebrow, blurb = "All works.", "The shop", "Originals, prints, handmade jewelry, resin objects, apparel, bags, and home — everything in the studio, in one place."
        title = "Shop Art, Jewelry & Apparel | the Organic Mechanic"
        desc = "Shop original psychedelic paintings, handmade pressed flower resin jewelry, and wearable art by William Bowers."
        grid = "grid"
        sizes = "(max-width: 700px) 50vw, 30vw"
        section = None

    n = len(filtered)
    noun = "piece" if n == 1 else "pieces"
    cards = [
        cat.card_html(p, images.get(p["permalink"], []), titles, sizes, section_slug or cat.primary_section(p))
        for p in filtered
    ]
    html = jinja.get_template("shop.html").render(
        title=title,
        description=desc,
        canonical=url,
        og_type="website",
        og_title=title,
        og_image=f"{cat.SITE_ORIGIN}/assets/images/brand/og-default.jpg",
        og_image_alt="The Organic Mechanic — gold gear and Om seal, Hand Krafted Art",
        body_class="page-shop",
        nav="shop",
        json_ld=[],
        eyebrow=eyebrow,
        heading=heading,
        blurb=blurb,
        count_label=f"{n} {noun}",
        section_slug=section_slug or "",
        grid_class=grid,
        cards=cards,
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(html, encoding="utf-8")
    return path



def write_removed_redirect(slug: str) -> Path:
    """Keep old product URLs from 404ing after a Big Cartel deletion."""
    dest = SITE / "product" / slug / "index.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(
        f"""<!DOCTYPE html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>This piece has left the shop | the Organic Mechanic</title>
  <meta http-equiv="refresh" content="0;url=/shop/">
  <link rel="canonical" href="{cat.SITE_ORIGIN}/shop/">
  <meta name="robots" content="noindex, follow">
</head>
<body>
  <p>This piece is no longer in the shop. <a href="/shop/">Browse the shop</a>.</p>
</body>
</html>
""",
        encoding="utf-8",
    )
    return dest



RELATED_SECTION_RE = re.compile(r"  <section class=\"related\">.*?</section>", re.S)


def related_section_html(item, titles, all_items, all_images):
    slug = item["permalink"]
    section_slug = cat.primary_section(item)
    section = cat.SECTIONS[section_slug]
    related_items = [
        p for p in all_items
        if p["permalink"] != slug and cat.in_section(p, section_slug)
    ][:3]
    cards = [
        cat.card_html(p, all_images.get(p["permalink"], []), titles, "(max-width: 700px) 50vw, 30vw", section_slug)
        for p in related_items
    ]
    if not cards:
        return ""
    inner = "\n      ".join(cards)
    return (
        '  <section class="related">\n'
        '    <div class="section-head">\n'
        '      <h2>You might also love</h2>\n'
        f'      <a class="link-arrow" href="{section["path"]}">More in {section["crumb"]} →</a>\n'
        '    </div>\n'
        '    <div class="grid">\n'
        f'      {inner}\n'
        '    </div>\n'
        '  </section>'
    )


def refresh_related_on_existing(skipped, items, titles, images):
    """Update 'You might also love' on kept product pages without touching editorial copy."""
    by_slug = {p["permalink"]: p for p in items}
    refreshed = []
    for slug in skipped:
        dest = SITE / "product" / slug / "index.html"
        if not dest.exists() or slug not in by_slug:
            continue
        html = dest.read_text(encoding="utf-8")
        new_rel = related_section_html(by_slug[slug], titles, items, images)
        orig = html
        if RELATED_SECTION_RE.search(html):
            html = RELATED_SECTION_RE.sub(new_rel, html, count=1)
        elif new_rel:
            html = html.replace("</article>", new_rel + "\n</article>", 1)
        if html != orig:
            dest.write_text(html, encoding="utf-8")
            refreshed.append(slug)
            print(f"  related {slug}")
    return refreshed



def inject_share_on_product_pages(live_slugs: set[str]) -> list[str]:
    """Add a Share control next to the buy row on existing product pages."""
    updated = []
    for slug in sorted(live_slugs):
        dest = SITE / "product" / slug / "index.html"
        if not dest.exists():
            continue
        page = dest.read_text(encoding="utf-8")
        if 'class="buy-row"' not in page:
            continue
        buy = re.search(r'<div class="buy-row">([\s\S]*?)</div>', page)
        if buy and "data-share" in buy.group(1):
            continue
        title_m = re.search(r"<h1>([^<]+)</h1>", page)
        title = html_lib.unescape(title_m.group(1)).strip() if title_m else slug
        og_m = re.search(r'<meta property="og:image" content="([^"]+)"', page)
        image = og_m.group(1) if og_m else ""
        btn = cat.share_button_html(title, cat.share_page_url(slug), image, variant="pdp")
        new, n = re.subn(
            r'(<div class="buy-row">[\s\S]*?)(\n\s*</div>)',
            lambda m: m.group(1) + "\n          " + btn + m.group(2),
            page,
            count=1,
        )
        if n and new != page:
            dest.write_text(new, encoding="utf-8")
            updated.append(slug)
            print(f"  share {slug}")
    return updated


def upgrade_legacy_product_cards(html: str) -> tuple[str, int]:
    """Turn <a class=\"card\"> into an article with a sibling Share button."""
    pattern = re.compile(
        r'<a class="card" href="(/product/([^"/]+)/)">\s*(.*?)\s*</a>',
        re.S,
    )

    def repl(m: re.Match) -> str:
        href, slug, body = m.group(1), m.group(2), m.group(3)
        tm = re.search(r'<h3 class="card-title">([^<]+)</h3>', body)
        title = html_lib.unescape(tm.group(1)).strip() if tm else slug
        im = re.search(r'<img src="([^"]+)"', body)
        image = ""
        if im:
            src = im.group(1)
            image = src if src.startswith("http") else f"{cat.SITE_ORIGIN}{src}"
        share = cat.share_button_html(title, cat.share_page_url(slug), image, variant="card")
        return (
            f'<article class="card">\n'
            f'<a class="card-link" href="{href}">\n'
            f"{body}\n"
            f"</a>\n"
            f"{share}\n"
            f"</article>"
        )

    return pattern.subn(repl, html)


def upgrade_static_product_cards() -> list[str]:
    """Keep share buttons on homepage / other static listing cards the daily sync leaves in place."""
    updated = []
    skip_top = {"product", "archive", "tools", "assets"}
    for path in sorted(SITE.rglob("*.html")):
        rel = path.relative_to(SITE)
        if rel.parts and rel.parts[0] in skip_top:
            continue
        page = path.read_text(encoding="utf-8")
        if '<a class="card" href="/product/' not in page:
            continue
        new, n = upgrade_legacy_product_cards(page)
        if n:
            path.write_text(new, encoding="utf-8")
            updated.append(str(rel))
            print(f"  share cards {rel} ({n})")
    return updated


def write_sitemap(items):
    urls = [
        ("/", "1.0"),
        ("/shop/", "0.8"),
    ]
    for slug in cat.SECTION_ORDER:
        urls.append((cat.SECTIONS[slug]["path"], "0.8"))
    for item in items:
        urls.append((f"/product/{item['permalink']}/", "0.8"))
    static = [
        "/archive/",
        "/hall-of-crowns/",
        "/about/", "/commissions/", "/design-your-hat/", "/live-painting/", "/faq/", "/contact/",
        "/policies/", "/policies/shipping/", "/policies/returns/",
        "/custom-pet-pillow/",
    ]
    for u in static:
        urls.append((u, "0.6"))
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for path, pri in urls:
        lines.append(
            f"  <url><loc>{cat.SITE_ORIGIN}{path}</loc><lastmod>{TODAY}</lastmod><priority>{pri}</priority></url>"
        )
    lines.append("</urlset>")
    dest = SITE / "sitemap.xml"
    dest.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return dest


def generate_catalog(
    force_images: bool = False,
    overwrite_pages: bool = False,
    changed_slugs: set[str] | None = None,
    site_dir: Path | None = None,
    scrape_dir: Path | None = None,
) -> dict:
    """Optimize product images, render product + shop pages, refresh the sitemap.

    Static pages (about, contact, faq, commissions, policies, custom pet pillow,
    404) and the homepage (index.html / hero) are left in place. The hero is
    applied separately by build.py after this runs.

    By default, existing product pages are kept (so editorial copy is not
    rewritten). New slugs, slugs in changed_slugs, and --rebuild-pages
    overwrite. Shop listings, the sitemap, the Past Works Archives page, and redirects
    for retired slugs always refresh. Retired slugs in tools/retired_slugs.json
    are excluded from shop listings, counts, and the sitemap.
    """
    if site_dir is not None:
        global SITE
        SITE = Path(site_dir)
        cat.SITE = SITE
        cat.PRODUCT_IMG_DIR = SITE / "assets" / "images" / "products"
    if scrape_dir is not None:
        cat.SCRAPE = Path(scrape_dir)
        cat.SCRAPE_IMG_DIR = cat.SCRAPE / "images" / "products"

    titles = cat.load_titles()
    catalog_items = cat.load_products()
    # Sold-out products move to the Past Works Archives automatically.
    auto_sync = arch.sync_sold_out_archive(catalog_items)
    retired = cat.load_retired_slugs()
    items = [p for p in catalog_items if p.get("permalink") not in retired]
    images: dict[str, list] = {}
    # Pieces that were auto-archived and are available again need their product page back.
    changed_slugs = (set(changed_slugs or []) | set(auto_sync.get("restored") or [])) - retired
    for item in items:
        slug = item["permalink"]
        dest = SITE / "product" / slug / "index.html"
        is_new_or_changed = overwrite_pages or (not dest.exists()) or (slug in changed_slugs)
        print(f"  images {slug} ...")
        images[slug] = cat.optimize_item_images(
            item, force=force_images, encode=is_new_or_changed or force_images
        )

    jinja = env()
    written = []
    skipped = []
    live_slugs = {item["permalink"] for item in items}
    for item in items:
        slug = item["permalink"]
        dest = SITE / "product" / slug / "index.html"
        should = overwrite_pages or (not dest.exists()) or (slug in changed_slugs)
        if not should:
            skipped.append(slug)
            continue
        written.append(render_product(jinja, item, images[item["permalink"]], titles, items, images))
        print(f"  product {slug}")

    # Always refresh listings, sitemap, archive page, and retired-product redirects
    # so a daily sync cannot put archived slugs back in the shop.
    written.append(render_shop(jinja, None, items, images, titles))
    for slug in cat.SECTION_ORDER:
        written.append(render_shop(jinja, slug, items, images, titles))
        print(f"  shop {slug}")
    written.append(write_sitemap(items))
    print("  sitemap")
    written.append(arch.render_archive(jinja))
    print("  archive")
    hoc_page = hoc.render_hall_of_crowns(jinja)
    if hoc_page:
        written.append(hoc_page)
        print("  hall of crowns")
    for dest in arch.write_retired_redirects(jinja):
        written.append(dest)
        print(f"  redirect {dest.parent.name}")
    for dest in refresh_home_featured(items, titles, images):
        written.append(dest)
    for slug in refresh_related_on_existing(skipped, items, titles, images):
        written.append(SITE / "product" / slug / "index.html")
    for slug in inject_share_on_product_pages(live_slugs):
        written.append(SITE / "product" / slug / "index.html")
    for rel in upgrade_static_product_cards():
        written.append(SITE / rel)
    removed = []
    product_root = SITE / "product"
    if product_root.exists():
        for folder in sorted(product_root.iterdir()):
            if (
                folder.is_dir()
                and folder.name not in live_slugs
                and folder.name not in retired
                and (folder / "index.html").exists()
            ):
                written.append(write_removed_redirect(folder.name))
                removed.append(folder.name)
                print(f"  redirect removed {folder.name}")
    refresh_listings = True
    return {
        "products": len(items),
        "retired": sorted(retired),
        "written": [str(p) for p in written],
        "skipped_existing": skipped,
        "listings_refreshed": refresh_listings,
        "removed_redirects": removed,
        "slugs": sorted(live_slugs),
    }


def refresh_home_featured(items, titles, images) -> list[Path]:
    """Homepage 'Featured originals': swap archived/sold pieces for available originals.

    The homepage is otherwise left as-is by the daily sync. Cards that link to a
    piece no longer in the shop (archived, sold out, or removed) are replaced by
    the next available original painting not already featured.
    """
    path = SITE / "index.html"
    if not path.exists():
        return []
    page = path.read_text(encoding="utf-8")
    marker = "<h2>Featured originals</h2>"
    if marker not in page:
        return []
    start = page.index(marker)
    grid_start = page.index('<div class="grid', start)
    end = page.index("</section>", grid_start)
    section = page[grid_start:end]
    by_slug = {p["permalink"]: p for p in items}
    card_re = re.compile(r'<article class="card">.*?</article>', re.S)
    cards = card_re.findall(section)
    if not cards:
        return []

    def card_slug(card: str) -> str:
        m = re.search(r'href="/product/([^/"]+)/"', card)
        return m.group(1) if m else ""

    def ok(s: str) -> bool:
        return s in by_slug and by_slug[s].get("status") != "sold-out"

    featured = [card_slug(c) for c in cards]
    if all(ok(s) for s in featured):
        return []
    kept = [s for s in featured if ok(s)]
    pool = [
        p["permalink"] for p in items
        if cat.primary_section(p) == "original-paintings"
        and p.get("status") != "sold-out"
        and p["permalink"] not in kept
    ]
    replacements: dict[int, str | None] = {}
    for i, slug in enumerate(featured):
        if ok(slug):
            continue
        if not pool:
            print(f"  home featured: dropped {slug} (no replacement available)")
            replacements[i] = None
            continue
        repl = pool.pop(0)
        kept.append(repl)
        replacements[i] = cat.card_html(by_slug[repl], images.get(repl) or [], titles, "(max-width: 700px) 100vw, 46vw", "original-paintings")
        print(f"  home featured: {slug} -> {repl}")
    out = []
    pos = 0
    for i, m in enumerate(card_re.finditer(section)):
        out.append(section[pos:m.start()])
        if i in replacements:
            if replacements[i] is not None:
                out.append(replacements[i])
        else:
            out.append(m.group(0))
        pos = m.end()
    out.append(section[pos:])
    new_section = "".join(out)
    if new_section != section:
        path.write_text(page[:grid_start] + new_section + page[end:], encoding="utf-8")
        return [path]
    return []
