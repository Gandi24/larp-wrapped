/* LARP Wrapped — story engine ("Radio" theme). Generic: renders WRAPPED_STORY with WRAPPED_DATA.
 * No build step, no fetch(); works from file://. Unknown slide types are skipped. */
(function () {
  "use strict";

  const D = window.WRAPPED_DATA;
  const S = window.WRAPPED_STORY;
  const $slides = document.getElementById("slides");
  const $stage = document.getElementById("stage");
  if (!D || !S || !Array.isArray(S.slides)) {
    $slides.innerHTML = '<div class="slide active cw-ultra"><h1 class="headline sm">No data yet. Run collect.py and add story.js.</h1></div>';
    return;
  }

  const lang = D.language || "en";
  const NF = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  const PCT = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
  const PR = new Intl.PluralRules(lang);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const UI_IN = S.ui || {};
  const UI = Object.assign({
    station: "LARP Radio",
    share: "Share", shareText: "My year in larps", shareTitle: "Share your year", close: "Close",
    shareIg: "Instagram", shareIgSub: "Story image", shareFb: "Facebook", shareFbSub: "Post with a preview card",
    shareWa: "WhatsApp", shareWaSub: "Send to a chat", sharePick: "Pick a look",
    designNames: { 1: "Poster", 2: "Signal", 3: "Deck", 4: "Magazine", 5: "Mixtape", 6: "Album" },
    shareQr: "Instagram works from your phone. Scan to open this page there and share your Story.",
    shareCopy: "Copy link", shareCopySub: "Paste it anywhere", shareMore: "More…", shareMoreSub: "Messenger, e-mail, more",
    shareIgHint: "Pick Instagram, then Story. Add the page link with a Link sticker.",
    shareNeedsUrl: "Sharing links works once the page is published.", shareCopied: "Link copied.",
    ogTitle: "{player.name}: my year in larps", ogCta: "See the whole year",
    posterCast: "{totals.characters} characters, one face",
    magMast: "LARP Wrapped", magIssue: "{period} issue: {player.name}", magMinutes: "minutes in game", magChars: "characters", magLarps: "larps",
    pinMinutes: "min in game", pinGenre: "top genre", sideA: "Side A: top larps", sideB: "Side B: crew", albumTitle: "{player.name}, {period}",
    cardPrev: "Previous card", cardNext: "Next card", slideOf: "Segment {n} of {total}", save: "Save image", saving: "Saving…",
    saveFailed: "Couldn't save the image. Take a screenshot instead.", replay: "Replay", paused: "Paused",
    rating: "rating", hours: "hours in game", players: "players", km: "km travelled",
    earth: "That's {pct} of the way around the Earth.",
    sumGenre: "Top genre", sumFavorite: "Larp of the year", sumMinutes: "Minutes in character",
    sumCrew: "Top co-player", sumLarps: "Larps", sumKm: "Kilometres",
    sumTopLarps: "Top larps", sumTopCrew: "Top crew",
    revealHint: "Tap your guess.", cardRating: "rating", cardIntensity: "intensity",
    ariaStory: "story", ariaSlide: "slide", description: "",
    credit: /^pl/.test(D.language || "") ? "fot." : "photo", answerIs: /^pl/.test(D.language || "") ? "Odpowiedź: {answer}" : "Answer: {answer}"
  }, UI_IN);
  UI.fates = Object.assign({
    survived: "survived", died: "died", ascended: "ascended", exiled: "exiled",
    imprisoned: "imprisoned", transformed: "transformed", unknown: "unknown", other: "fate unknown"
  }, UI_IN.fates || {});
  const LABELS = S.labels || {};
  const CW = { ultra: "#1B1F6B", magenta: "#FF2E88", sodium: "#FF9A1F", ice: "#D6ECFF", violet: "#4B22C4" };
  const CW_ORDER = Object.keys(CW);
  const EARTH_KM = 40075;
  const CARD_MS = 3800, REVEAL_WAIT = 5000, REVEAL_HOLD = 6500;

  document.documentElement.lang = lang;
  $stage.setAttribute("aria-roledescription", UI.ariaStory);
  if (UI.description) {
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", tpl(UI.description));
  }
  if (D.player && D.player.name) document.title = `LARP Wrapped ${D.period}: ${D.player.name}`;

  /* ── helpers ─────────────────────────────────────────────── */
  const games = {};
  (D.games || []).forEach((g) => { games[g.slug] = g; });

  function get(path, root) {
    if (path == null) return undefined;
    return String(path).split(".").reduce((o, k) => (o == null ? undefined : o[k]), root || D);
  }
  function slugOf(s) { return typeof s === "string" && s[0] === "@" ? get(s.slice(1)) : s; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmt(v) { return typeof v === "number" ? NF.format(v) : (v == null ? "" : String(v)); }
  function num(v) { return typeof v === "number" ? v : (typeof v === "string" ? get(v) : undefined); }
  function plural(n, forms) {
    if (!Array.isArray(forms)) return forms || "";
    const cat = PR.select(n);
    if (cat === "one") return forms[0];
    if (cat === "few" || cat === "two") return forms[1] || forms[0];
    if (cat === "many") return forms[2] || forms[1] || forms[0];
    return Number.isInteger(n) ? (forms[2] || forms[0]) : (forms[1] || forms[0]);
  }
  function label(kind, key) {
    const v = kind && LABELS[kind] ? LABELS[kind][key] : undefined;
    if (Array.isArray(v)) return v[2] || v[0];
    return v == null ? key : v;
  }
  function tpl(str, ctx) {
    if (!str) return "";
    ctx = ctx || {};
    return String(str).replace(/\{([^}]+)\}/g, (m, expr) => {
      if (expr in ctx) return ctx[expr];
      if (expr.startsWith("label:")) return label(ctx.labelKind || guessKind(expr), get(expr.slice(6)));
      if (expr.startsWith("game:")) {            // {game:path.to.slug|field}
        const [path, field] = expr.slice(5).split("|");
        const g = games[slugOf(path[0] === "@" ? path : "@" + path)] || games[path];
        const v = g ? get(field, g) : undefined;
        return v == null ? "" : fmt(v);
      }
      if (expr.startsWith("plural:")) {
        const [path, ...forms] = expr.slice(7).split("|");
        const n = get(path);
        return n == null ? "" : `${fmt(n)} ${plural(n, forms)}`;
      }
      const v = get(expr);
      return v == null ? m : fmt(v);
    });
  }
  function guessKind(expr) {
    if (expr.includes("genres")) return "genres";
    if (expr.includes("archetypes")) return "archetypes";
    if (expr.includes("fates")) return "fates";
    return null;
  }
  function cover(g) {
    if (!g || !g.photos || !g.photos.length) return null;
    return g.photos.find((p) => p.cover) || g.photos[0];
  }
  function photo(g, cls, opts) {
    opts = opts || {};
    const p = (typeof opts.index === "number" && g && g.photos && g.photos[opts.index]) || cover(g);
    if (!p) {
      const init = (g && (g.character && g.character.name || g.title) || "?").trim()[0];
      return `<div class="ph placeholder ${cls || ""}" data-initial="${esc(init)}" aria-hidden="true"></div>`;
    }
    const pos = p.focus ? ` style="object-position:${esc(p.focus)}"` : "";
    const alt = opts.alt === false ? "" : esc(p.caption || g.title);
    const credit = opts.credit && p.credit ? `<span class="credit">${esc(UI.credit)} ${esc(p.credit)}</span>` : "";
    return `<div class="ph ${cls || ""}"><img draggable="false" src="${esc(p.src)}" alt="${alt}" loading="lazy" decoding="async"${pos}>${credit}</div>`;
  }
  function r(i, html, tag, cls) {
    tag = tag || "div";
    return `<${tag} class="r ${cls || ""}" style="--i:${i}">${html}</${tag}>`;
  }
  /* list length → size step, so 3 items are set far larger than 6 */
  function sizeCls(n) { return n <= 3 ? "few" : n >= 6 ? "many" : n === 5 ? "five" : "four"; }
  function count(n, cls) {
    if (typeof n !== "number") return esc(n);
    const dec = Number.isInteger(n) ? 0 : 1;
    return `<span class="count ${cls || ""}" data-to="${n}" data-dec="${dec}">${fmt(n)}</span>`;
  }

  /* ── the tuning trace: contour lines that lock from static into a clean signal ── */
  const TRACE_PTS = 56, TW = 100, TH = 40;
  function traceD(i, t, lock, cx, kick, n) {
    n = n || 5;
    const gap = 30 / n;
    const base = (n > 5 ? 5 : 9) + i * gap;
    const amp = gap * (0.5 + i * 0.35) * (0.25 + 0.75 * lock);
    const noise = (1 - lock) * 7 + kick;
    let d = "";
    for (let k = 0; k <= TRACE_PTS; k++) {
      const u = k / TRACE_PTS;
      const env = Math.exp(-((u - cx) * (u - cx)) / 0.065);
      const swell = 1 + 0.3 * Math.sin(6.283 * (u * 1.6 + t / 2600 + i * 0.13));
      const carrier = 0.8 * lock * Math.sin(6.283 * (u * 8 - t / 900 + i * 0.5)) * (0.35 + env);
      const jitter = noise ? (Math.random() - 0.5) * noise * (0.4 + env) : 0;
      const y = base - amp * env * swell + carrier + jitter;
      d += (k ? "L" : "M") + (u * TW).toFixed(2) + " " + y.toFixed(2);
    }
    return d;
  }
  function traceSVG(cls, lines) {
    const n = lines || 5, mid = (n - 1) / 2;
    let paths = "";
    for (let i = 0; i < n; i++) {
      const op = (0.4 + 0.6 * (1 - Math.abs(i - mid) / Math.max(1, mid))).toFixed(2);
      paths += `<path d="${traceD(i, 0, 1, 0.62, 0, n)}" stroke-opacity="${op}"${i === Math.round(mid) ? ' class="main"' : ""}/>`;
    }
    return `<svg class="trace ${cls || ""}" viewBox="0 0 ${TW} ${TH}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${paths}</svg>`;
  }

  /* ── share poster + share panel ─────────────────────────── */
  function posterHTML(s, mode, design) {
    const skip = new Set((s.exclude || []).map(slugOf));
    /* share variants: another design id reusing a base design with a different hero photo,
       e.g. summary.shareVariants = { 7: { base: 4, photo: "<slug>" } } */
    const variant = (s.shareVariants || {})[String(design || s.design || 1)];
    if (variant) design = String(variant.base);
    const fav = games[get("highlights.favorite")];
    const hero = (variant && variant.photo && games[slugOf(variant.photo)])
      || (!mode && s.photo && games[slugOf(s.photo)]) || fav;   // summary.photo: on-page poster only   // photo only — facts stay true
    const topGames = (get("highlights.ranking") || []).filter((sl) => !skip.has(sl)).slice(0, 5).map((sl) => games[sl]).filter(Boolean);
    const crewDrop = new Set(s.excludeNames || []);
    const crew = (get("top.co_players") || []).filter((c) => !crewDrop.has(c.name)).slice(0, 5).map((c) => c.name);
    const genre = get("top.genres.0.name");
    const list = (items) => `<ol>${items.map((t, i) => `<li><span class="pn">${i + 1}</span><span class="pt">${esc(t)}</span></li>`).join("")}</ol>`;
    const col = (title, items) => items.length ? `<div class="pcol"><h3>${esc(title)}</h3>${list(items)}</div>` : "";
    const stat = (title, v) => v == null || v === "" ? "" : `<div class="pstat"><h3>${esc(title)}</h3><p>${esc(v)}</p></div>`;
    const pcw = s.posterCw && CW[s.posterCw] ? s.posterCw : "magenta";
    const host = siteHost();
    design = String(design || s.design || 1);
    const foot = `<p class="poster-foot"><span>${esc(tpl(UI.station))}</span>${host ? `<span>${esc(host)}</span>` : ""}</p>`;
    const rows = (items) => `<dl class="prows">${items.filter((x) => x[1] != null && x[1] !== "").map((x) => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>`;
    const cta = `<p class="og-cta">${esc(tpl(UI.ogCta))}</p>`;

    const chars = (D.games || []).filter((g) => g.character && g.character.name && cover(g));
    const nLarps = get("totals.larps"), nChars = get("totals.characters"), mins = get("totals.minutes_in_game");
    const genreL = genre ? label("genres", genre) : "";

    /* Design 4 · Magazine cover: full-bleed photo, serif masthead, cover lines */
    if (design === "4") {
      const lines = `<ul class="mag-lines">
        <li class="mag-lead"><b>${esc(fmt(mins))}</b> ${esc(UI.magMinutes)}</li>
        ${fav ? `<li>${esc(UI.sumFavorite)}: <b>${esc(fav.title)}</b></li>` : ""}
        <li><b>${esc(fmt(nChars))}</b> ${esc(UI.magChars)}, <b>${esc(fmt(nLarps))}</b> ${esc(UI.magLarps)}</li>
        ${genreL ? `<li>${esc(UI.sumGenre)}: <b>${esc(genreL)}</b></li>` : ""}
      </ul>`;
      const mast = `<p class="mag-mast">${esc(UI.magMast)}</p><p class="mag-issue">${esc(tpl(UI.magIssue))}</p>`;
      if (mode === "og") {
        return `<div class="poster mag og4">${hero ? photo(hero, "mag-photo", { alt: false }) : ""}
          <div class="mag-side">${mast}${lines}${cta}</div></div>`;
      }
      return `<div class="poster mag" id="share-card">${hero ? photo(hero, "mag-photo", { alt: false }) : ""}
        <div class="mag-top">${mast}</div><div class="mag-bottom">${lines}</div></div>`;
    }

    /* Design 5 · Mixtape: loud gradient + grain, pin badges, a cassette label with side A / side B */
    if (design === "5") {
      const pins = [[fmt(nLarps), UI.magLarps], [fmt(nChars), UI.magChars], [fmt(mins), UI.pinMinutes], [genreL, UI.pinGenre]]
        .filter((x) => x[0]).map((x, i) => `<p class="pin pin${i + 1}"><b>${esc(x[0])}</b><small>${esc(x[1])}</small></p>`).join("");
      const side = (t, items) => `<div class="tape-side"><h3>${esc(t)}</h3><ol>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>`;
      const tape = `<div class="tape"><p class="tape-title">${esc(tpl(s.headline))}</p>
        <div class="tape-sides">${side(UI.sideA, topGames.slice(0, 5).map((g) => g.title))}${side(UI.sideB, crew)}</div>
        <div class="tape-reels" aria-hidden="true"><i></i><i></i></div></div>`;
      const year = `<p class="mix-year" aria-hidden="true">${esc(String(D.period))}</p>`;
      if (mode === "og") return `<div class="poster mix og5">${year}<div class="mix-pins">${pins}</div>${tape}</div>`;
      return `<div class="poster mix" id="share-card">${year}<div class="mix-pins">${pins}</div>${tape}${foot}</div>`;
    }

    /* Design 6 · Album: a scrapbook page with polaroids of the characters */
    if (design === "6") {
      const pics = chars.slice(0, mode === "og" ? 3 : 4).map((g, i) =>
        `<figure class="pola pola${i + 1}">${photo(g, "", { alt: false })}<figcaption>${esc(g.character.name)}</figcaption><span class="tape-strip"></span></figure>`).join("");
      const notes = `<div class="album-notes">
        <p class="album-title">${esc(tpl(UI.albumTitle))}</p>
        <p class="note"><b>${esc(fmt(nLarps))}</b> ${esc(UI.magLarps)}, <b>${esc(fmt(nChars))}</b> ${esc(UI.magChars)}</p>
        <p class="note"><b>${esc(fmt(mins))}</b> ${esc(UI.magMinutes)}</p>
        ${fav ? `<p class="note">${esc(UI.sumFavorite)}: <b>${esc(fav.title)}</b></p>` : ""}
      </div>`;
      if (mode === "og") return `<div class="poster album og6"><div class="album-pics">${pics}</div>${notes.replace("</div>", `${cta}</div>`)}</div>`;
      return `<div class="poster album" id="share-card"><div class="album-pics">${pics}</div>${notes}${foot}</div>`;
    }

    /* Design 2 · Signal: one huge number over the contour field, highlights as a list */
    if (design === "2") {
      const big = `<p class="sig-big">${esc(fmt(get("totals.minutes_in_game")))}</p><p class="sig-unit">${esc(UI.sumMinutes)}</p>`;
      const list = rows([[UI.sumFavorite, fav && fav.title], [UI.sumGenre, genre ? label("genres", genre) : ""],
                         [UI.sumCrew, crew[0]], [UI.sumLarps, fmt(get("totals.larps"))]]);
      if (mode === "og") {
        return `<div class="poster sig og2 cw-ultra">${traceSVG("field sig-trace", 9)}
          <div class="og2-left"><p class="og-kicker">${esc(tpl(UI.ogTitle))}</p>${big}</div>
          <div class="og2-right">${list}${cta}</div></div>`;
      }
      return `<div class="poster sig cw-ultra" id="share-card">
        <p class="sig-kicker">${esc(tpl(s.headline))}</p>
        ${traceSVG("field sig-trace", 9)}
        <div class="sig-mid">${big}</div>
        ${list}${foot}</div>`;
    }

    /* Design 3 · Deck: the year's characters as a 3×3 grid of portraits */
    if (design === "3") {
      const chars = (D.games || []).filter((g) => g.character && g.character.name).slice(0, 9);
      const grid = `<div class="deckgrid n${chars.length}">${chars.map((g) => `<figure>${photo(g, "", { alt: false })}<figcaption>${esc(g.character.name)}</figcaption></figure>`).join("")}</div>`;
      const title = `<p class="deck-title">${esc(tpl(UI.posterCast))}</p>`;
      const stats = `<div class="pstats three">${stat(UI.sumLarps, fmt(get("totals.larps")))}${stat(UI.sumMinutes, fmt(get("totals.minutes_in_game")))}${stat(UI.sumGenre, genre ? label("genres", genre) : "")}</div>`;
      if (mode === "og") {
        return `<div class="poster deckp og3 cw-sodium">${grid}<div class="og-body">${title}${stats}${cta}</div></div>`;
      }
      return `<div class="poster deckp cw-sodium" id="share-card">${title}${grid}${stats}${foot}</div>`;
    }

    if (mode === "og") {                                   // 1200×630 link preview: an invitation to click
      return `<div class="poster og cw-${pcw}">
        ${hero ? photo(hero, "poster-photo", { alt: false }) : ""}
        <div class="og-body">
          <p class="og-kicker">${esc(tpl(UI.station))}</p>
          <p class="og-title">${esc(tpl(UI.ogTitle))}</p>
          <div class="pstats">${stat(UI.sumLarps, fmt(get("totals.larps")))}${stat(UI.sumMinutes, fmt(get("totals.minutes_in_game")))}${stat(UI.sumGenre, genre ? label("genres", genre) : "")}</div>
          <p class="og-cta">${esc(tpl(UI.ogCta))}</p>
        </div>
      </div>`;
    }
    return `<div class="poster cw-${pcw}" id="share-card">
      ${hero ? photo(hero, "poster-photo", { alt: false }) : ""}
      <p class="poster-title">${esc(tpl(s.headline))}</p>
      <div class="pcols">${col(UI.sumTopLarps, topGames.map((g) => g.title))}${col(UI.sumTopCrew, crew)}</div>
      <div class="pstats">${stat(UI.sumMinutes, fmt(get("totals.minutes_in_game")))}${stat(UI.sumGenre, genre ? label("genres", genre) : "")}</div>
      ${foot}
    </div>`;
  }
  function siteUrl() { return /^https?:$/.test(location.protocol) ? location.href.split(/[?#]/)[0] : (D.site_url || ""); }
  function siteHost() { const u = siteUrl(); return u ? u.replace(/^https?:\/\//, "").replace(/\/(index\.html)?$/, "") : ""; }

  const designs = (D.share_designs && D.share_designs.length ? D.share_designs : [1]).map(String);
  let pickedDesign = designs[0];
  function shareSheetHTML() {
    const ig = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>`;
    const fb = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.2h2.4l.4-2.8h-2.8V9.2c0-.8.2-1.4 1.4-1.4h1.5V5.3c-.3 0-1.1-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8V11H8.1v2.8h2.4V21z"/></svg>`;
    const ln = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    const wa = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M4 20l1.2-3.6A8 8 0 1 1 8 19.1z"/><path fill="currentColor" d="M9.2 8.6c.2-.4.4-.4.6-.4h.5c.1 0 .3 0 .4.3l.7 1.6c.1.2 0 .4-.1.5l-.4.5c-.1.1-.1.3 0 .4.5.9 1.3 1.6 2.2 2 .1.1.3 0 .4-.1l.5-.6c.1-.2.3-.2.5-.1l1.5.7c.2.1.3.2.3.4 0 .5-.2 1.2-.8 1.5-.7.4-1.6.4-3.3-.4-1.6-.8-2.7-2.4-3-3-.4-.8-.5-1.6 0-2.3z"/></svg>`;
    const more = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>`;
    const opt = (act, icon, title, sub) => `<button class="share-opt" type="button" data-action="${act}"><span class="share-ic">${icon}</span><span class="share-tx"><b>${esc(title)}</b><small>${esc(sub)}</small></span></button>`;
    return `<div class="share-sheet" id="share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-h" hidden>
      <div class="share-panel">
        <div class="share-head"><h2 id="share-h">${esc(UI.shareTitle)}</h2><button class="share-x" type="button" data-action="share-close" aria-label="${esc(UI.close)}">×</button></div>
        ${designs.length > 1 ? `<p class="share-pick-l">${esc(UI.sharePick)}</p>` : ""}
        <div class="share-pick" role="radiogroup" aria-label="${esc(UI.sharePick)}">${designs.map((d, i) =>
          `<button class="pick" type="button" role="radio" aria-checked="${i === 0}" data-action="share-pick" data-d="${d}">
             <img src="share/story-${d}.png?v=${esc(D.generated_at || "")}" alt="" onerror="this.closest('.pick').remove()">
             <span>${esc((UI.designNames || {})[d] || `#${d}`)}</span></button>`).join("")}</div>
        ${opt("share-ig", ig, UI.shareIg, UI.shareIgSub)}
        ${opt("share-fb", fb, UI.shareFb, UI.shareFbSub)}
        ${opt("share-wa", wa, UI.shareWa, UI.shareWaSub)}
        ${opt("share-copy", ln, UI.shareCopy, siteHost() || UI.shareCopySub)}
        ${navigator.share ? opt("share-more", more, UI.shareMore, UI.shareMoreSub) : ""}
        <div class="share-qr" id="share-qr" hidden><div class="qr-img" id="qr-img"></div><p>${esc(UI.shareQr)}</p></div>
        <p class="share-msg" id="share-msg" role="status"></p>
      </div>
    </div>`;
  }

  /* ── slide renderers: return inner HTML ───────────────────── */
  const R = {
    intro(s) {
      const g = games[slugOf(s.photo)];
      return [
        g ? photo(g, "photo-hero r", { alt: false, credit: true }) : "",
        traceSVG(g ? "on-photo" : ""),
        `<div class="spacer"></div>`,
        s.kicker ? r(1, esc(tpl(s.kicker)), "p", "kicker") : "",
        r(2, esc(tpl(s.headline)), "h1", "headline"),
        s.sub ? r(3, esc(tpl(s.sub)), "p", "sub") : "",
        UI.tapHint && s._i === 0 ? r(4, esc(UI.tapHint), "p", "hint") : ""
      ].join("");
    },

    "big-number"(s) {
      const v = num(s.value);
      if (typeof v !== "number") return null;
      const g = s.photo ? games[slugOf(s.photo)] : null;
      const len = fmt(Math.round(v)).length;
      const size = len > 5 ? "md" : len > 4 ? "" : "xl";
      return [
        g ? photo(g, "photo-hero r", { credit: true }) : "",
        g ? traceSVG("on-photo") : traceSVG("field", 9),
        g ? `<div class="spacer"></div>` : "",
        r(1, count(v), "p", `big ${size}`),
        r(2, esc(tpl(s.headline)), "h2", "headline"),
        s.sub ? r(3, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    stats(s) {
      let items = s.items;
      if (s.from) {
        items = (get(s.from) || []).map((x) => ({ n: x.total, forms: (LABELS[s.labelKind] || {})[x.key] || x.key.replace(/_/g, " ") }))
          .concat((s.items || []).map((x) => ({ n: num(x.value), forms: x.label })));   // extra rows after the counted stats
      } else {
        items = (items || []).map((x) => ({ n: num(x.value), forms: x.label }));
      }
      items = items.filter((x) => typeof x.n === "number" && x.n > 0);
      if (!items.length) return null;
      const dense = items.length > 4;
      const tiles = s.style === "tiles";
      const tileCw = s.tileCw || ["magenta", "sodium", "ice", "violet"];
      const lis = items.map((x, i) => {
        const inner = `<span class="n">${count(x.n)}</span><span class="l">${esc(plural(x.n, x.forms))}</span>`;
        return tiles ? `<li class="r cw-${tileCw[i % tileCw.length]}" style="--i:${i + 2}">${inner}</li>` : r(i + 2, inner, "li");
      }).join("");
      return [
        r(0, esc(tpl(s.headline)), "h2", "headline sm"),
        `<ul class="stats ${tiles ? "tiles" : ""} ${sizeCls(items.length)} ${dense ? "dense" : ""}">${lis}</ul>`,
        s.sub ? r(items.length + 2, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    ranking(s) {
      const drop = new Set(s.excludeNames || []);           // e.g. break a tie by leaving someone out
      const items = (get(s.items) || []).filter((it) => !drop.has(it.name)).slice(0, s.limit || 5);
      if (!items.length) return null;
      const field = s.value || "count";
      const names = items.map((it) => label(s.labelKind, it.name));
      const small = names.some((n) => String(n).length > 16);
      const lis = items.map((it, i) => {
        const n = it[field];
        const n2 = s.value2 ? it[s.value2] : null;
        const v2 = typeof n2 === "number" ? `<small>${esc(fmt(n2))} ${esc(plural(n2, s.value2Label))}</small>` : "";
        const inner = `<span class="pos">${i + 1}</span><span class="name">${esc(names[i])}</span><span class="val">${esc(fmt(n))} ${esc(plural(n, s.valueLabel))}${v2}</span>`;
        if (s.style === "podium") {          // #1 as a hero tile, the rest as a 2-column grid of small tiles
          const tc = s.tileCw || ["ultra", "ice", "magenta", "violet", "ice"];
          const hero = i === 0;
          return `<li class="r cw-${tc[i % tc.length]} ${hero ? "hero" : ""}" style="--i:${i + 1}">
            <span class="pos">${i + 1}</span><span class="name">${esc(names[i])}</span>
            <span class="val">${esc(fmt(n))} ${esc(plural(n, s.valueLabel))}${v2}</span></li>`;
        }
        if (s.style === "tiles") {           // same anatomy as stats tiles: one big figure + name with one detail line
          const tc = s.tileCw || ["magenta", "sodium", "ice", "violet"];
          const meta = [`${fmt(n)} ${plural(n, s.valueLabel)}`].concat(typeof n2 === "number" ? [`${fmt(n2)} ${plural(n2, s.value2Label)}`] : []).join(", ");
          return `<li class="r cw-${tc[i % tc.length]}" style="--i:${i + 1}"><span class="pos">${i + 1}</span>
            <span class="nm"><span class="name">${esc(names[i])}</span><span class="meta">${esc(meta)}</span></span></li>`;
        }
        return r(i + 1, inner, "li");
      }).join("");
      return [
        r(0, esc(tpl(s.headline, { labelKind: s.labelKind })), "h2", "headline sm"),
        `<ol class="rank ${s.style === "tiles" || s.style === "podium" ? s.style : ""} ${sizeCls(items.length)} ${small ? "small-names" : ""}">${lis}</ol>`,
        s.sub ? r(items.length + 1, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    gallery(s) {
      const chars = (D.games || []).filter((g) => g.character && g.character.name);
      if (!chars.length) return null;
      const shown = chars.slice(0, 12);
      const figs = shown.map((g, i) =>
        r(i + 1, `${photo(g, "", { alt: false })}<figcaption>${esc(g.character.name)}</figcaption>`, "figure")).join("");
      return [
        `<div class="gallery ${shown.length > 9 ? "dense" : ""}">${figs}</div>`,
        `<div class="spacer"></div>`,
        r(shown.length + 1, esc(tpl(s.headline)), "h2", "headline sm"),
        s.sub ? r(shown.length + 2, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    persona(s) {
      const p = S.persona || {};
      if (!p.name) return null;
      const chips = (get(s.chips) || []).slice(0, 6).map((c, i) => r(i + 4, esc(label(s.labelKind, c.name)), "li")).join("");
      return [
        r(0, esc(tpl(s.headline)), "p", "kicker"),
        r(1, esc(p.name), "h2", "persona-name"),
        p.line ? r(2, esc(p.line), "p", "persona-line") : "",
        chips ? `<ul class="chips">${chips}</ul>` : "",
        traceSVG("persona-trace"),
        s.sub ? r(10, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    game(s) {
      const g = games[slugOf(s.slug)];
      if (!g) return null;
      const want = s.facts || ["rating", "hours", "players"];          // add "km" to show travel
      const facts = [];
      want.forEach((f) => {
        if (f === "rating" && g.rating != null) facts.push([`${fmt(g.rating)}/10`, UI.rating]);
        if (f === "hours" && g.hours_in_game) facts.push([fmt(g.hours_in_game), UI.hours]);
        if (f === "players" && g.player_count) facts.push([fmt(g.player_count), UI.players]);
        if (f === "km" && g.travel_km) facts.push([fmt(g.travel_km), UI.km]);
      });
      const ul = facts.map((f, i) => r(i + 3, `<b>${esc(f[0])}</b><span>${esc(f[1])}</span>`, "li")).join("");
      return [
        photo(g, "photo-hero r", { credit: true }),
        s.kicker ? r(1, esc(tpl(s.kicker)), "p", "kicker") : "",
        r(2, esc(g.title), "h2", `game-title ${g.title.length > 34 ? "long" : ""}`),
        ul ? `<ul class="facts">${ul}</ul>` : "",
        `<div class="spacer"></div>`,
        s.sub ? r(8, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    "game-ranking"(s) {
      const skip = new Set((s.exclude || []).map(slugOf));
      const list = (get(s.items) || []).filter((sl) => !skip.has(sl)).slice(0, s.limit || 5).map((sl) => games[sl]).filter(Boolean);
      if (!list.length) return null;
      const lis = list.map((g, i) => r(i + 1,
        `${photo(g, "", { alt: false })}<span class="name">${esc(g.title)}</span><span class="score">${esc(fmt(g.rating))}</span>`, "li")).join("");
      return [
        r(0, esc(tpl(s.headline)), "h2", "headline sm"),
        `<ol class="toplist ${sizeCls(list.length)}">${lis}</ol>`,
        s.sub ? r(list.length + 1, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    distance(s) {
      const km = num(s.value);
      if (typeof km !== "number" || km <= 0) return null;
      const pct = PCT.format(km / EARTH_KM);
      return [
        traceSVG("field", 9),
        r(1, count(km), "p", `big ${fmt(Math.round(km)).length > 5 ? "md" : fmt(Math.round(km)).length > 4 ? "" : "xl"}`),
        r(2, esc(tpl(s.headline)), "h2", "headline"),
        r(3, esc(tpl(UI.earth, { pct })), "p", "sub"),
        s.sub ? r(4, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    moments(s) {
      const items = (s.items || []).filter((m) => m.text);
      if (!items.length) return null;
      const lis = items.map((m, i) => {
        const g = games[slugOf(m.slug)];
        const pi = typeof m.photo === "number" ? m.photo : undefined;   // optional index into that game's photos
        return r(i + 1, `${g ? photo(g, "", { alt: false, index: pi }) : "<span></span>"}<div><p>${esc(tpl(m.text))}</p>${g ? `<small>${esc(g.title)}</small>` : ""}</div>`, "li");
      }).join("");
      return [
        r(0, esc(tpl(s.headline)), "h2", "headline sm"),
        `<ul class="moments ${sizeCls(items.length)} ${items.length > 4 ? "dense" : ""}">${lis}</ul>`
      ].join("");
    },

    /* Character trading cards: a deck dealt one by one during the slide */
    cards(s) {
      let list;
      if (Array.isArray(s.items) && s.items.length) {
        list = s.items.map((it) => ({ g: games[slugOf(it.slug)], line: it.line }));
      } else {
        list = (D.games || []).map((g) => ({ g }));
      }
      list = list.filter((x) => x.g && x.g.character && x.g.character.name).slice(0, 16);
      if (!list.length) return null;
      const total = list.length;
      const cards = list.map((x, i) => {
        const g = x.g, c = g.character;
        const arche = c.archetype ? label("archetypes", c.archetype) : "";
        const fate = s.fate && c.fate ? (UI.fates[c.fate] || label("fates", c.fate)) : "";   // fate badge only when asked: fate: true
        const inten = typeof g.intensity === "number" ? Math.max(0, Math.min(10, g.intensity)) : null;
        const meter = inten == null ? "" :
          `<div class="tc-stat"><span class="meter" role="img" aria-label="${esc(fmt(inten))}/10">${
            Array.from({ length: 10 }, (_, k) => `<i class="${k < Math.round(inten) ? "on" : ""}"></i>`).join("")
          }</span><span class="tc-l">${esc(UI.cardIntensity)} ${esc(fmt(inten))}</span></div>`;
        const rating = g.rating == null || s.rating === false ? "" :   // rating: false hides the score
         
          `<div class="tc-stat"><b>${esc(fmt(g.rating))}</b><span class="tc-l">${esc(UI.cardRating)}</span></div>`;
        const name = c.name.length > 18 ? "long" : "";
        return `<article class="tcard" style="--n:${i}" aria-label="${esc(c.name)}">
          <div class="tc-photo">${photo(g, "", { alt: false, credit: true })}${fate ? `<span class="pin">${esc(fate)}</span>` : ""}</div>
          <div class="tc-body">
            <p class="tc-top">${arche ? `<span>${esc(arche)}</span>` : "<span></span>"}<span class="tc-no">${i + 1}/${total}</span></p>
            <h3 class="tc-name ${name}">${esc(c.name)}</h3>
            <p class="tc-game">${esc(g.title)}</p>
            ${x.line ? `<p class="tc-line">${esc(tpl(x.line))}</p>` : ""}
            <div class="tc-stats">${rating}${meter}</div>
          </div>
        </article>`;
      }).join("");
      return [
        r(0, esc(tpl(s.headline)), "h2", "headline sm"),
        `<div class="deck r" style="--i:1">${cards}</div>`,
        total > 1 ? r(2, `<button class="deck-btn" type="button" data-action="card-prev" aria-label="${esc(UI.cardPrev)}"><span aria-hidden="true">‹</span></button><button class="deck-btn" type="button" data-action="card-next" aria-label="${esc(UI.cardNext)}"><span aria-hidden="true">›</span></button>`, "div", "deck-nav") : "",
        s.sub ? r(2, esc(tpl(s.sub)), "p", "sub") : ""
      ].join("");
    },

    /* Guess before the reveal */
    reveal(s) {
      const ans = num(s.answer);
      if (typeof ans !== "number") return null;
      let opts = (s.options || []).map(num).filter((v) => typeof v === "number");
      const same = (a, b) => Math.abs(a - b) < 1e-9;
      if (!opts.some((v) => same(v, ans))) opts = opts.slice(0, 2).concat(ans);
      opts = opts.filter((v, i, a) => a.findIndex((w) => same(v, w)) === i).slice(0, 4);   // keep the author's order
      if (opts.length < 2) return null;
      const btns = opts.map((v, i) =>
        r(i + 1, `<button class="opt" type="button" data-action="pick" data-v="${v}"${same(v, ans) ? ' data-right="1"' : ""}><span class="opt-v">${esc(fmt(v))}</span><span class="opt-mark" aria-hidden="true"></span></button>`, "li")).join("");
      return [
        r(0, esc(tpl(s.question)), "h2", "headline sm question"),
        `<ul class="opts">${btns}</ul>`,
        UI.revealHint ? r(opts.length + 1, esc(UI.revealHint), "p", "hint reveal-hint") : "",
        `<div class="spacer"></div>`,
        `<div class="answer" aria-hidden="true">`,
        traceSVG(),
        `<p class="big md">${count(ans, "pending")}</p>`,
        `<h3 class="headline">${esc(tpl(s.headline))}</h3>`,
        s.sub ? `<p class="sub">${esc(tpl(s.sub))}</p>` : "",
        `</div>`
      ].join("");
    },

    /* Final screen = a full-height poster (also rendered to share/story.png at build time),
       one prominent Share button opening a share panel. */
    summary(s) {
      return [
        r(0, posterHTML(s), "div", "poster-wrap"),
        r(1, `<button class="btn primary share-btn" type="button" data-action="share-open">${esc(UI.share)}</button>`, "div", "actions"),
        r(2, `<button class="linkbtn" type="button" data-action="replay">${esc(UI.replay)}</button>`, "div", "actions-sub"),
        shareSheetHTML()
      ].join("");
    }
  };

  const DUR = { ranking: 9000, moments: 11000, "game-ranking": 9000, stats: 8000, gallery: 8000, persona: 8000, game: 8000, summary: Infinity };

  /* Per-type behaviour while a slide is on air: enter() on arrival, tick(elapsed) every frame. */
  const HOOKS = {
    cards: {
      dur: (el) => el.querySelectorAll(".tcard").length * CARD_MS + 1600,
      enter(sl) { sl.at = -1; this.tick(sl, 0); },
      /* manual flip: move the deck and re-sync the slide clock so auto-dealing continues from there */
      step(sl, d) {
        const n = sl.el.querySelectorAll(".tcard").length;
        const to = sl.at + d;
        if (to < 0) { prev(); return; }
        if (to >= n) { next(); return; }
        elapsed = 400 + to * CARD_MS;
        this.tick(sl, elapsed);
      },
      tick(sl, elapsed) {
        const cards = sl.el.querySelectorAll(".tcard");
        const at = Math.min(cards.length - 1, Math.floor(Math.max(0, elapsed - 400) / CARD_MS));
        if (at === sl.at) return;
        sl.at = at;
        cards.forEach((c, i) => {
          const k = i - at;
          c.style.setProperty("--k", Math.max(-1, Math.min(k, 3)));
          c.classList.toggle("gone", k < 0);
          c.classList.toggle("top", k === 0);
          c.setAttribute("aria-hidden", k === 0 ? "false" : "true");
        });
      }
    },
    summary: { enter() { prepareStoryFile(); } },
    reveal: {
      dur: () => REVEAL_WAIT + REVEAL_HOLD,
      enter(sl) {
        sl.revealed = false;
        sl.el.classList.remove("revealed");
        sl.el.querySelector(".answer").setAttribute("aria-hidden", "true");
        sl.el.querySelectorAll(".opt").forEach((b) => {
          b.disabled = false; b.classList.remove("picked", "right", "wrong"); b.removeAttribute("aria-pressed");
        });
        const c = sl.el.querySelector(".answer .count");
        if (c) { c.classList.add("pending"); c.textContent = fmt(0); }
      },
      tick(sl, elapsed) { if (!sl.revealed && elapsed >= REVEAL_WAIT) revealAnswer(sl, null); }
    }
  };

  /* ── build-time share images: index.html?render=og|story ──── */
  const RENDER = new URLSearchParams(location.search).get("render");
  if (RENDER === "og" || RENDER === "story") {
    const sum = S.slides.find((x) => x.type === "summary") || { headline: "{player.name} {period}" };
    document.body.className = `render render-${RENDER}`;
    const design = new URLSearchParams(location.search).get("design") || sum.design || 1;
    document.body.innerHTML = `<div class="render-root">${posterHTML(sum, RENDER, design)}</div>`;
    return;
  }

  /* ── build ───────────────────────────────────────────────── */
  const slides = [];
  S.slides.forEach((s) => {
    const fn = R[s.type];
    if (!fn) { console.warn("[wrapped] unknown slide type skipped:", s.type); return; }
    let html = null;
    s._i = slides.length;
    try { html = fn(s); } catch (e) { console.warn("[wrapped] slide skipped:", s.type, e); }
    if (!html) return;
    const cw = s.cw && CW[s.cw] ? s.cw : CW_ORDER[slides.length % CW_ORDER.length];
    const el = document.createElement("section");
    el.className = `slide t-${s.type} cw-${cw}`;
    el.setAttribute("aria-roledescription", UI.ariaSlide);
    el.innerHTML = html;
    $slides.appendChild(el);
    const heading = el.querySelector("h1:not(.share-sheet *),h2:not(.share-sheet *),.poster-title");
    const hook = HOOKS[s.type] || null;
    const dur = s.duration || (hook && hook.dur ? hook.dur(el) : 0) || DUR[s.type] || 6000;
    slides.push({ el, cw, type: s.type, hook, dur, title: heading ? heading.textContent.trim() : "" });
  });
  if (!slides.length) return;

  /* dial: one segment per slide on a tuning scale, a needle sweeping through the current one */
  const $track = document.getElementById("dial-track");
  const $needle = document.getElementById("dial-needle");
  $track.innerHTML = slides.map(() => '<span class="tick"><span class="fill"></span></span>').join("");
  const ticks = Array.from($track.children);
  let geo = [], needleX = null;
  function measure() { geo = ticks.map((t) => [t.offsetLeft, t.offsetWidth]); }

  /* ── state & navigation ─────────────────────────────────── */
  let idx = -1, elapsed = 0, last = 0, holding = false, paused = false, hidden = false;
  const $live = document.getElementById("live");
  const $badge = document.getElementById("pause-badge");
  let trace = null, traceT0 = 0, cx = 0.62, cxTarget = 0.62, kick = 0;

  function go(i, opts) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === idx && !(opts && opts.force)) return;
    if (idx >= 0) slides[idx].el.classList.remove("active");
    idx = i; elapsed = 0;
    const cur = slides[idx];
    if (opts && opts.force) { cur.el.classList.remove("active"); void cur.el.offsetWidth; }
    if (cur.hook && cur.hook.enter) cur.hook.enter(cur);
    cur.el.classList.add("active");
    $stage.className = `stage cw-${cur.cw}`;
    $stage.dataset.type = cur.type;
    document.body.style.setProperty("--bd", CW[cur.cw]);
    document.body.style.setProperty("--bd2", CW[slides[(idx + 1) % slides.length].cw]);
    ticks.forEach((t, k) => {
      t.classList.toggle("done", k < idx);
      t.classList.toggle("now", k === idx);
      t.firstChild.style.setProperty("--p", k < idx ? 1 : 0);
    });
    try { history.replaceState(null, "", `#slide=${idx + 1}`); } catch (e) { /* file:// in some browsers */ }
    $live.textContent = `${tpl(UI.slideOf, { n: idx + 1, total: slides.length })}: ${cur.title}`;
    animateCounts(cur.el);
    trace = cur.el.querySelector(".trace:not(.card-trace)");
    traceT0 = performance.now();
    if (trace) drawTrace(trace, 0, reduced || paused ? 1 : 0.35);
  }
  const next = () => { if (idx < slides.length - 1) go(idx + 1); };
  const prev = () => go(idx - 1);

  function setPaused(p) {
    paused = p;
    $badge.hidden = !p;
    $badge.textContent = UI.paused;
    $stage.classList.toggle("is-paused", p);
  }
  $badge.addEventListener("click", () => setPaused(false));

  function drawTrace(svg, t, lock) {
    const paths = svg.children;
    for (let i = 0; i < paths.length; i++) paths[i].setAttribute("d", traceD(i, t, lock, cx, kick, paths.length));
  }

  function loop(t) {
    const dt = last ? Math.min(t - last, 100) : 0; last = t;
    const cur = slides[idx];
    const running = cur && !paused && !holding && !hidden;
    let p = 0.5;
    if (cur && isFinite(cur.dur)) {
      if (running) elapsed += dt;
      p = Math.min(1, elapsed / cur.dur);
      ticks[idx].firstChild.style.setProperty("--p", p);
      if (cur.hook && cur.hook.tick) cur.hook.tick(cur, elapsed);
      if (p >= 1 && running) next();
    }
    /* needle glides to where the broadcast is */
    if (geo.length && slides[idx]) {
      const g = geo[idx], target = g[0] + g[1] * p;
      needleX = needleX == null || reduced ? target : needleX + (target - needleX) * Math.min(1, dt / 90);
      $needle.style.transform = `translateX(${needleX.toFixed(1)}px)`;
    }
    if (trace && !reduced && running) {
      const age = t - traceT0;
      cx += (cxTarget - cx) * 0.06;
      kick *= 0.92;
      drawTrace(trace, t, 1 - Math.exp(-age / 480));
    }
    requestAnimationFrame(loop);
  }

  /* count-up with the width axis stretching like a signal locking in */
  function animateCounts(el) {
    el.querySelectorAll(".count:not(.pending)").forEach(runCount);
  }
  function runCount(c) {
    const to = parseFloat(c.dataset.to), dec = +c.dataset.dec;
    const host = c.closest(".big, .n") || c;
    if (reduced) { c.textContent = fmt(to); host.style.setProperty("--w", 100); return; }
    const t0 = performance.now(), dur = 1300;
    const nf = new Intl.NumberFormat(lang, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      c.textContent = nf.format(to * e);
      host.style.setProperty("--w", 75 + 25 * e);
      if (k < 1 && c.isConnected) requestAnimationFrame(step);
    })(t0);
  }

  function revealAnswer(sl, btn) {
    if (sl.revealed) return;
    sl.revealed = true;
    const right = sl.el.querySelector(".opt[data-right]");
    sl.el.querySelectorAll(".opt").forEach((b) => { b.disabled = true; });
    if (btn) {
      btn.classList.add("picked", btn === right ? "right" : "wrong");
      btn.setAttribute("aria-pressed", "true");
    }
    if (right) right.classList.add("right");
    sl.el.classList.add("revealed");
    const ans = sl.el.querySelector(".answer");
    ans.setAttribute("aria-hidden", "false");
    const c = ans.querySelector(".count");
    if (c) { c.classList.remove("pending"); runCount(c); }
    if (sl === slides[idx]) {
      elapsed = Math.max(elapsed, REVEAL_WAIT);
      trace = ans.querySelector(".trace"); traceT0 = performance.now(); kick = 6;
      if (trace) drawTrace(trace, 0, reduced || paused ? 1 : 0.35);
      const h = ans.querySelector(".headline");
      $live.textContent = `${tpl(UI.answerIs, { answer: c ? fmt(parseFloat(c.dataset.to)) : "" })}. ${h ? h.textContent : ""}`;
    }
  }

  /* ── input ───────────────────────────────────────────────── */
  let down = null, holdTimer = 0, lastMove = null;
  $stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, a, .share-sheet")) return;
    down = { x: e.clientX, y: e.clientY };
    try { $stage.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
    holdTimer = setTimeout(() => { holding = true; $stage.classList.add("is-held"); }, 220);
  });
  $stage.addEventListener("pointermove", (e) => {
    const rect = $stage.getBoundingClientRect();
    cxTarget = Math.max(0.12, Math.min(0.88, (e.clientX - rect.left) / rect.width));
    if (lastMove) kick = Math.min(5, kick + Math.hypot(e.clientX - lastMove[0], e.clientY - lastMove[1]) / 60);
    lastMove = [e.clientX, e.clientY];
  });
  function endPointer(e, cancel) {
    clearTimeout(holdTimer);
    $stage.classList.remove("is-held");
    if (!down) return;
    const wasHolding = holding; holding = false;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (cancel || wasHolding) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      const cur = slides[idx];
      if (cur.hook && cur.hook.step) { cur.hook.step(cur, dx < 0 ? 1 : -1); return; }   // swipe flips cards
      dx < 0 ? next() : prev(); return;
    }
    if (paused) { setPaused(false); return; }
    const rect = $stage.getBoundingClientRect();
    (e.clientX - rect.left < rect.width / 3) ? prev() : next();
  }
  $stage.addEventListener("pointerup", (e) => endPointer(e, false));
  $stage.addEventListener("pointercancel", (e) => endPointer(e, true));
  $stage.addEventListener("contextmenu", (e) => e.preventDefault());

  document.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("button") && (e.key === " " || e.key === "Enter")) return;
    if (e.key === " ") { e.preventDefault(); setPaused(!paused); }          // space: pause / resume, like a player
    else if (["ArrowRight", "PageDown"].includes(e.key)) { e.preventDefault(); next(); }
    else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(slides.length - 1);
    else if (e.key === "p" || e.key === "k") setPaused(!paused);
  });
  document.addEventListener("visibilitychange", () => { hidden = document.hidden; });
  window.addEventListener("resize", measure);
  window.addEventListener("hashchange", () => {
    const m = location.hash.match(/slide=(\d+)/);
    if (m && +m[1] - 1 !== idx) go(+m[1] - 1);
  });

  /* in-slide buttons (never navigate) */
  $slides.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-action]");
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.action === "replay") go(0);
    if (b.dataset.action === "pick") revealAnswer(slides[idx], b);
    if (b.dataset.action === "card-prev" || b.dataset.action === "card-next") {
      const cur = slides[idx];
      if (cur.hook && cur.hook.step) cur.hook.step(cur, b.dataset.action === "card-next" ? 1 : -1);
    }
    if (b.dataset.action === "share-open") openShare(true);
    if (b.dataset.action === "share-close") openShare(false);
    if (b.dataset.action === "share-ig") shareInstagram();
    if (b.dataset.action === "share-fb") shareFacebook();
    if (b.dataset.action === "share-copy") copyLink();
    if (b.dataset.action === "share-pick") {
      pickedDesign = b.dataset.d;
      b.parentElement.querySelectorAll(".pick").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      say("");
    }
    if (b.dataset.action === "share-wa") shareWhatsApp();
    if (b.dataset.action === "share-more") shareMore();
  });


  /* ── share panel ─────────────────────────────────────────── */
  const $sheet = () => document.getElementById("share-sheet");
  const say = (t) => { const m = document.getElementById("share-msg"); if (m) m.textContent = t || ""; };
  function openShare(on) {
    const sh = $sheet(); if (!sh) return;
    sh.hidden = !on; say("");
    const q = document.getElementById("share-qr"); if (q) q.hidden = true;
    if (on) { setPaused(true); $badge.hidden = true; sh.querySelector(".share-opt").focus(); }
    else { setPaused(false); const b = document.querySelector('[data-action="share-open"]'); if (b) b.focus(); }
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $sheet() && !$sheet().hidden) openShare(false); });
  $slides.addEventListener("click", (e) => { if (e.target === $sheet()) openShare(false); });   // tap outside the panel

  /* Instagram has no web share link. Phones: hand the Story image to the system share sheet
     (Instagram opens its Story composer). The file is fetched ahead of time because iOS only
     allows share() directly inside the tap. Desktop: a QR code to continue on the phone. */
  const storyFiles = {};
  async function prepareStoryFile() {
    if (!navigator.canShare || !/^https?:$/.test(location.protocol)) return;
    await Promise.all(designs.map(async (d) => {
      if (storyFiles[d]) return;
      try {
        const blob = await (await fetch(`share/story-${d}.png?v=${encodeURIComponent(D.generated_at || "")}`)).blob();
        const f = new File([blob], `larp-wrapped-${D.period}-${d}.png`, { type: "image/png" });
        if (navigator.canShare({ files: [f] })) storyFiles[d] = f;
      } catch (e) { /* no image → QR route */ }
    }));
  }
  function shareInstagram() {
    const storyFile = storyFiles[pickedDesign];
    if (storyFile) {
      navigator.share({ files: [storyFile] }).catch((e) => { if (e && e.name !== "AbortError") showQr(); });
      say(UI.shareIgHint);
      return;
    }
    showQr();
  }
  function loadScript(src) {
    return new Promise((ok, fail) => {
      const sc = document.createElement("script");
      sc.src = src; sc.onload = ok; sc.onerror = fail;
      document.head.appendChild(sc);
    });
  }
  async function showQr() {
    const u = siteUrl();
    if (!u) { say(UI.shareNeedsUrl); return; }
    const box = document.getElementById("share-qr"), img = document.getElementById("qr-img");
    box.hidden = false; say("");
    if (img.firstChild) return;
    try {
      if (!window.qrcode) await loadScript("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js");
      const qr = window.qrcode(0, "M");
      qr.addData(`${u}#slide=${slides.length}`); qr.make();
      img.innerHTML = qr.createSvgTag(4, 0);
    } catch (e) { img.textContent = u; }
  }
  function shareWhatsApp() {
    const u = shareUrl();
    if (!u) { say(UI.shareNeedsUrl); return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${tpl(UI.shareText)} ${u}`)}`, "_blank", "noopener");
  }
  /* link with the picked design's preview: share/N.html forwards to the wrap */
  function shareUrl() {
    const u = siteUrl();
    if (!u) return "";
    return /^https?:$/.test(location.protocol) || D.site_url ? `${u.replace(/index\.html$/, "")}share/${pickedDesign}.html` : u;
  }
  function shareFacebook() {
    const u = shareUrl();
    if (!u) { say(UI.shareNeedsUrl); return; }
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`, "_blank", "noopener,width=640,height=600");
  }
  async function copyLink() {
    const u = siteUrl().replace(/index\.html$/, "");   // plain main address; FB/WhatsApp keep per-design links
    if (!u) { say(UI.shareNeedsUrl); return; }
    try { await navigator.clipboard.writeText(u); say(UI.shareCopied); return; } catch (e) { /* fall back */ }
    const t = document.createElement("textarea");
    t.value = u; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (e) { /* ignore */ }
    t.remove(); say(ok ? UI.shareCopied : u);
  }
  async function shareMore() {
    try { await navigator.share({ title: document.title, text: tpl(UI.shareText), url: shareUrl() || undefined }); }
    catch (e) { if (!e || e.name !== "AbortError") say(UI.shareNeedsUrl); }
  }

  /* ── start ───────────────────────────────────────────────── */
  measure();
  const m = location.hash.match(/slide=(\d+)/);
  go(m ? +m[1] - 1 : 0);
  /* programmatic focus without a ring; the ring only shows once the keyboard is used */
  $slides.focus({ preventScroll: true, focusVisible: false });
  document.addEventListener("keydown", (e) => { if (!e.metaKey && !e.ctrlKey) document.body.classList.add("kbd"); }, true);
  document.addEventListener("pointerdown", () => document.body.classList.remove("kbd"), true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  requestAnimationFrame(loop);
})();
