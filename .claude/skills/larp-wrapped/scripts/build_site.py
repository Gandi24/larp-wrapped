#!/usr/bin/env python3
"""LARP Wrapped site builder.

Run after collect.py and once story.js exists:
    python3 build_site.py [--root DIR] [--no-images]

1. Copies the reusable theme (../theme/{index.html,styles.css,app.js}) into <output>/,
   filling title, description, link-preview (Open Graph) tags and a cache-busting version.
2. For every share design in wrapped.yaml `share.designs` (default [4, 5, 6]) renders, with
   headless Chrome from index.html?render=…&design=N:
     <output>/share/story-N.png  1080×1920  Instagram Story image (picked in the share panel)
     <output>/share/og-N.png     1200×630   link preview for that design
   and writes <output>/share/N.html — a tiny page carrying design N's link preview that
   forwards visitors to the wrap. Facebook/WhatsApp/links shared from the panel point there,
   so the preview matches the design the viewer picked. share/og.png = first design.
Open Graph images need an absolute URL: set `site_url:` in wrapped.yaml before publishing.
"""
from __future__ import annotations

import argparse
import html
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

import yaml

THEME = Path(__file__).resolve().parent.parent / "theme"
CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "google-chrome", "chromium", "chromium-browser",
]


def find_chrome() -> str | None:
    for c in CHROME_CANDIDATES:
        if Path(c).exists() or shutil.which(c):
            return c
    return None


def og_meta(url: str, image: str, version: str) -> str:
    e = html.escape
    return "\n".join([
        f'<meta property="og:url" content="{e(url)}">',
        f'<meta property="og:image" content="{e(image)}?v={version}">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:type" content="image/png">',
        f'<meta name="twitter:image" content="{e(image)}?v={version}">',
    ])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--no-images", action="store_true")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    cfg = yaml.safe_load((root / "wrapped.yaml").read_text(encoding="utf-8")) or {}
    out = root / cfg.get("output", "site")
    data = json.loads((out / "data.json").read_text(encoding="utf-8"))
    if not (out / "story.js").exists():
        sys.exit("site/story.js missing — write the story first.")

    lang = data.get("language", "en")
    player = (data.get("player") or {}).get("name", "")
    period = data.get("period", "")
    share = cfg.get("share") or {}
    designs = [int(d) for d in (share.get("designs") or [4, 5, 6])]
    pl = lang.startswith("pl")
    title = share.get("title") or (f"{player}: larpowy rok {period}" if pl else f"{player}: a year in larps {period}")
    desc = share.get("description") or (
        f"Postacie, ludzie, liczby i momenty. Zobacz cały larpowy rok {period}." if pl
        else f"Characters, people, numbers and moments. See the whole {period} in larps.")
    site_url = (cfg.get("site_url") or "").strip()
    if site_url and not site_url.endswith("/"):
        site_url += "/"
    version = str(int(time.time()))
    e = html.escape

    # main page
    locale = {"pl": "pl_PL", "en": "en_US"}.get(lang[:2], lang)
    extra = f'\n<meta property="og:locale" content="{e(locale)}">\n<meta property="og:image:alt" content="{e(title)}">'
    meta = (og_meta(site_url, f"{site_url}share/og.png", version) + extra) if site_url else ""
    page = (THEME / "index.html").read_text(encoding="utf-8")
    page = (page.replace("__LANG__", e(lang)).replace("__TITLE__", e(title))
                .replace("__DESC__", e(desc)).replace("<!--SHARE_META-->", meta)
                .replace("__V__", version))
    (out / "index.html").write_text(page, encoding="utf-8")
    for f in ("styles.css", "app.js", "favicon.svg"):
        shutil.copy2(THEME / f, out / f)
    print(f"Wrote {out}/index.html (+styles.css, app.js), version {version}; share designs {designs}")
    if not site_url:
        print("  note: no site_url in wrapped.yaml — link previews need it before publishing")

    # per-design share pages (link preview = that design, then forward to the wrap)
    (out / "share").mkdir(exist_ok=True)
    for d in designs:
        m = og_meta(f"{site_url}share/{d}.html", f"{site_url}share/og-{d}.png", version) if site_url else ""
        (out / "share" / f"{d}.html").write_text(f"""<!doctype html>
<html lang="{e(lang)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<title>{e(title)}</title><meta name="description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
{m}
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=../">
<link rel="canonical" href="{e(site_url)}">
</head><body><script>location.replace("../")</script><a href="../">{e(title)}</a></body></html>
""", encoding="utf-8")

    if args.no_images:
        return
    chrome = find_chrome()
    if not chrome:
        print("  warn: Chrome not found — share images not rendered")
        return
    # 180×180 home-screen icon from the SVG favicon
    icon = out / "apple-touch-icon.png"
    # headless Chrome has a minimum window width, so render large and scale down
    subprocess.run([chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    "--window-size=512,512", "--default-background-color=1B1F6BFF", f"--screenshot={icon}", (out / "favicon.svg").as_uri()],
                   capture_output=True, text=True, timeout=60)
    if icon.exists() and shutil.which("sips"):
        subprocess.run(["sips", "-z", "180", "180", str(icon)], capture_output=True)
    print(f"  {'rendered' if icon.exists() else 'FAILED'} apple-touch-icon.png (180×180)")
    jobs = []
    for d in designs:
        jobs.append((out / "share" / f"story-{d}.png", "story", (1080, 1920), d))
        jobs.append((out / "share" / f"og-{d}.png", "og", (1200, 630), d))
    for target, name, (w, h), d in jobs:
        url = (out / "index.html").as_uri() + f"?render={name}&design={d}"
        r = subprocess.run([chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                            "--force-device-scale-factor=1", f"--window-size={w},{h}",
                            "--virtual-time-budget=8000", "--allow-file-access-from-files",
                            f"--screenshot={target}", url],
                           capture_output=True, text=True, timeout=90)
        ok = target.exists() and target.stat().st_size > 10_000
        print(f"  {'rendered' if ok else 'FAILED'} {target.relative_to(out)} ({w}×{h})" + ("" if ok else f": {r.stderr[-300:]}"))
    first = out / "share" / f"og-{designs[0]}.png"
    if first.exists():
        shutil.copy2(first, out / "share" / "og.png")


if __name__ == "__main__":
    main()
