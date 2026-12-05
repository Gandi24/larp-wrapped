#!/usr/bin/env python3
"""LARP Wrapped data collector.

Reads wrapped.yaml + larps/*/larp.yaml from the project root, validates them,
and (unless --check) writes aggregated stats for the static site:

    <output>/data.json   machine-readable facts
    <output>/data.js     same, as `window.WRAPPED_DATA = {...}` (works from file://)
    <output>/media/<slug>/...   copied (and downscaled, if `sips` is available) photos

Usage:
    python3 collect.py [--root DIR] [--check] [--no-media]

Directories in larps/ starting with "_" or "." are ignored (examples, drafts).
Exit code 1 if there are validation errors.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import shutil
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

try:
    import yaml
except ImportError:  # pragma: no cover
    sys.exit("PyYAML missing. Run with: uv run --with pyyaml python3 collect.py ...")

FORMATS = {"one-shot", "weekend", "blockbuster", "chamber", "campaign", "online", "other"}
ARCHETYPES = {"leader", "warrior", "healer", "scholar", "spy", "villain", "trickster", "mystic",
              "merchant", "outcast", "romantic", "comic-relief", "other"}
FATES = {"survived", "died", "ascended", "exiled", "imprisoned", "transformed", "unknown", "other"}
ROLES = {"player", "organizer", "npc", "crew"}
RELATIONS = {"organizer", "co-organizer", "player", "ally", "rival", "lover", "family", "faction", "enemy", "friend", "other"}
MAX_PHOTO_PX = 1600


class Report:
    def __init__(self):
        self.errors: list[str] = []
        self.warnings: list[str] = []
        self.gaps: dict[str, list[str]] = {}

    def err(self, where, msg):
        self.errors.append(f"{where}: {msg}")

    def warn(self, where, msg):
        self.warnings.append(f"{where}: {msg}")


def as_date(v):
    if isinstance(v, dt.datetime):
        return v.date()
    if isinstance(v, dt.date):
        return v
    if isinstance(v, str):
        return dt.date.fromisoformat(v.strip())
    raise ValueError(f"not a date: {v!r}")


def num(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def load_yaml(path: Path, rep: Report, where: str):
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    except Exception as e:  # noqa: BLE001
        rep.err(where, f"YAML parse error: {e}")
        return None
    if not isinstance(data, dict):
        rep.err(where, "top level must be a mapping")
        return None
    return data


def validate_larp(d: dict, folder: Path, rep: Report) -> dict | None:
    where = f"larps/{folder.name}"
    if not d.get("title"):
        rep.err(where, "missing required `title`")
    try:
        start = as_date(d.get("start_date"))
    except Exception:  # noqa: BLE001
        rep.err(where, "missing/invalid required `start_date` (YYYY-MM-DD)")
        return None
    end = start
    if d.get("end_date"):
        try:
            end = as_date(d["end_date"])
        except Exception:  # noqa: BLE001
            rep.err(where, "invalid `end_date`")
        if end < start:
            rep.err(where, "`end_date` is before `start_date`")
            end = start

    if d.get("role") and d["role"] not in ROLES:
        rep.warn(where, f"role '{d['role']}' not in {sorted(ROLES)}")
    fmt = d.get("format")
    if fmt and fmt not in FORMATS:
        rep.warn(where, f"format '{fmt}' not in {sorted(FORMATS)}")
    ch = d.get("character") or {}
    if not isinstance(ch, dict):
        rep.err(where, "`character` must be a mapping")
        ch = {}
    if ch.get("archetype") and ch["archetype"] not in ARCHETYPES:
        rep.warn(where, f"archetype '{ch['archetype']}' not in {sorted(ARCHETYPES)}")
    if ch.get("fate") and ch["fate"] not in FATES:
        rep.warn(where, f"fate '{ch['fate']}' not in {sorted(FATES)}")
    for key in ("rating", "intensity"):
        v = d.get(key)
        if v is not None and (num(v) is None or not 1 <= v <= 10):
            rep.warn(where, f"`{key}` should be a number 1-10, got {v!r}")
    for key in ("travel_km", "hours_in_game", "player_count"):
        if d.get(key) is not None and num(d.get(key)) is None:
            rep.warn(where, f"`{key}` should be a number, got {d.get(key)!r}")
    stats = d.get("stats") or {}
    if not isinstance(stats, dict):
        rep.err(where, "`stats` must be a mapping of name -> number")
        stats = {}
    for k, v in stats.items():
        if num(v) is None:
            rep.warn(where, f"stats.{k} is not a number ({v!r}); ignored")

    for a in d.get("attendees") or []:
        if not isinstance(a, dict) or not a.get("name"):
            rep.warn(where, f"attendee without a name: {a!r}")
        elif a.get("relation") and a["relation"] not in RELATIONS:
            rep.warn(where, f"attendee {a['name']}: relation '{a['relation']}' not in {sorted(RELATIONS)}")

    photos = []
    covers = 0
    for p in d.get("photos") or []:
        if isinstance(p, str):
            p = {"file": p}
        f = p.get("file")
        if not f or not (folder / f).is_file():
            rep.err(where, f"photo file not found: {f}")
            continue
        covers += bool(p.get("cover"))
        photos.append(p)
    if covers > 1:
        rep.warn(where, "more than one photo has cover: true; using the first")
    # photos present on disk but not listed
    pdir = folder / "photos"
    if pdir.is_dir():
        listed = {Path(p["file"]).name for p in photos}
        extra = [x.name for x in pdir.iterdir()
                 if x.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".heic", ".gif"} and x.name not in listed]
        if extra:
            rep.warn(where, f"{len(extra)} photo(s) in photos/ not listed in larp.yaml: {', '.join(sorted(extra)[:5])}")

    gaps = [k for k, present in [
        ("character.name", ch.get("name")), ("character.archetype", ch.get("archetype")),
        ("character.fate", ch.get("fate")), ("genres", d.get("genres")),
        ("hours_in_game", d.get("hours_in_game") is not None), ("travel_km", d.get("travel_km") is not None),
        ("rating", d.get("rating") is not None), ("moments", d.get("moments")),
        ("attendees", d.get("attendees")), ("photos", photos),
        ("location.country", (d.get("location") or {}).get("country")),
    ] if not present]
    if d.get("role") in ("organizer", "crew") and not ch:
        gaps = [g for g in gaps if not g.startswith("character.")]
    if gaps:
        rep.gaps[folder.name] = gaps

    return {**d, "_slug": folder.name, "_folder": folder, "_start": start, "_end": end,
            "_photos": photos, "_character": ch, "_stats": {k: v for k, v in stats.items() if num(v) is not None}}


def display_name(name: str, mode: str) -> str | None:
    if mode == "hidden":
        return None
    if mode == "first-names":
        return name.split()[0]
    return name


def copy_photo(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
        return
    if shutil.which("sips") and src.suffix.lower() in {".jpg", ".jpeg", ".png", ".heic", ".webp"}:
        out = dst.with_suffix(".jpg")
        r = subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "82",
                            "-Z", str(MAX_PHOTO_PX), str(src), "--out", str(out)],
                           capture_output=True)
        if r.returncode == 0:
            return
    shutil.copy2(src, dst)


def top(counter: Counter, n=5):
    return [{"name": k, "count": v} for k, v in counter.most_common(n)]


def aggregate(cfg: dict, larps: list[dict], out_dir: Path, copy_media: bool) -> dict:
    privacy = (cfg.get("privacy") or {})
    att_mode = privacy.get("attendees", "first-names")
    show_photos = privacy.get("photos", True)
    larps = sorted(larps, key=lambda l: l["_start"])

    genres, formats, archetypes, fates, countries, cities, roles, events = (Counter() for _ in range(8))
    people, people_larps, relations = Counter(), defaultdict(list), Counter()
    artists, songs, months, weekdays = Counter(), Counter(), Counter(), Counter()
    stat_totals, stat_larps = Counter(), Counter()
    costs = Counter()
    costume_pieces = 0
    games = []

    for l in larps:
        days = (l["_end"] - l["_start"]).days + 1
        ch = l["_character"]
        loc = l.get("location") or {}
        for g in l.get("genres") or []:
            genres[str(g).lower()] += 1
        roles[l.get("role") or "player"] += 1
        if l.get("event"):
            events[l["event"]] += 1
        if l.get("format"):
            formats[l["format"]] += 1
        if ch.get("archetype"):
            archetypes[ch["archetype"]] += 1
        if ch.get("fate"):
            fates[ch["fate"]] += 1
        if loc.get("country"):
            countries[loc["country"]] += 1
        if loc.get("city"):
            cities[loc["city"]] += 1
        d = l["_start"]
        while d <= l["_end"]:
            months[d.strftime("%B")] += 1
            weekdays[d.strftime("%A")] += 1
            d += dt.timedelta(days=1)
        for k, v in l["_stats"].items():
            stat_totals[k] += v
            stat_larps[k] += 1
        cost = l.get("cost") or {}
        if num(cost.get("amount")) is not None:
            costs[cost.get("currency", "?")] += cost["amount"]
        costume_pieces += len(ch.get("costume") or [])
        for s in l.get("soundtrack") or []:
            if isinstance(s, dict):
                if s.get("artist"):
                    artists[s["artist"]] += 1
                if s.get("title"):
                    songs[f"{s.get('title')} — {s.get('artist', '')}".strip(" —")] += 1

        att_out = []
        for a in l.get("attendees") or []:
            if not isinstance(a, dict) or not a.get("name"):
                continue
            n_runs = a.get("runs") if isinstance(a.get("runs"), int) and a.get("runs") > 0 else 1   # multi-run games count per run
            people[a["name"]] += n_runs
            people_larps[a["name"]].extend([l["title"]] * n_runs)
            if a.get("relation"):
                relations[a["relation"]] += 1
            dn = display_name(a["name"], att_mode)
            if dn:
                att_out.append({"name": dn, "character": a.get("character"),
                                "relation": a.get("relation"), "note": a.get("note")})

        photos_out = []
        if show_photos:
            for p in l["_photos"]:
                src = l["_folder"] / p["file"]
                rel = Path("media") / l["_slug"] / Path(p["file"]).name
                if copy_media:
                    copy_photo(src, out_dir / rel)
                    if not (out_dir / rel).exists() and (out_dir / rel.with_suffix(".jpg")).exists():
                        rel = rel.with_suffix(".jpg")
                photos_out.append({"src": rel.as_posix(), "caption": p.get("caption"),
                                   "credit": p.get("credit"), "focus": p.get("focus"),
                                   "cover": bool(p.get("cover"))})
            if photos_out and not any(p["cover"] for p in photos_out):
                photos_out[0]["cover"] = True

        games.append({
            "slug": l["_slug"], "title": l["title"],
            "start_date": l["_start"].isoformat(), "end_date": l["_end"].isoformat(), "days": days,
            "organizer": l.get("organizer"), "website": l.get("website"), "location": loc,
            "travel_km": num(l.get("travel_km")), "genres": l.get("genres") or [],
            "format": l.get("format"), "event": l.get("event") or None, "pitch": l.get("pitch"), "role": l.get("role") or "player", "campaign": l.get("campaign") or None,
            "player_count": num(l.get("player_count")), "hours_in_game": num(l.get("hours_in_game")),
            "cost": cost or None, "character": ch, "rating": num(l.get("rating")),
            "intensity": num(l.get("intensity")), "moments": l.get("moments") or [],
            "funniest": l.get("funniest"), "lesson": l.get("lesson"), "stats": l["_stats"],
            "soundtrack": l.get("soundtrack") or [], "attendees": att_out,
            "attendee_count": len(l.get("attendees") or []), "photos": photos_out,
        })

    def ssum(key):
        vals = [g[key] for g in games if g[key] is not None]
        return sum(vals) if vals else None

    rated = [g for g in games if g["rating"] is not None]
    intense = [g for g in games if g["intensity"] is not None]
    total_days = sum(g["days"] for g in games)
    hours = ssum("hours_in_game")
    km = ssum("travel_km")

    co_players = []
    if att_mode != "hidden":
        for name, c in people.most_common(10):
            co_players.append({"name": display_name(name, att_mode), "games": c,
                               "titles": people_larps[name]})

    # photographers: how many larps / published photos each one shot
    ph = {}
    for g in games:
        for p in g["photos"]:
            if p.get("credit"):
                e = ph.setdefault(p["credit"], {"name": p["credit"], "games": set(), "photos": 0})
                e["games"].add(g["slug"]); e["photos"] += 1
    photographers = sorted(({"name": e["name"], "games": len(e["games"]), "photos": e["photos"]} for e in ph.values()),
                           key=lambda e: (-e["games"], -e["photos"]))

    ev_cfg = cfg.get("events") or {}
    events_out = [{"name": k, "count": v, "days": (ev_cfg.get(k) or {}).get("days")} for k, v in events.items()]
    events_out.sort(key=lambda e: (-(e["days"] or 0), -e["count"]))

    # wrapped.yaml `highlights:` can pin a highlight to a slug (e.g. to break a tie)
    hl_over = {k: v for k, v in (cfg.get("highlights") or {}).items() if v in {g["slug"] for g in games}}

    period = cfg.get("period", "all-time")
    return {
        "generated_at": dt.datetime.now().isoformat(timespec="seconds"),
        "player": cfg.get("player") or {},
        "period": period,
        "title": cfg.get("title") or f"Your {period} in Larp",
        "language": cfg.get("language", "en"),
        "privacy": {"attendees": att_mode, "photos": show_photos},
        "site_url": cfg.get("site_url") or "",
        "share_designs": [int(d) for d in ((cfg.get("share") or {}).get("designs") or [4, 5, 6])],
        "totals": {
            "larps": len(games), "days": total_days, "hours_in_game": hours,
            "minutes_in_game": hours * 60 if hours is not None else None,
            "travel_km": km, "characters": len({g["character"].get("name") for g in games if g["character"].get("name")}),
            "countries": len(countries), "cities": len(cities),
            "unique_co_players": len(people), "costume_pieces": costume_pieces,
            "deaths": fates.get("died", 0), "roles": dict(roles),
            "organizer_runs": sum((g["stats"].get("runs") or 1) for g in games if g["role"] == "organizer"), "spent": dict(costs),
            "players_met_total": ssum("player_count"),
        },
        "top": {
            "genres": top(genres), "formats": top(formats), "archetypes": top(archetypes),
            "fates": top(fates, 10), "countries": top(countries, 10), "events": events_out, "photographers": photographers, "cities": top(cities, 10),
            "co_players": co_players, "relations": top(relations, 10),
            "soundtrack_artists": top(artists), "soundtrack_songs": top(songs),
            "months": top(months, 12), "weekdays": top(weekdays, 7),
        },
        "highlights": {
            "favorite": max(rated, key=lambda g: g["rating"])["slug"] if rated else None,
            "ranking": [g["slug"] for g in sorted(rated, key=lambda g: -g["rating"])],
            "most_intense": max(intense, key=lambda g: g["intensity"])["slug"] if intense else None,
            "longest": max(games, key=lambda g: (g["days"], g["hours_in_game"] or 0))["slug"] if games else None,
            "farthest": max((g for g in games if g["travel_km"]), key=lambda g: g["travel_km"], default={}).get("slug"),
            "biggest": max((g for g in games if g["player_count"]), key=lambda g: g["player_count"], default={}).get("slug"),
            "first": games[0]["slug"] if games else None,
            "last": games[-1]["slug"] if games else None,
            "avg_rating": round(sum(g["rating"] for g in rated) / len(rated), 1) if rated else None,
            **hl_over,
        },
        "custom_stats": [{"key": k, "total": v, "games": stat_larps[k]}
                         for k, v in stat_totals.most_common()],
        "games": games,
    }


def check_people_registry(root: Path, larps: list, rep: Report) -> None:
    """people.private.yaml maps nicknames -> real names. It must stay git-ignored, every
    attendee nick should be in it, and no real name may leak into a larp.yaml."""
    reg = root / "people.private.yaml"
    if not reg.is_file():
        return
    gi = root / ".gitignore"
    if not gi.is_file() or "people.private.yaml" not in gi.read_text(encoding="utf-8"):
        rep.err(".gitignore", "people.private.yaml is NOT git-ignored — add it before anything else")
    if (root / ".git").exists():
        r = subprocess.run(["git", "-C", str(root), "ls-files", "--error-unmatch", "people.private.yaml"],
                           capture_output=True)
        if r.returncode == 0:
            rep.err("git", "people.private.yaml is tracked by git! Run: git rm --cached people.private.yaml")
    data = load_yaml(reg, rep, "people.private.yaml") or {}
    people = [p for p in data.get("people") or [] if isinstance(p, dict) and p.get("nick")]
    nicks = {p["nick"] for p in people}
    real = {p["name"].strip() for p in people if (p.get("name") or "").strip()}
    real |= {n.split()[-1] for n in real if len(n.split()) > 1 and len(n.split()[-1]) > 3}  # surnames
    real -= nicks
    for l in larps:
        where = f"larps/{l['_slug']}"
        for a in l.get("attendees") or []:
            n = a.get("name") if isinstance(a, dict) else None
            if n and n not in nicks:
                rep.warn(where, f"attendee '{n}' is not in people.private.yaml")
        text = (l["_folder"] / "larp.yaml").read_text(encoding="utf-8")
        leaked = sorted(r for r in real if r in text)
        if leaked:
            rep.err(where, f"real name(s) from people.private.yaml found in larp.yaml: {', '.join(leaked)} — use nicknames")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".", help="project root (contains wrapped.yaml and larps/)")
    ap.add_argument("--check", action="store_true", help="validate only, write nothing")
    ap.add_argument("--no-media", action="store_true", help="don't copy photos")
    args = ap.parse_args()

    root = Path(args.root).resolve()
    rep = Report()
    cfg_path = root / "wrapped.yaml"
    if not cfg_path.is_file():
        sys.exit(f"No wrapped.yaml in {root}. Run /larp-wrapped-prep first.")
    cfg = load_yaml(cfg_path, rep, "wrapped.yaml") or {}
    larps_dir = root / "larps"
    folders = sorted(p for p in larps_dir.iterdir() if p.is_dir() and p.name[0] not in "._") if larps_dir.is_dir() else []

    larps = []
    for f in folders:
        y = f / "larp.yaml"
        if not y.is_file():
            rep.warn(f"larps/{f.name}", "no larp.yaml; skipped")
            continue
        d = load_yaml(y, rep, f"larps/{f.name}/larp.yaml")
        if d is not None:
            v = validate_larp(d, f, rep)
            if v:
                larps.append(v)

    check_people_registry(root, larps, rep)

    period = cfg.get("period", "all-time")
    in_period = larps
    if str(period) != "all-time":
        try:
            year = int(period)
            in_period = [l for l in larps if l["_start"].year == year]
            skipped = [l["_slug"] for l in larps if l["_start"].year != year]
            if skipped:
                rep.warn("wrapped.yaml", f"period={year}: excluding {len(skipped)} larp(s) from other years: {', '.join(skipped)}")
        except ValueError:
            rep.err("wrapped.yaml", f"period must be a year or 'all-time', got {period!r}")

    print(f"Found {len(larps)} larp(s); {len(in_period)} in period '{period}'.")
    for e in rep.errors:
        print(f"  ERROR   {e}")
    for w in rep.warnings:
        print(f"  warn    {w}")
    if rep.gaps:
        print("Missing optional fields (fewer slides possible):")
        for slug, g in rep.gaps.items():
            print(f"  {slug}: {', '.join(g)}")
    if not in_period:
        rep.errors.append("no larps in period")
        print("  ERROR   no larps to wrap")

    if rep.errors:
        sys.exit(1)
    if args.check:
        print("OK")
        return

    out_dir = root / cfg.get("output", "site")
    out_dir.mkdir(parents=True, exist_ok=True)
    data = aggregate(cfg, in_period, out_dir, copy_media=not args.no_media)
    js = json.dumps(data, ensure_ascii=False, indent=2, default=str)
    (out_dir / "data.json").write_text(js, encoding="utf-8")
    (out_dir / "data.js").write_text(f"window.WRAPPED_DATA = {js};\n", encoding="utf-8")
    print(f"Wrote {out_dir / 'data.json'} and data.js")


if __name__ == "__main__":
    main()
