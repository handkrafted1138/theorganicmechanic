# Site generator

Source for the Organic Mechanic GitHub Pages site (the parent of this folder).

This used to live in `/workspace/organic-mechanic/build/`, which a box reset
wipes (the reserved name `build`, and also dot-directories like `.venv`). It
now lives *inside the repo* so a reset cannot delete the generator.

## Command (daily Big Cartel sync)

```bash
/workspace/organic-mechanic/venv-site/bin/python /workspace/organic-mechanic/site/tools/build.py
```

That fetches `https://theorganicmechanic.bigcartel.com/products.json`, rebuilds
new or changed product pages and shop listings, then re-applies the homepage
hero last so a catalog rebuild cannot wipe it.

Hero-only:

```bash
/workspace/organic-mechanic/venv-site/bin/python /workspace/organic-mechanic/site/tools/build.py --hero-only
```

The slideshow is defined in `hero_config.py`. Product display-title overrides
are in `display_titles.json`. Scrape cache and full-resolution downloads live
outside the repo at `/workspace/organic-mechanic/scrape/`. Print masters used
by the hero live under `/workspace/prints2/masters/` (and a few other local
paths named in `hero_config.py`).

The Python environment is `/workspace/organic-mechanic/venv-site` (not `.venv`,
which is also wiped on reset). Recreate it with:

```bash
python3 -m venv /workspace/organic-mechanic/venv-site
/workspace/organic-mechanic/venv-site/bin/pip install jinja2 pillow pillow-avif-plugin
```

## Past Works Archives

Retired products are listed in `retired_slugs.json`. The daily sync excludes
them from shop listings, category pages, counts, and the sitemap, and writes
redirects from `/product/<slug>/` to `/archive/`. The archive page is generated
from `../data/archive.json` (names, descriptions, prices, categories) and
full-resolution photographs in `../assets/images/archive/<slug>/`.

Do not remove a slug from `retired_slugs.json` without also deciding whether
it should return to the live shop.

**Automatic archiving.** Every build also archives any product whose Big Cartel
status is `sold-out`: its name, description, price, category and photographs are
saved to `../data/archive_auto.json` and `../assets/images/archive/<slug>/`, it is
treated as retired (hidden from shop, categories, counts, sitemap; `/product/<slug>/`
redirects to `/archive/`), and it is listed on `/archive/` after the manual entries.
If a sold item's Big Cartel description is empty or only "Sold", the last good
description is kept (stored archive text, else the site's product page text, else
a built-in override such as the Cherry Blossom Jewelry Box). An auto-archived piece
that is listed as available again on Big Cartel returns to the shop on the next build.
Manual entries in `../data/archive.json` are never changed by this.

## Hall of Crowns (`/hall-of-crowns/`)

Gallery of hand-painted hats. Photos live in `../assets/images/hall-of-crowns/`
(`<id>-400.avif/.webp` grid thumbnails, `<id>-1200.webp` lightbox image) and the list, order and
sizes are in `../data/hall_of_crowns.json`. Every build calls `hall_of_crowns.render_hall_of_crowns()`
(from `site_gen.generate_catalog`), which rewrites `hall-of-crowns/index.html` from
`templates/hall_of_crowns.html`, so the daily sync cannot drop or overwrite the page, and the
sitemap entry is in `write_sitemap`. Styles: `assets/css/hall-of-crowns.css`; lightbox:
`assets/js/hall-of-crowns.js`.

To add or replace photos, put the upright originals in `/workspace/organic-mechanic/hoc-src/` and run
`python3 tools/hall_of_crowns_prep.py` with the system python (needs numpy and opencv). It softens flash
glare, writes the three image sizes, and keeps any `featured` ranks already in the JSON. Set
`"featured": 1, 2, ...` on a photo to pin it near the top; everything else is newest first.

## Live painting bookings form (`/live-painting/`)

Static page, hand-edited HTML (`live-painting/index.html`); styles `.codex-*` in `assets/css/style.css`; behavior in
`assets/js/main.js` ("Live Painting Bookings form"). Art assets (Flower of Life, Metatron's cube, star chart,
constellations, quill) are SVGs in `assets/images/codex/`.

**Delivery today: mailto.** Pressing "Sign & Send" composes an email to theorganicmechanicshop@gmail.com in the
visitor's own email app. Nothing is stored or sent until the visitor presses Send. Needs no account.

**Optional upgrade to straight-to-inbox (needs a one-time activation):** FormSubmit (formsubmit.co) needs no account,
but the first submission triggers an email to the studio address with a confirm button. After William clicks it,
FormSubmit gives a private alias endpoint. Put it in `data-endpoint` on the `<form data-booking-form>` tag, e.g.
`data-endpoint="https://formsubmit.co/ajax/<alias-from-the-activation-email>"`. The script posts the request there and
falls back to mailto if it fails. Until `data-endpoint` is set, leave it empty.

## Optional photo slots

`<figure data-optional-photo="/assets/images/about/live-painting.jpg" data-alt="...">` stays hidden until that file
exists, then shows itself (About page portrait, bookings-page gallery). Files: `live-painting.jpg`,
`live-painting-2.jpg`, `live-painting-3.jpg` in `assets/images/about/`.

## Blog

Posts live in `../content/blog/*.md` (front matter + Markdown). `tools/blog.py` builds
`/blog/`, one page per published post, `/blog/feed.xml`, the sitemap and llms.txt entries and
the Blog nav/footer links; `build.py` runs it as its last step (or alone with `--blog-only`).
Posts with `draft: true` (or a future date) are not built. See `BLOG_ROUTINE.md` for exactly how to
add, preview and publish a post.

## Design Your Hat (/design-your-hat/)

Static page, hand-edited HTML (`design-your-hat/index.html`). Styles live in `assets/css/hat-builder.css` and the
behavior in `assets/js/hat-builder.js`, kept separate from style.css/main.js. No dependencies. The build leaves the page
alone, and `write_sitemap()` in `site_gen.py` lists `/design-your-hat/`, so the daily sync keeps it in the sitemap.

- SVG hat diagram drawn in JS (snapback, trucker, fitted, dad, bucket) with Front/Right/Back/Left/Top/Under views.
  Panels are keyboard-focusable toggle buttons, and a checkbox list mirrors them.
- The design is saved in localStorage (`om.hatbuilder.v1`) and shareable via `#design=<base64 json>`. Testing helpers:
  `?step=2`, `?view=back`, `?select=front-left,brim-top`.
- **Delivery:** a normal multipart POST to `https://formsubmit.co/theorganicmechanicshop@gmail.com`, so FormSubmit
  emails the design snapshot (`hat-design.png`, drawn in the browser) and any reference photos as attachments (10 MB
  total). `_next` brings the visitor back to `/design-your-hat/?sent=1` (thank-you state). The first real submission
  to that address triggers FormSubmit's one-time activation email, which William has to confirm.
- Do not test by submitting the live form (it emails William). Stub `HTMLFormElement.prototype.submit` in a headless
  browser instead.
