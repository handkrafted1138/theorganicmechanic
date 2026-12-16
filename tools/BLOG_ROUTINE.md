# Blog routine: how to add a post

Instructions for the scheduled job (and anyone else) that writes posts for
https://theorganicmechanic.shop/blog/. Follow it exactly. Posts are plain
Markdown files; the build turns them into pages, the RSS feed, sitemap entries
and llms.txt entries.

Paths below are relative to the site repo, `/workspace/organic-mechanic/site`
(or your own worktree of it). Python is
`/workspace/organic-mechanic/venv-site/bin/python`.

## 0. Ground rules

- **William approves before anything is published.** Write every new post with
  `draft: true`. A draft is never built into the public site (not in /blog/, the
  feed, the sitemap or llms.txt). Only flip it to `draft: false` after William says so.
- **Work on a branch** (for example `blog-YYYY-MM-DD`), never straight on `main`,
  other jobs edit this repo too. Do not push `main` or publish without approval.
- **Do not invent anything.** No made-up dates, lineups, quotes, awards, press,
  prices or personal stories. Every outside fact needs a source link you opened
  this run. If you cannot confirm something, leave it out or say you could not confirm it.
- **Write in your own words.** Never paste or lightly reword text from a source. Short
  quotes (one sentence at most) are fine if they are in quotation marks, exact and linked.
