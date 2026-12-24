/* LARP Wrapped — copy layer. Written per wrap; the theme (app.js/styles.css) is generic.
 * Templates in strings:  {path.to.value}   → value from WRAPPED_DATA (numbers localised)
 *                        {label:path}      → value passed through `labels` (by slide's labelKind or auto)
 *                        {plural:path|one|few|many} → number + Polish plural form
 *                        {game:path.to.slug|field}  → field of that game (e.g. title, player_count)
 * Slugs may be literal or "@path" (resolved from WRAPPED_DATA).
 */
window.WRAPPED_STORY = {
  persona: { name: "Szara Eminencja", line: "Intrygant, który czasem nosi koronę" },

  labels: {
    genres: {
      "drama": "dramat", "fantasy": "fantasy",
      "parallel-universes": "równoległe światy", "mystery": "zagadka", "horror": "horror",
      "thriller": "thriller", "romance": "romans", "action": "akcja", "adventure": "przygoda",
      "dystopia": "dystopia", "americana": "americana", "post-apo": "postapo"
    },
    archetypes: {
      "trickster": "intrygant", "leader": "przywódca", "mystic": "mistyk", "romantic": "romantyk",
      "merchant": "kupiec", "healer": "uzdrowiciel", "spy": "szpieg", "warrior": "wojownik",
      "scholar": "uczony", "villain": "złoczyńca", "outcast": "wyrzutek", "comic-relief": "błazen",
      "other": "inny"
    },
    stats: {
      "manual_pages": ["strona manualu do pracy Core Ops na Bunkrze", "strony manualu do pracy Core Ops na Bunkrze", "stron manualu do pracy Core Ops na Bunkrze"],
      "sheet_pages": ["przeczytana strona kart postaci", "przeczytane strony kart postaci", "przeczytanych stron kart postaci"],
      "pages_written": ["strona materiałów, którą napisałeś", "strony materiałów, które napisałeś", "stron materiałów, które napisałeś"],
      "coins_flipped": ["rzucona moneta", "rzucone monety", "rzuconych monet"],
      "outfits": ["strój na jeden larp: Igrzyska Śmierci", "stroje na jeden larp: Igrzyska Śmierci", "strojów na jeden larp: Igrzyska Śmierci"],
      "runs": ["run Pstryka", "runy Pstryka", "runów Pstryka"]
    }
  },

  ui: {
    station: "LARP Wrapped {period}",
    slideOf: "Segment {n} z {total}",
    tapHint: "Stuknij, żeby przejść dalej",
    revealHint: "Stuknij, żeby zgadnąć",
    share: "Udostępnij",
    shareTitle: "Udostępnij swój rok", close: "Zamknij",
    shareText: "Mój larpowy rok {period}",
    shareIg: "Instagram", shareIgSub: "Grafika do relacji",
    shareFb: "Facebook", shareFbSub: "Post z kartą podglądu",
    shareWa: "WhatsApp", shareWaSub: "Wyślij na czat",
    sharePick: "Wybierz wygląd",
    designNames: { 7: "Magazyn", 5: "Mixtape", 6: "Album" },
    shareQr: "Instagram działa z telefonu. Zeskanuj kod, otwórz tę stronę na telefonie i udostępnij relację.",
    shareCopy: "Kopiuj link", shareCopySub: "Wklej, gdzie chcesz",
    shareMore: "Więcej…", shareMoreSub: "Messenger, e-mail i inne",
    shareIgHint: "Wybierz Instagram, potem Relację. Link do strony dodasz naklejką „Link”.",
    shareNeedsUrl: "Udostępnianie linku zadziała po publikacji strony.",
    shareCopied: "Link skopiowany.",
    ogTitle: "{player.name}: mój larpowy rok {period}",
    ogCta: "Zobacz cały rok",
    posterCast: "{player.name}: {totals.characters} postaci w {period}",
    magMast: "LARP Wrapped", magIssue: "Wydanie {period}: {player.name}",
    magMinutes: "minut w grze", magChars: "postaci", magLarps: "larpów",
    pinMinutes: "min w grze", pinGenre: "gatunek roku",
    sideA: "Strona A: top larpy", sideB: "Strona B: ekipa", albumTitle: "{player.name}, rok {period}",
    cardPrev: "Poprzednia karta", cardNext: "Następna karta",
    replay: "Od początku",
    paused: "Pauza",
    ariaStory: "relacja", ariaSlide: "segment",
    description: "Larpowy rok w pigułce: postacie, ludzie, liczby i momenty.",
    rating: "ocena", hours: "godzin w grze", players: "graczy", km: "km w drodze",
    earth: "To {pct} obwodu Ziemi.",
    cardIntensity: "intensywność",
    cardRating: "ocena",
    fates: {
      survived: "przeżył",
      died: "zginął",
      ascended: "wyniesiony",
      exiled: "wygnany",
      imprisoned: "uwięziony",
      transformed: "odmieniony",
      unknown: "los nieznany",
      other: "inny los"
    },
    sumGenre: "Gatunek roku", sumFavorite: "Larp roku", sumMinutes: "Minut w grze",
    sumTopLarps: "Top larpy", sumTopCrew: "Ekipa roku",
    sumCrew: "Kompan roku", sumLarps: "Larpy", sumKm: "Przebyte kilometry"
  },

  slides: [
    // ── warm intro ──────────────────────────────────────────
    { type: "intro", cw: "ultra", photo: "2026-04-10-igrzyska-smierci-los-ktory-nie-sprzyja",
      headline: "{player.name}, oto Twój larpowy rok {period}",
      sub: "{plural:totals.larps|larp|larpy|larpów} i {plural:totals.characters|postać|postacie|postaci}. Zobaczmy, kim byłeś w tym roku." },

    { type: "game", cw: "sodium", slug: "@highlights.first",
      kicker: "Pierwszy larp roku",
      sub: "Rok otworzyłeś rzutem monetą. Własną grą o konsekwencjach, nie o decyzjach." },

    // ── volume ──────────────────────────────────────────────
    { type: "reveal", cw: "magenta",
      question: "Ile minut spędziłeś w tym roku w grze?",
      options: [4980, 6600, "totals.minutes_in_game"],
      answer: "totals.minutes_in_game",
      headline: "minut w grze",
      sub: "To {plural:totals.hours_in_game|godzina|godziny|godzin} w ciągu {plural:totals.days|dnia|dni|dni}. Bleed w cenie." },

    { type: "stats", cw: "ultra", style: "tiles", tileCw: ["magenta", "sodium", "ice"],
      headline: "Rok pełen ról",
      items: [
        { value: "totals.larps", label: ["larp", "larpy", "larpów"] },
        { value: "totals.characters", label: ["postać", "postacie", "postaci"] },
        { value: "totals.organizer_runs", label: ["raz za kulisami", "razy za kulisami", "razy za kulisami"] }
      ],
      sub: "Trzy runy Pstryka, Goodnight Miami i 4th of July. Reszta po stronie graczy." },

    // ── identity ────────────────────────────────────────────
    { type: "ranking", cw: "violet", style: "tiles", tileCw: ["sodium", "ice", "magenta"], items: "top.genres", limit: 3, labelKind: "genres",
      value: "count", valueLabel: ["larp", "larpy", "larpów"],
      headline: "Gatunek roku: {label:top.genres.0.name}",
      sub: "{top.genres.0.count} z {totals.larps} larpów. Emocje ponad wszystko." },

    { type: "cards", cw: "ultra", rating: false,
      headline: "{totals.characters} postaci, jedna twarz",
      sub: "Twoja talia roku: od guru sekty po szpiega w skórze kupca.",
      items: [
        { slug: "2026-03-01-czy-aniolowie-pija-whisky", line: "„Wyczuwam negatywną aurę.” Do tego handpan na żywo." },
        { slug: "2026-03-28-better-love-story-than-twilight", line: "Nosferatu zakochany w człowieku. Przeszli próby starszych." },
        { slug: "2026-04-10-igrzyska-smierci-los-ktory-nie-sprzyja", line: "Gwiazda telewizji Kapitolu, uczestnik wojen modowych." },
        { slug: "2026-05-22-tajemnica-klanu-brokvar", line: "Poświęcił własne dziecko, by zdjąć klątwę." },
        { slug: "2026-07-02-4th-of-july", line: "Druga w nocy, beczka chemikaliów, jezioro. Zwykła zmiana NPC." },
        { slug: "2026-07-27-polowanie-na-gregora-clegane", line: "Medyk drużyny, która poszła na Górę. Nikt nie wrócił." },
        { slug: "2026-07-29-elegia-nocy-letniej", line: "Umierający król kupił swojemu królestwu jeszcze chwilę." },
        { slug: "2026-07-30-miasto-ktorego-nie-bylo-akt-i", line: "Trochę zrzęda, ale lojalny. Duma Rohanu, uciekł z rodziną i banitą." },
        { slug: "2026-08-28-bunker-101", line: "„Musimy zsynchronizować zegary.” Polityk, który został naukowcem." },
        { slug: "2026-11-22-nienawistna-osemka", line: "Szpieg w skórze kupca. Z rzezi à la Tarantino wyszedł żywy." }
      ] },

    { type: "persona", cw: "magenta", chips: "top.archetypes", labelKind: "archetypes",
      headline: "Twoja larpowa persona",
      sub: "Manipulowałeś jako Toyoda i Guru Fatim. Prowadziłeś innych jako Król Fae, Éadric i Sverker." },

    { type: "big-number", cw: "sodium", value: "totals.deaths", photo: "2026-07-27-polowanie-na-gregora-clegane",
      headline: "razy zginąłeś",
      sub: "Oba razy na Fornoście, w jednym tygodniu: ludzie Góry i poświęcenie Króla Fae. Reszta dotrwała do debriefu." },

    // ── people & road ───────────────────────────────────────
    { type: "ranking", cw: "magenta", style: "tiles", tileCw: ["ultra", "sodium", "ice"], items: "top.events", limit: 3,
      value: "count", valueLabel: ["larp", "larpy", "larpów"],
      value2: "days", value2Label: ["dzień", "dni", "dni"],
      headline: "Festiwale roku",
      sub: "Krak-ON dzień po dniu: Twoje Goodnight Miami i Pstryk, a na deser Nienawistna Ósemka." },

    { type: "distance", cw: "violet", value: "totals.travel_km",
      headline: "km w drodze na larpy",
      sub: "{plural:totals.countries|kraj|kraje|krajów}, {plural:totals.cities|miasto|miasta|miast}. Najdalej: {game:highlights.farthest|location.city}, bunkier pod Rzymem." },

    { type: "big-number", cw: "ultra", value: "totals.players_met_total",
      headline: "graczy na larpach, na których byłeś",
      sub: "Licząc z powtórkami. Najtłoczniej było na Bunkrze 101: {game:highlights.biggest|player_count} osób pod ziemią." },

    { type: "ranking", cw: "sodium", style: "tiles", tileCw: ["ultra", "ice", "magenta", "violet", "ice"], excludeNames: ["Antonina"], items: "top.co_players", limit: 5,
      value: "games", valueLabel: ["gra", "gry", "gier"],
      headline: "Twoja ekipa roku",
      sub: "Spośród osób, które zapisałeś, ci wracali najczęściej. {top.co_players.0.name}: w ekipie każdej Twojej gry." },

    // ── peaks ───────────────────────────────────────────────
    { type: "game", cw: "magenta", slug: "@highlights.favorite",
      kicker: "Larp roku",
      sub: "Najlepsza larpowa polityka, w jaką grałeś. Trzy partie, jeden przewodniczący." },

    { type: "game-ranking", cw: "ice", items: "highlights.ranking", limit: 5,
      exclude: ["2026-11-21-pstryk-krak-on"],
      headline: "Twoja top piątka",
      sub: "Dwie z tej piątki to Twoje gry. Czysty przypadek. Średnia roku: {highlights.avg_rating}/10." },

    { type: "game", cw: "ultra", slug: "@highlights.most_intense",
      kicker: "Najmocniej biło serce tutaj",
      sub: "Starsi podstępem uwolnili bestię Sage'a: miał zabić Riley. Nie zabił." },

    // ── reflection ──────────────────────────────────────────
    { type: "moments", cw: "violet",
      headline: "Highlighty roku",
      items: [
        { slug: "2026-04-10-igrzyska-smierci-los-ktory-nie-sprzyja", text: "Bingo, które padło po krzykach trybutki" },
        { slug: "2026-07-02-4th-of-july", text: "Gang Red Cap sprzedający pomalowane na niebiesko kamienie zamiast narkotyków." },
        { slug: "2026-02-28-pstryk", text: "Siostry Emilka i Lidka grające obie Silver w dwóch rzeczywistościach" },
        { slug: "2026-11-20-goodnight-miami", text: "Dramatyczny telefon Luny do studia nagraniowego" }
      ] },

    { type: "stats", cw: "magenta", style: "tiles", tileCw: ["ultra", "sodium", "ice", "violet", "ice", "sodium", "ultra"], from: "custom_stats", labelKind: "stats",
      items: [{ value: "top.photographers.0.games", label: ["larp w obiektywie Macieja Margielskiego", "larpy w obiektywie Macieja Margielskiego", "larpów w obiektywie Macieja Margielskiego"] }],
      headline: "Liczby, których nikt nie liczył" },

    { type: "intro", cw: "sodium", photo: "2026-03-01-czy-aniolowie-pija-whisky",
      kicker: "Wniosek z debriefu",
      headline: "Granie na przegraną to świetna zabawa" },

    { type: "summary", cw: "ultra", posterCw: "magenta", excludeNames: ["Antonina"], photo: "2026-04-10-igrzyska-smierci-los-ktory-nie-sprzyja",
      shareVariants: { 7: { base: 4, photo: "2026-04-10-igrzyska-smierci-los-ktory-nie-sprzyja" } },
      exclude: ["2026-11-21-pstryk-krak-on"],
      headline: "{player.name} w {period}" }
  ]
};
