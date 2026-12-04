# LARP Wrapped

A Spotify-Wrapped-style recap of a year of larps — a static, tap-through story site.

**Live:** https://gandi24.github.io/larp-wrapped/

## How it's made

Two Claude Code skills live in `.claude/skills/`:

- **`/larp-wrapped-prep`** — guided interview that fills `wrapped.yaml` and one folder per game in `larps/<date>-<slug>/` (`larp.yaml` + `photos/`).
- **`/larp-wrapped`** — collects the data, writes the story copy and builds `site/` with a reusable "radio" theme, share images and link previews.

Rebuild by hand:

```sh
python3 .claude/skills/larp-wrapped/scripts/collect.py      # validate + aggregate → site/data.{js,json}, site/media/
python3 .claude/skills/larp-wrapped/scripts/build_site.py   # theme → site/, share images (needs Chrome)
```

Pushing to `main` deploys `site/` to GitHub Pages (`.github/workflows/pages.yml`).

## Privacy

Only nicknames are used in the data and on the site. Real names live in `people.private.yaml`, which is git-ignored and never pushed; the validator fails if it ever gets tracked. Photos in `photos/unused/` stay local.