- Brand facts you may use (from the site's llms.txt): William Bowers is a visionary,
  psychedelic and fractal artist in **Jacksonville, FL** (say "Jacksonville, FL"), working in
  acrylic, resin and pyrography. He paints live at music festivals (Purple Hatter's Ball,
  Aura Music & Arts Festival, Bear Creek Music & Arts Festival, Suwannee Hulaween, Gratifly
  Music & Arts Festival, Big & Hearty, Blackwater Music and Arts Festival) and paints hats on
  commission. He believes fractals show up in everything. Commissions and live painting are
  priced by size and scope, travel by where, when and what is needed. **Never publish
  prices.** Bookings: https://theorganicmechanic.shop/live-painting/ or
  theorganicmechanicshop@gmail.com. Do not claim awards, press or testimonials.
- Brand name: The Organic Mechanic, HandKrafted Productions. Outreach or sign-offs use
  "Will Bowers of Handkrafted Productions".
- Do not state whether a festival is running, cancelled or has dates unless an official
  source (the festival's own site or a major outlet) says so, and cite it with the date you checked.

## 1. Pick a topic (3 posts a week)

Rotate topics so the blog stays useful to people and to search/answer engines:

1. Festival news: upcoming Florida and Southeast festivals, announced dates and lineups (official sites first).
2. Visionary / psychedelic / fractal art news, exhibitions and ideas.
3. Live painting: how it works, how to book it, what festivals look for.
4. Studio and commissions: hand-painted hats, resin, pyrography, how a commission works.

Research current sources first (official festival sites, ARTnews, museum pages, Jambase,
Relix, Live For Live Music and similar). Check `content/blog/` so you do not repeat a
topic or contradict an earlier post. Aim for one clear question the post answers.

## 2. Create the file

Location: `content/blog/YYYY-MM-DD-short-keyword-slug.md`

The slug (URL) is the filename without the date prefix, so
`2026-12-15-visionary-art-live-painting-florida-festivals.md` becomes
`/blog/visionary-art-live-painting-florida-festivals/`. Use 3 to 7 lowercase keywords. Set `slug:`
in the front matter only if you need a different URL. Slugs must be unique.

### Front matter

```yaml
---
title: "Post title, ideally 50-65 characters with the main keyword"
date: 2026-12-15            # publication date, YYYY-MM-DD. A future date holds the post back until that day.
updated: 2026-12-20         # optional, set when you materially edit a published post
description: "One or two sentences, 70-170 characters. Used for the meta description, social cards and the feed."
tags: [visionary art, live painting, Florida]   # 2-5 tags, first tag becomes the schema articleSection
image: /assets/images/about/live-painting-2.jpg # site-relative path of an existing image in the repo
image_alt: "Describe what is in the image, specifically."
tldr: "Optional 1-2 sentence direct answer shown in a 'Quick answer' box. Great for answer engines."
draft: true                 # keep true until William approves
---
```

Rules: `title`, `date` and `description` are required. Quote values that contain a colon.
The build checks the format; a post with a broken front matter is skipped and reported, it does
not break the daily sync.

Images: use an existing file under `assets/images/` (for example William's photos in
`assets/images/about/`, or product photos). Wide images (about 16:9 or 3:2, 1200px or more)
work best. Do not hot-link or download images you do not have rights to. If no image is given
the brand card is used.

### Body structure (800 to 1200 words)

- Start with 2 to 3 sentences that answer the post's main question. No filler intro.
- Use `##` headings (they become H2s; the post title is the only H1). Phrase some headings
  as the questions people search for. Use `###` sparingly.
- Short paragraphs, plain language, bullets for lists of dates or facts.
- **Links:** at least one link each to the shop (`/shop/original-paintings/` or another shop page),
  commissions (`/commissions/`) and live painting (`/live-painting/`), placed naturally in the text.
  Internal links start with `/`. External links are normal `https://` links to the source.
- **Sources section:** end with `## Sources` listing each source with its title, link and date.
- **FAQ section (required, for FAQPage schema):** include a `## FAQ` heading, then 4 to 6 entries.
  Each question is a `###` heading ending in a question mark; the answer is the paragraph(s)
  under it (2 to 4 sentences, self-contained, no "as above"). Put the FAQ before `## Sources`.

Supported Markdown: headings, paragraphs, `-` and `1.` lists, **bold**, *italic*,
[links](https://example.com), `code`, > quotes, `---` rules, and a standalone image line
`![alt text](/assets/images/...jpg "optional caption")`. Raw HTML is not supported (it is escaped).

## 3. Build and check

From the repo (or worktree) root:

```bash
PY=/workspace/organic-mechanic/venv-site/bin/python

# 1. Validate every post. Prints ok/ERR per file, exit code 1 on any error.
$PY tools/blog.py --check

# 2. Preview including drafts, into a throwaway folder (drafts never go into the repo this way).
PV=/workspace/organic-mechanic/previews/blog/site
mkdir -p $PV && ln -sfn "$PWD/assets" $PV/assets
$PY tools/blog.py --drafts --out $PV
cd $PV && python3 -m http.server 8765 &     # then open http://localhost:8765/blog/
```

Preview checklist: the title and description read well; hero image shows; "Draft preview" flag
and "noindex" are present on the draft; every link works (the internal ones in the preview
server, the external ones by opening them); FAQ answers make sense on their own; word count
is 800 to 1200 (`--check` prints it); the post makes no claim you cannot point to a source for.
Save desktop (1440px) and phone (390px) screenshots of the index and the post if William
needs to review them.

## 4. Hand off for approval

Commit only the new post (and image if you added one) on your branch:

```bash
git add content/blog/YYYY-MM-DD-your-slug.md
git commit -m "Blog draft: <title>"
```

Then tell William the title, the one-paragraph summary, the sources used and where the
preview is. Do not set `draft: false` and do not merge to `main` until he approves.

## 5. Publish (after William approves)

1. In the post's front matter set `draft: false` (and `date:` to the day it should appear; a future date schedules it).
2. `$PY tools/blog.py --check`, then build the real site files:
   `$PY tools/build.py --blog-only` (this writes `blog/`, `blog/feed.xml`, adds the post to
   `sitemap.xml` and `llms.txt`, and makes sure every page has the Blog nav/footer link).
3. `git add content/blog blog sitemap.xml llms.txt` plus any pages the nav patch touched
   (`git add -A` is fine on a clean branch), commit, merge to `main`, and push.
4. Check https://theorganicmechanic.shop/blog/ and the new post URL after GitHub Pages deploys
   (usually under two minutes), and that `/blog/feed.xml` lists it.

The daily 7am sync (`tools/build.py`) runs the blog build as its last step, so a merged post
with `draft: false` and a date that has arrived is published, in the feed, sitemap and
llms.txt even if step 2 was skipped. Drafts and future-dated posts stay hidden.

## How it works (for debugging)

- `tools/blog.py` reads `content/blog/*.md`, renders `tools/templates/blog_index.html`,
  `blog_post.html` and `blog_faq.html`, and writes `blog/index.html`, `blog/<slug>/index.html`
  and `blog/feed.xml`. It removes generated pages for posts that became drafts or were deleted.
- Each post page carries BlogPosting, BreadcrumbList and FAQPage JSON-LD, Open Graph and
  Twitter tags and a canonical URL. The index carries Blog, BreadcrumbList and ItemList JSON-LD.
- It also rewrites the blog entries in `sitemap.xml` and the "## Blog" section of `llms.txt`
  on every run (idempotent), and inserts the Blog link in the header/footer of every page.
- Styles are in `assets/css/blog.css` (loaded only on blog pages).
- `tools/blog.py --help` lists the options.
