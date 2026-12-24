/* Pro Loco Fabbrico — disegno delle pagine.
   Lo stesso codice gira in due posti:
   - alla pubblicazione (build/build.mjs, con Node) per scrivere le pagine HTML;
   - nel browser (js/main.js) per aggiornare le sezioni appena cambiano i contenuti su Firebase. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PLF = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var BASE = "https://www.prolocofabbrico.it/";
  var LOGO = "img/logo-proloco-fabbrico.png";
  var MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  var GIORNI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
  var CAT = { "Avvisi ai soci": "soci", "Trasparenza": "trasparenza", "Eventi": "eventi", "Notizie": "notizie" };
  var COLORE = { grande: "big", azzurro: "sky", scuro: "ink", bianco: "" };
  var ARCH = "https://torneodelpretefavreg.github.io/archivio-storico/";
  var ASSET = ""; /* versione di CSS e JS, la imposta la build: chi torna sul sito scarica subito i file nuovi */
  function v(f) { return ASSET ? f + "?v=" + ASSET : f; }
  var ARCH_REL = "https://github.com/torneodelpretefavreg/archivio-storico/releases/download/";
  var SECTIONS = ["sito", "prossimo", "eventi", "articoli", "direttivo", "documenti", "lotteria", "piazza", "associazione"];

  /* ---------------------------------------------------------------- utilità */
  function t(x) {
    return String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function a(x) {
    return t(x).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function safeUrl(u) {
    u = String(u || "").trim();
    return /^(https?:\/\/|mailto:|img\/|documenti\/|scarica\.html#|#|[a-z0-9_-]+\.html)/i.test(u) ? u : "";
  }
  function arr(x) { return Array.isArray(x) ? x : []; }
  /* anteprima dell'area riservata: segna i testi che si possono riscrivere e le voci delle liste.
     PV = { doc: sezione che si sta modificando, home: true se è la Home page }; fuori dall'anteprima è null */
  var PV = null;
  function mine(path) { return !!PV && String(path).indexOf(PV.doc + ".") === 0; }
  function pe(path) { return mine(path) ? ' data-pv-edit="' + a(path) + '"' : ""; }
  function pv(path, html) { return mine(path) ? "<span" + pe(path) + ">" + html + "</span>" : html; }
  function pit(path, name, nomove) { return mine(path) ? ' data-pv-item="' + a(path) + '" data-pv-name="' + a(name || "") + '"' + (nomove ? " data-pv-nomove" : "") : ""; }
  function plist(path, add) { return mine(path) ? ' data-pv-list="' + a(path) + '" data-pv-add="' + a(add) + '"' : ""; }
  function dataIt(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!m) return "";
    return (+m[3]) + " " + MESI[+m[2] - 1] + " " + m[1];
  }
  /* data e ora "di Fabbrico" (Europe/Rome) senza dipendere dal fuso del computer */
  function romeOffset(y, mo, d, h, mi) {
    // ora legale: dall'ultima domenica di marzo (ore 2) all'ultima domenica di ottobre (ore 3)
    function lastSunday(month) { var x = new Date(Date.UTC(y, month + 1, 0)); return x.getUTCDate() - x.getUTCDay(); }
    var t0 = Date.UTC(y, mo, d, h, mi);
    var start = Date.UTC(y, 2, lastSunday(2), 2), end = Date.UTC(y, 9, lastSunday(9), 3);
    return t0 >= start && t0 < end ? "+02:00" : "+01:00";
  }
  function parseStart(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(s || ""));
    if (!m) return null;
    var y = +m[1], mo = +m[2] - 1, d = +m[3], h = +(m[4] || 0), mi = +(m[5] || 0);
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var iso = m[1] + "-" + m[2] + "-" + m[3] + "T" + pad(h) + ":" + pad(mi) + ":00" + romeOffset(y, mo, d, h, mi);
    var wd = new Date(Date.UTC(y, mo, d)).getUTCDay();
    return { iso: iso, giorno: GIORNI[wd] + " " + d + " " + MESI[mo], ora: pad(h) + ":" + pad(mi) };
  }
  function initials(n) {
    return String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
  }
  /* impronta dei contenuti: serve al browser per capire se sono cambiati rispetto alla pagina */
  function stable(v) {
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    if (v && typeof v === "object") {
      return "{" + Object.keys(v).filter(function (k) { return k.charAt(0) !== "_"; }).sort()
        .map(function (k) { return JSON.stringify(k) + ":" + stable(v[k]); }).join(",") + "}";
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  function hash(C) {
    var s = stable(SECTIONS.map(function (k) { return C[k] || null; })), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  /* riferimenti a immagini e PDF: "img/..." oppure "media:ID" (caricati dall'admin su Firebase) */
  function mediaUrl(ctx, ref) {
    ref = String(ref || "").trim();
    if (!ref) return "";
    if (ref.indexOf("media:") === 0) return (ctx && ctx.media) ? ctx.media(ref.slice(6)) : "";
    return safeUrl(ref);
  }
  function mediaIds(C) {
    var ids = [];
    (function walk(v) {
      if (typeof v === "string") { if (v.indexOf("media:") === 0) ids.push(v.slice(6)); }
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.keys(v).forEach(function (k) { walk(v[k]); });
    })(C);
    return ids.filter(function (x, i) { return ids.indexOf(x) === i; });
  }
  /* aggiornamenti preparati (content/aggiornamenti.json): si applicano alle sezioni che non li hanno ancora salvati nel database */
  function applyUpdate(C, U) {
    var done = [];
    if (!U || !U.id || !U.campi) return done;
    Object.keys(U.campi).forEach(function (k) {
      if (SECTIONS.indexOf(k) === -1 || (C[k] && C[k]._proposta === U.id)) return;
      C[k] = C[k] || {};
      Object.keys(U.campi[k]).forEach(function (f) { var v = U.campi[k][f]; if (v === null) delete C[k][f]; else C[k][f] = JSON.parse(JSON.stringify(v)); });
      done.push(k);
    });
    return done;
  }

  /* testi ancora da completare, scritti tra [PARENTESI QUADRE] */
  function placeholders(C) {
    var out = [];
    SECTIONS.forEach(function (k) {
      var s = JSON.stringify(C[k] || {}), re = /\[[A-ZÀ-Ü€ ][^\]"\\]{1,80}\]/g, m, seen = {};
      while ((m = re.exec(s))) { if (!seen[m[0]]) { seen[m[0]] = 1; out.push({ sezione: k, testo: m[0] }); } }
    });
    return out;
  }

  /* ---------------------------------------------------------------- icone */
  function icon(p) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
  }
  var I = {
    arrow: icon('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    menu: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    camera: icon('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'),
    people: icon('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.4M18 14.4c1.8.8 3 2.6 3 4.6"/>'),
    news: icon('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5M8 16h3"/>'),
    sun: icon('<path d="M7 18a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 18 18z"/><path d="M5 3.5l1 1.2M2.5 8H4"/>'),
    pin: icon('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
    mail: icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'),
    doc: icon('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
    download: icon('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    search: icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    clock: icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    phone: icon('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
    check: icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  };

  function socialIcons(S, cls) {
    var links = [["Instagram", S.instagram, "camera"], ["Facebook", S.facebook, "people"]];
    return '<div class="' + cls + '">' + links.filter(function (l) { return safeUrl(l[1]); }).map(function (l) {
      return '<a href="' + a(l[1]) + '" aria-label="' + l[0] + '" title="' + l[0] + '">' + I[l[2]] + "<span>" + l[0] + "</span></a>";
    }).join("") + "</div>";
  }

  /* ---------------------------------------------------------------- parti comuni */
  /* indirizzi puliti: "/" invece di index.html, "/eventi" invece di eventi.html (GitHub Pages li serve entrambi) */
  function cleanUrl(f) { return f === "index.html" || f === "" ? "/" : "/" + f.replace(/\.html$/, ""); }
  function cleanLinks(html) {
    return html.replace(/href="(index|[a-z0-9-]+)\.html((?:[#?][^"]*)?)"/g, function (m, page, rest) {
      return 'href="' + (page === "index" ? "/" : "/" + page) + rest + '"';
    });
  }
  function slot(name, html) { return '<div data-slot="' + name + '" class="slot">' + html + "</div>"; }

  /* menu: ordine, nomi e voci visibili si cambiano dall'area riservata (Impostazioni → Menu del sito) */
  var MENU_DEFAULT = [
    { pagina: "eventi.html", nome: "Eventi", mostra: true }, { pagina: "foto-eventi.html", nome: "Foto", mostra: false },
    { pagina: "lotteria.html", nome: "Lotteria", mostra: true }, { pagina: "archivio.html", nome: "Notizie", mostra: true },
    { pagina: "la-piazza.html", nome: "La Piazza", mostra: true }, { pagina: "storia.html", nome: "Storia", mostra: true },
    { pagina: "chi-siamo.html", nome: "Chi siamo", mostra: true }, { pagina: "contatti.html", nome: "Contatti", mostra: true },
    { pagina: "tesseramento.html", nome: "Diventa socio", mostra: true }];
  function menuItems(C) {
    var known = {}, out = [];
    MENU_DEFAULT.forEach(function (m) { known[m.pagina] = m; });
    arr((C.sito || {}).menu).forEach(function (m) {
      if (m && known[m.pagina] && !out.some(function (x) { return x.pagina === m.pagina; }))
        out.push({ pagina: m.pagina, nome: String(m.nome || "").trim() || known[m.pagina].nome, mostra: m.mostra !== false });
    });
    MENU_DEFAULT.forEach(function (m) { if (!out.some(function (x) { return x.pagina === m.pagina; })) out.push({ pagina: m.pagina, nome: m.nome, mostra: m.mostra }); });
    return out;
  }
  var MENU = MENU_DEFAULT.filter(function (m) { return m.mostra && m.pagina !== "tesseramento.html"; }).map(function (m) { return [m.nome, m.pagina]; });
  var STORIA_PAGES = ["storia.html", "archivio-foto.html", "almanacco.html", "la-piazza-arretrati.html"];
  function header(C, current) {
    var S = C.sito || {}, items = menuItems(C);
    var links = items.map(function (m, i) { return [pv("sito.menu." + i + ".nome", t(m.nome)), m.pagina, m]; }).filter(function (l) { return l[2].mostra && l[1] !== "tesseramento.html"; });
    var socio = items.filter(function (m) { return m.pagina === "tesseramento.html"; })[0];
    return '<a class="skip" href="#contenuto">Vai al contenuto</a>\n<header class="site-header">\n<div class="wrap header-row">\n' +
      '<a class="brand" href="index.html" aria-label="Pro Loco Fabbrico, home">\n<img src="' + LOGO + '" alt="" width="78" height="60">\n' +
      '<span class="brand-text"><strong>Pro Loco Fabbrico</strong><span>APS · Fabbrico (RE)</span></span>\n</a>\n' +
      '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" aria-label="Apri il menu">' + I.menu + "</button>\n" +
      '<nav class="nav" id="menu" aria-label="Menu principale">\n' +
      links.map(function (l) { return '<a href="' + l[1] + '"' + (l[1] === current || (l[1] === "storia.html" && STORIA_PAGES.indexOf(current) !== -1) ? ' aria-current="page"' : "") + ">" + l[0] + "</a>"; }).join("\n") + "\n" +
      socialIcons(S, "nav-social") + (socio.mostra ? '\n<a class="btn btn-sky" href="tesseramento.html"' + (current === "tesseramento.html" ? ' aria-current="page"' : "") + ">" + pv("sito.menu." + items.indexOf(socio) + ".nome", t(socio.nome)) + "</a>" : "") + "\n</nav>\n</div>\n</header>";
  }

  function newsletterForm() {
    return '<form class="newsletter" data-newsletter novalidate>\n<label for="nl-email">Ricevi le novità della Pro Loco via email</label>\n<div class="nl-row">' +
      '<input id="nl-email" name="email" type="email" autocomplete="email" placeholder="la-tua@email.it" required>' +
      '<input class="hp" name="sito_web" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<button class="btn btn-sky" type="submit">Iscriviti</button></div>\n' +
      '<label class="nl-check"><input type="checkbox" name="ok" required><span>Accetto l’<a href="privacy.html">informativa privacy</a></span></label>\n' +
      '<p class="nl-msg" role="status"></p>\n</form>';
  }
  function mapsLink(q) { return "https://www.google.com/maps/search/?api=1&amp;query=" + encodeURIComponent(q).replace(/%20/g, "+"); }
  function footerSlot(C) {
    var S = C.sito || {}, tel = String(S.telefono || "").replace(/[^0-9+]/g, "");
    function item(ico, label, value, href) {
      return "<div>" + I[ico] + "<span><small>" + label + "</small>" + (href ? '<a href="' + href + '">' + value + "</a>" : value) + "</span></div>";
    }
    return '<div class="foot-head">\n<a class="foot-brand" href="index.html"><img src="' + LOGO + '" alt="" width="56" height="60"><span><strong>Pro Loco Fabbrico APS</strong><small>Associazione di Promozione Sociale</small></span></a>\n' +
      '<div class="foot-social"><span>Seguici</span>' + socialIcons(S, "social-pills") + "</div>\n</div>\n" +
      '<div class="footer-info">\n' + item("pin", "Sede", pv("sito.sede", t(S.sede)), mapsLink("Pro Loco " + (S.sede || "Fabbrico"))) + "\n" +
      item("phone", "Telefono", pv("sito.telefono", t(S.telefono)), tel.length > 5 ? "tel:" + tel : "") + "\n" +
      item("mail", "Email", pv("sito.email", t(S.email)), S.email ? "mailto:" + a(S.email) : "") + "\n</div>\n" +
      '<div class="legal">\n<span>© ' + (C._anno || new Date().getFullYear()) + " Pro Loco Fabbrico APS</span>\n" +
      '<span><a href="contatti.html">Newsletter</a> · <a href="trasparenza.html">Trasparenza</a> · <a href="privacy.html">Privacy e cookie</a> · <a href="admin.html">Area riservata</a></span>\n</div>';
  }

  function footer(C) {
    return '<footer class="site-footer" id="contatti">\n<div class="wrap">\n' + slot("footer", footerSlot(C)) + "\n</div>\n</footer>";
  }

  function postCard(p, extra, ctx, path) {
    var key = CAT[p.categoria] || "notizie";
    var url = mediaUrl(ctx, p.file) || safeUrl(p.link) || "archivio.html";
    path = path || "-";
    return '<a class="post reveal' + (extra || "") + '" href="' + a(url) + '" data-cat="' + key + '"' + pit(path, p.titolo, true) + '>\n<span class="meta"><span>' + dataIt(p.data) +
      '</span><span class="pill">' + t(p.categoria) + "</span></span>\n<h3" + pe(path + ".titolo") + ">" + t(p.titolo) + "</h3>\n<p" + pe(path + ".riassunto") + ">" + t(p.riassunto) + '</p>\n<span class="more">Leggi ' + I.arrow + "</span>\n</a>";
  }
  function postPath(C, p) { var i = arr((C.articoli || {}).articoli).indexOf(p); return i < 0 ? "" : "articoli.articoli." + i; }
  function sortedPosts(C) {
    return arr((C.articoli || {}).articoli).slice().sort(function (x, y) { return String(y.data || "").localeCompare(String(x.data || "")); });
  }

  /* ---------------------------------------------------------------- home */
  function nextInfo(C) {
    var N = C.prossimo || {};
    if (!N.attivo) return null;
    var st = parseStart(N.inizio);
    return {
      N: N, start: st,
      giorno: N.giorno || (st ? st.giorno : ""),
      orario: N.orario || (st ? "dalle " + st.ora : ""),
    };
  }

  function heroSlot(C) {
    var S = C.sito || {}, ASS = C.associazione || {}, nx = nextInfo(C);
    var btn = nx ? '<a class="btn btn-sky" href="#prossimo">Il prossimo evento ' + I.arrow + "</a>" : '<a class="btn btn-sky" href="eventi.html">Il calendario ' + I.arrow + "</a>";
    var sticker = nx ? '<a class="sticker" href="#prossimo"><small>Prossimo evento</small><strong' + pe("prossimo.etichetta") + ">" + t(nx.N.etichetta) + "</strong></a>" : "";
    return '<section class="hero">\n<div class="wrap hero-grid">\n<div class="hero-text">\n<span class="eyebrow light reveal">Dal ' + pv("associazione.anno_fondazione", t(ASS.anno_fondazione)) + " per il nostro paese</span>\n" +
      '<h1 class="reveal d1">' + pv("sito.hero_titolo", t(S.hero_titolo)) + ' <span class="accent"' + pe("sito.hero_titolo_colorato") + ">" + t(S.hero_titolo_colorato) + "</span></h1>\n" +
      '<p class="lead reveal d2"' + pe("sito.hero_testo") + ">" + t(S.hero_testo) + "</p>\n" +
      '<div class="actions reveal d3">\n' + btn + '\n<a class="btn btn-ghost" href="tesseramento.html">Diventa socio</a>\n</div>\n' +
      '<div class="hero-social reveal d3"><span>Seguici</span>' + socialIcons(S, "social-pills") + "</div>\n</div>\n" +
      '<div class="hero-art reveal d2">\n<div class="arch"><img src="' + LOGO + '" alt="Logo della Pro Loco Fabbrico" width="440" height="340"></div>\n' + sticker + "\n</div>\n</div>\n</section>";
  }

  function marqueeSlot(C) {
    var nx = nextInfo(C), names = [];
    if (nx) names.push((nx.N.titolo || "") + " " + (nx.N.titolo_colorato || "") + (nx.start ? " · " + (nx.N.etichetta || "").split("·").pop().trim() : ""));
    arr((C.eventi || {}).eventi).forEach(function (e) { names.push(e.titolo); });
    names.push("Lotteria", "La Piazza", "Tesseramento");
    var m = names.map(function (n) { return "<span>" + t(n) + "</span>"; }).join("");
    return '<div class="marquee" aria-hidden="true"><div class="marquee-track">' + m + m + "</div></div>";
  }

  function nextSlot(C, ctx) {
    var nx = nextInfo(C);
    if (!nx) return "";
    var N = nx.N, S = C.sito || {};
    var big = mediaUrl(ctx, N.locandina);
    var maps = "https://www.google.com/maps/search/?api=1&amp;query=" + encodeURIComponent(((N.luogo || "") + " " + (N.comune || "")).trim()).replace(/%20/g, "+");
    var poster = big ? '<a class="poster reveal" href="' + a(big) + '" aria-label="Apri la locandina">\n<img src="' + a(big) + '" alt="' + a(N.descrizione_locandina) + '" width="600" height="848" loading="lazy">\n</a>' : "";
    var cd = nx.start ? '<div class="countdown reveal d2" data-target="' + nx.start.iso + '">\n<div><b data-unit="d">–</b><small>giorni</small></div>\n<div><b data-unit="h">–</b><small>ore</small></div>\n<div><b data-unit="m">–</b><small>minuti</small></div>\n<div><b data-unit="s">–</b><small>secondi</small></div>\n</div>' : "";
    var dl = big ? '<a class="btn btn-outline" href="' + a(big) + '" download>' + I.download + " Locandina</a>" : "";
    return '<section class="section next" id="prossimo">\n<div class="wrap next-grid' + (big ? "" : " no-poster") + '">\n' + poster + '\n<div class="next-info">\n' +
      '<span class="eyebrow reveal">Prossimo evento</span>\n<h2 class="reveal d1">' + pv("prossimo.titolo", t(N.titolo)) + " <span" + pe("prossimo.titolo_colorato") + ">" + t(N.titolo_colorato) + "</span></h2>\n" +
      '<div class="when reveal d2">\n<div><small>Quando</small><strong' + pe("prossimo.giorno") + ">" + t(nx.giorno) + "</strong><span" + pe("prossimo.orario") + ">" + t(nx.orario) + "</span></div>\n" +
      "<div><small>Dove</small><strong" + pe("prossimo.luogo") + ">" + t(N.luogo) + "</strong><span" + pe("prossimo.comune") + ">" + t(N.comune) + "</span></div>\n" +
      "<div><small>Com’è</small><strong" + pe("prossimo.tipo") + ">" + t(N.tipo) + "</strong></div>\n</div>\n" + cd + '\n<div class="actions reveal d3">\n' +
      '<a class="btn btn-navy" href="' + maps + '">' + I.pin + " Come arrivare</a>\n" + dl + "\n</div>\n" +
      '<div class="follow reveal">\n<span>Foto e aggiornamenti della serata:</span>\n<div class="follow-links">\n' +
      (safeUrl(S.instagram) ? '<a href="' + a(S.instagram) + '">' + I.camera + " Instagram</a>\n" : "") +
      (safeUrl(S.facebook) ? '<a href="' + a(S.facebook) + '">' + I.people + " Facebook</a>\n" : "") +
      "</div>\n</div>\n</div>\n</div>\n</section>";
  }

  function eventsSlot(C, ctx, page) {
    var EV = C.eventi || {}, events = arr(EV.eventi), LOT = C.lotteria || {}, DIR = C.direttivo || {}, ASS = C.associazione || {};
    var members = arr(DIR.cariche).length + arr(DIR.consiglieri).length;
    var cards = events.map(function (ev, i) {
      var ep = "eventi.eventi." + i;
      return '<article class="event ' + (COLORE[ev.colore] || "") + " reveal" + (i % 2 ? " d1" : "") + '"' + pit(ep, ev.titolo) + '>\n<span class="month"' + pe(ep + ".mese") + ">" + t(ev.mese) + "</span>\n<h3" + pe(ep + ".titolo") + ">" + t(ev.titolo) + "</h3>\n<p" + pe(ep + ".testo") + ">" + t(ev.testo) + "</p>\n" +
        (ev.da_definire ? '<span class="pill pill-red">Da definire</span>\n' : "") + "</article>";
    }).join("\n");
    return '<section class="section' + (page ? " tight" : "") + '" id="eventi">\n<div class="wrap">\n<div class="stats">\n' +
      '<div class="stat reveal"><strong>' + events.length + "</strong><span>eventi nel calendario " + t(EV.anno) + "</span></div>\n" +
      '<div class="stat reveal d1"><strong>' + arr(LOT.premi).length + "</strong><span>premi nella lotteria " + t(LOT.premi_anno) + "</span></div>\n" +
      '<div class="stat reveal d2"><strong>' + members + "</strong><span>volontari nel direttivo</span></div>\n" +
      '<div class="stat reveal d3"><strong>' + t(ASS.anno_fondazione) + "</strong><span>l’anno in cui siamo nati</span></div>\n</div>\n" +
      (page ? "" : '<div class="section-head">\n<div class="reveal"><span class="eyebrow">Calendario ' + t(EV.anno) + "</span><h2>Un anno di feste.</h2></div>\n" +
      '<p class="reveal d1"' + pe("eventi.sottotitolo") + ">" + t(EV.sottotitolo) + "</p>\n</div>\n") + '<div class="events"' + plist("eventi.eventi", "Aggiungi evento") + '>\n' + cards + "\n</div>\n</div>\n</section>";
  }

  /* pagina eventi: gli album delle foto degli eventi già fatti */
  function hiddenPhotos(C) { var h = {}; arr((C.eventi || {}).foto_nascoste).forEach(function (id) { h[id] = 1; }); return h; }
  function visibleAlbums(C) {
    var hid = hiddenPhotos(C);
    return arr((C.storia || {}).eventi_foto).map(function (x) {
      var ids = x.ids ? arr(x.ids).filter(function (id) { return !hid[id]; }) : null;
      var cover = arr(x.cover).filter(function (id) { return !hid[id]; });
      if (ids) cover = cover.concat(ids.filter(function (id) { return cover.indexOf(id) === -1; })).slice(0, 4);
      return Object.assign({}, x, { n: ids ? ids.length : x.n, cover: cover });
    }).filter(function (x) { return x.n; });
  }
  function albumsSlot(C, opt) {
    opt = opt || {};
    var al = visibleAlbums(C);
    if (opt.max) al = al.slice(0, opt.max);
    if (!al.length) return "";
    return '<section class="section' + (opt.home ? "" : " tight") + '" id="' + (opt.home ? "foto-eventi" : "foto") + '">\n<div class="wrap">\n<div class="section-head">\n<div class="reveal"><span class="eyebrow">Foto degli eventi</span><h2' + pe("sito.home_foto_titolo") + ">" + t(opt.titolo || "Com’è andata.") + "</h2></div>\n" +
      '<p class="reveal d1"' + pe("sito.home_foto_testo") + ">" + t(opt.testo || "Una selezione di foto per ogni evento. Le apri, le sfogli con le frecce e le scarichi.") + '</p>\n</div>\n<div class="albums">\n' +
      al.map(function (x) {
        return '<a class="album reveal" href="foto-eventi.html#c=' + a(x.k) + '">\n<div class="album-mosaic">' + arr(x.cover).map(function (id) {
          return '<img src="' + ARCH + "eventi/mini/" + a(id) + '.jpg" alt="" loading="lazy" decoding="async" width="400" height="267">'; }).join("") + "</div>\n" +
          '<div class="album-txt"><span class="month">' + t(x.evento) + "</span><h3>" + t(x.nome) + "</h3><p>" + x.n + " foto" + (x.desc ? " · " + t(x.desc) : "") + '</p><span class="go">Guarda le foto ' + I.arrow + "</span></div>\n</a>";
      }).join("\n") + '\n</div>\n<p class="small reveal"><a href="foto-eventi.html">Tutte le foto degli eventi ' + I.arrow + "</a></p>\n</div>\n</section>";
  }

  /* home: blocchi e schede si sistemano dall'area riservata (Home page) */
  var COLORI = { "Blu grande": "big", "Azzurro": "sky", "Blu scuro": "ink", "Marrone (Storia)": "big st-home", "Bianco": "", "Bordeaux (La Piazza)": "lp-card", "Bianco largo": "wide" };
  var HOME_BLOCCHI = [{ k: "prossimo", nome: "Prossimo evento" }, { k: "foto", nome: "Foto degli ultimi eventi" }, { k: "schede", nome: "Schede delle pagine (Tutto il resto)" }];
  function cardDefs(C) {
    var EV = C.eventi || {}, LOT = C.lotteria || {}, S = C.sito || {}, DIR = C.direttivo || {};
    var events = arr(EV.eventi), members = arr(DIR.cariche).length + arr(DIR.consiglieri).length;
    var names = events.slice(0, 4).map(function (e) { return e.titolo; }).filter(Boolean).join(", ");
    var al = visibleAlbums(C), nf = al.reduce(function (n, x) { return n + x.n; }, 0);
    return [
      ["big", "eventi.html", "Calendario " + t(EV.anno), "Un anno di feste.", events.length + " appuntamenti: " + t(names) + (events.length > 4 ? " e altri." : "."), "Tutti gli eventi"],
      ["sky", "lotteria.html", "Solidarietà", "Lotteria di Idea Verde", arr(LOT.premi).length + " premi offerti dal paese, l’incasso va alle associazioni di volontariato.", "Premi e numeri"],
      ["ink", "tesseramento.html", "Tesseramento", "Diventa socio", "La domanda si compila online in 3 minuti; quota e tessera in sede o agli eventi del tesseramento. Quota annuale: " + t(S.quota) + ".", "Iscriviti"],
      ["big st-home", "storia.html", "Storia di Fabbrico", "Come eravamo.", fmtN((C.storia || {}).totale_foto || 3095) + " foto d’epoca, L’Almanacco e i numeri storici de La Piazza.", "Entra nell’archivio"],
      ["", "archivio.html", "Notizie", "Avvisi e articoli", "Comunicazioni ai soci ed eventi, dal più recente.", "Leggi"],
      ["lp-card", "la-piazza.html", "Il giornale", "La Piazza", "Il giornale del paese, da leggere online.", "Sfoglia"],
      ["wide", "chi-siamo.html", "Chi siamo", "I volontari", members + " persone nel direttivo e tanti amici che danno una mano.", "Conoscici"],
      ["wide", "contatti.html", "Contatti", "Scrivici", "Email, telefono, sede, social e newsletter.", "Come trovarci"],
      ["", "foto-eventi.html", "Foto degli eventi", "Com’è andata.", nf + " foto delle ultime feste, divise per evento.", "Guarda le foto"]
    ].map(function (c) { return { cls: c[0], pagina: c[1], etichetta: c[2], titolo: c[3], testo: c[4], link: c[5] }; });
  }
  function colorName(cls) { for (var k in COLORI) if (COLORI[k] === cls) return k; return "Bianco"; }
  /* l'elenco completo delle schede, nell'ordine salvato (le voci vuote usano il testo automatico) */
  function homeCards(C) {
    var S = C.sito || {}, defs = cardDefs(C), byPage = {}, out = [];
    defs.forEach(function (d) { byPage[d.pagina] = d; });
    var saved = arr(S.home_schede).filter(function (x) { return x && byPage[x.pagina]; });
    if (!saved.length) {
      // prima volta: stesso ordine del menu
      var pos = {}; menuItems(C).forEach(function (m, i) { pos[m.pagina] = i; });
      saved = defs.slice().sort(function (x, y) { return (pos[x.pagina] == null ? 99 : pos[x.pagina]) - (pos[y.pagina] == null ? 99 : pos[y.pagina]); })
        .map(function (d) { return { pagina: d.pagina, mostra: d.pagina !== "foto-eventi.html" }; });
    }
    saved.concat(defs.filter(function (d) { return !saved.some(function (x) { return x.pagina === d.pagina; }); }).map(function (d) { return { pagina: d.pagina, mostra: false }; }))
      .forEach(function (x) {
        if (out.some(function (o) { return o.pagina === x.pagina; })) return;
        var d = byPage[x.pagina];
        out.push({ pagina: x.pagina, nome: d.titolo + " (" + x.pagina.replace(".html", "") + ")", colore: COLORI.hasOwnProperty(x.colore) ? x.colore : colorName(d.cls),
          mostra: x.mostra !== false, etichetta: x.etichetta || "", titolo: x.titolo || "", testo: x.testo || "", link: x.link || "" });
      });
    return out;
  }
  function homeBlocks(C) {
    var saved = arr((C.sito || {}).home_blocchi).filter(function (x) { return x && HOME_BLOCCHI.some(function (b) { return b.k === x.k; }); }), out = [];
    saved.concat(HOME_BLOCCHI).forEach(function (x) {
      if (out.some(function (o) { return o.k === x.k; })) return;
      var b = HOME_BLOCCHI.filter(function (b) { return b.k === x.k; })[0];
      out.push({ k: x.k, nome: b.nome, mostra: x.mostra !== false });
    });
    return out;
  }
  /* ctx.preview: anteprima dell'area riservata, con anche le parti nascoste (sbiadite) da poter rimettere */
  function homeSlot(C, ctx) {
    var S = C.sito || {}, pv = !!(PV && PV.home);
    return homeBlocks(C).filter(function (b) { return pv || b.mostra; }).map(function (b) {
      var h = b.k === "prossimo" ? nextSlot(C, ctx)
        : b.k === "foto" ? albumsSlot(C, { home: true, max: Math.max(1, +S.home_foto_album || 3), titolo: S.home_foto_titolo, testo: S.home_foto_testo })
        : exploreSlot(C, pv);
      if (!pv) return h;
      if (!h) h = '<section class="section"><div class="wrap"><p class="muted">' + (b.k === "prossimo" ? "Nessun prossimo evento in programma: questa parte ora non si vede." : "Niente da mostrare per ora.") + "</p></div></section>";
      return '<div class="pv-block' + (b.mostra ? "" : " pv-off") + '" data-pv-block="' + a(b.k) + '" data-pv-name="' + a(b.nome) + '">' + h + "</div>";
    }).join("\n");
  }
  function exploreSlot(C, pv) {
    var defs = {}, items = menuItems(C), mpos = {};
    cardDefs(C).forEach(function (d) { defs[d.pagina] = d; });
    items.forEach(function (m) { mpos[m.pagina] = m; });
    var cards = homeCards(C).map(function (x, i) { x._i = i; return x; }).filter(function (x) { return pv || x.mostra; }).map(function (x) {
      var d = defs[x.pagina], m = mpos[x.pagina];
      var label = x.etichetta || (m && m.pagina !== "tesseramento.html" ? t(m.nome) : d.etichetta);
      return [COLORI[x.colore], x.pagina, x.etichetta ? t(x.etichetta) : label, x.titolo ? t(x.titolo) : d.titolo, x.testo ? t(x.testo) : d.testo, x.link ? t(x.link) : d.link, x.mostra, x._i];
    });
    if (!cards.length) return "";
    var ed = function (i, f) { return pv ? pe("sito.home_schede." + i + "." + f) : ""; };
    return '<section class="section" id="esplora">\n<div class="wrap">\n<div class="section-head">\n<div class="reveal"><span class="eyebrow">Scegli cosa cercare</span><h2' + (pv ? pe("sito.home_schede_titolo") : "") + ">" + t((C.sito || {}).home_schede_titolo || "Tutto il resto.") + '</h2></div>\n</div>\n<div class="events explore">\n' +
      cards.map(function (c, i) {
        var tag = pv ? "div" : "a";
        return "<" + tag + ' class="event ' + c[0] + " reveal" + (i % 2 ? " d1" : "") + (pv && !c[6] ? " pv-off" : "") + '"' + (pv ? ' data-pv-card="' + a(c[1]) + '"' : ' href="' + c[1] + '"') + ">\n<span class=\"month\"" + ed(c[7], "etichetta") + ">" + c[2] + "</span>\n<h3" + ed(c[7], "titolo") + ">" + c[3] + "</h3>\n<p" + ed(c[7], "testo") + ">" + c[4] + '</p>\n<span class="go"><span' + ed(c[7], "link") + ">" + c[5] + "</span> " + I.arrow + "</span>\n</" + tag + ">";
      }).join("\n") + "\n</div>\n</div>\n</section>";
  }

  function ticket(C, home) {
    var LOT = C.lotteria || {};
    var actions = home ? '<div class="actions">\n<a class="btn btn-sky" href="lotteria.html#estrazione">Numeri estratti ' + I.arrow + '</a>\n<a class="btn btn-ghost" href="lotteria.html#premi">Tutti i premi</a>\n</div>' : "";
    var anno = String(LOT.anno || "").trim();
    var title = home ? "Lotteria di Idea Verde" : anno ? "Edizione " + pv("lotteria.anno", t(anno)) : "Prossima edizione";
    var text = home ? "L’intero incasso viene ripartito tra le associazioni di volontariato di Fabbrico. I premi li offrono artisti, negozi e artigiani del paese."
      : anno ? "I biglietti si trovano nei negozi e nelle attività di Fabbrico. L’elenco dei premi " + t(anno) + " sarà pubblicato qui prima dell’inizio della vendita."
      : "Date, vendita dei biglietti ed estrazione della prossima edizione le comunicheremo più avanti, qui sul sito e sui social. Intanto qui sotto trovi i premi e i numeri vincenti dell’ultima edizione.";
    var big = home ? '<div><div class="big-num">' + arr(LOT.premi).length + '</div><div class="big-cap">premi nel ' + t(LOT.premi_anno) + "</div></div>" : "";
    return '<div class="ticket reveal">\n<div class="ticket-main">\n<span class="eyebrow light">' + (home ? "Solidarietà" : anno ? "Prossima edizione" : "Lotteria di Idea Verde") + "</span>\n<h2>" + title + "</h2>\n<p>" + text + "</p>\n" + actions + "\n</div>\n" +
      '<div class="ticket-stub">\n' + big + "\n" + stub(LOT, anno) + "\n</div>\n</div>";
  }
  /* i dati della prossima edizione compaiono solo quando sono decisi (anno compilato nell'area riservata) */
  function stub(LOT, anno) {
    if (!anno) return '<dl>\n<div><dt>Prossima edizione</dt><dd>Date in arrivo</dd></div>\n<div><dt>Ultima estrazione</dt><dd>' + pv("lotteria.premi_anno", t(LOT.premi_anno)) + "</dd></div>\n</dl>";
    var rows = [["Biglietti", LOT.inizio_vendita ? "Da " + pv("lotteria.inizio_vendita", t(LOT.inizio_vendita)) + " nei negozi di Fabbrico" : ""], ["Prezzo", pv("lotteria.prezzo", t(LOT.prezzo))], ["Estrazione", pv("lotteria.estrazione", t(LOT.estrazione))]]
      .filter(function (r) { return String(r[1]).trim(); });
    return "<dl>\n" + rows.map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + r[1] + "</dd></div>"; }).join("\n") + "\n</dl>";
  }

  function lotterySlot(C) {
    return '<section class="section tight" id="lotteria">\n<div class="wrap">\n' + ticket(C, true) + "\n</div>\n</section>";
  }

  function newsSlot(C, ctx) {
    var posts = sortedPosts(C).slice(0, 3).map(function (p, i) { return postCard(p, " d" + i, ctx, postPath(C, p)); }).join("\n");
    return '<section class="section tight" id="notizie">\n<div class="wrap">\n<div class="section-head">\n<div class="reveal"><span class="eyebrow">Bacheca</span><h2>Ultimi articoli</h2></div>\n' +
      '<a class="btn btn-outline reveal d1" href="archivio.html">Tutti gli articoli ' + I.arrow + "</a>\n</div>\n" + '<div class="posts">\n' + posts + "\n</div>\n</div>\n</section>";
  }

  /* La Piazza: marchio e colori del giornale (bordeaux, ocra, carta) */
  function piazzaLogo(cls) {
    return '<span class="lp-logo' + (cls ? " " + cls : "") + '" role="img" aria-label="La Piazza di Fabbrico"><span class="lp-la" aria-hidden="true">La</span>' +
      '<span class="lp-dx" aria-hidden="true"><span class="lp-pz">Piazza</span><span class="lp-di">di Fabbrico</span></span></span>';
  }
  function piazzaCover(C, ctx) {
    var PZ = C.piazza || {}, img = mediaUrl(ctx, PZ.copertina), link = safeUrl(PZ.link);
    if (img) {
      var pic = '<img src="' + a(img) + '" alt="Copertina de La Piazza' + (PZ.ultimo_numero ? ", " + a(PZ.ultimo_numero) : "") + '" width="1730" height="2435" loading="lazy" decoding="async">';
      // la copertina si apre a piena qualità
      return '<a class="lp-cover lp-cover-img" href="' + a(img) + '" target="_blank" rel="noopener" title="Apri la copertina a piena qualità">' + pic + "</a>";
    }
    // nessuna copertina caricata: una prima pagina vuota con il marchio del giornale
    var tags = arr(PZ.sezioni).slice(0, 4).map(function (x) { return "<span>" + t(x) + "</span>"; }).join("");
    return '<div class="lp-cover lp-cover-empty" role="img" aria-label="Copertina de La Piazza: il prossimo numero è in arrivo">\n' +
      '<div class="lp-c-top">' + piazzaLogo("light") + "</div>\n" +
      '<div class="lp-c-strip"><span>' + t(PZ.ultimo_numero || "Numero 1") + "</span><span>Fabbrico (RE)</span></div>\n" +
      '<div class="lp-c-body">\n<span class="lp-c-kicker">In arrivo</span>\n<strong class="lp-c-title">Il prossimo numero esce il ' + t(PZ.prossima_uscita) + "</strong>\n" +
      '<div class="lp-c-photo"><i></i></div>\n<div class="lp-c-cols"><div><i></i><i></i><i></i></div><div><i></i><i></i><i></i></div></div>\n' +
      '<div class="lp-c-tags">' + tags + "</div>\n</div>\n</div>";
  }
  function piazzaSlot(C, ctx) {
    var PZ = C.piazza || {}, link = safeUrl(PZ.link);
    var tags = arr(PZ.sezioni).map(function (x, i) { return '<span class="pill"' + pe("piazza.sezioni." + i) + ">" + t(x) + "</span>"; }).join("");
    return '<section class="section tight" id="lapiazza">\n<div class="wrap">\n<div class="piazza lp reveal">\n' + piazzaCover(C, ctx) + "\n" +
      '<div class="copy">\n' + (PZ.ultimo_numero && PZ.copertina ? '<span class="eyebrow">Ultimo numero</span>\n<h2 class="lp-num"' + pe("piazza.ultimo_numero") + ">" + t(PZ.ultimo_numero) + "</h2>" :
        '<span class="eyebrow">Il giornale del paese</span>\n' + piazzaLogo("big")) + "\n<p" + pe("piazza.testo") + ">" + t(PZ.testo) + "</p>\n" +
      '<div class="tags">' + tags + '</div>\n<div class="row">\n<a class="btn btn-lp" href="' + a(link || "#") + '">Leggi La Piazza online ' + I.arrow + "</a>\n" +
      '<span class="lp-when">' +
      "<span><strong>Prossima uscita:</strong> " + pv("piazza.prossima_uscita", t(PZ.prossima_uscita)) + '</span><a href="la-piazza-arretrati.html">I numeri arretrati dal 2014 ' + I.arrow + "</a></span>\n</div>\n</div>\n</div>\n</div>\n</section>";
  }

  function aboutSlot(C, ctx, page) {
    var ASS = C.associazione || {}, DIR = C.direttivo || {}, S = C.sito || {};
    var board = arr(DIR.cariche).map(function (m, i) {
      var mp = "direttivo.cariche." + i;
      return '<div class="member"' + pit(mp, m.nome) + '><span class="avatar" aria-hidden="true">' + t(initials(m.nome)) + "</span><span><small" + pe(mp + ".ruolo") + ">" + t(m.ruolo) + "</small><strong" + pe(mp + ".nome") + ">" + t(m.nome) + "</strong></span></div>";
    }).join("\n");
    var council = arr(DIR.consiglieri).filter(Boolean);
    var councilHtml = mine("direttivo.consiglieri") ? arr(DIR.consiglieri).map(function (n, i) { return pv("direttivo.consiglieri." + i, t(n)); }).join(", ") : t(council.join(", "));
    return '<section class="section tight" id="associazione">\n<div class="wrap about">\n<div class="text">\n' + (page ? "" : '<span class="eyebrow reveal">Chi siamo</span>\n' +
      '<h2 class="reveal d1">Un gruppo di volontari, aperto a tutti.</h2>\n') + '<p class="reveal"' + pe("associazione.testo") + ">" + t(ASS.testo) + "</p>\n" + '<p class="small reveal"' + pe("associazione.nota") + ">" + t(ASS.nota) + "</p>\n" +
      '<h3 class="board-title reveal">Il consiglio direttivo</h3>\n<div class="board reveal"' + plist("direttivo.cariche", "Aggiungi carica") + '>\n' + board + "\n</div>\n" +
      (council.length ? '<p class="council reveal"><strong>Consiglieri:</strong> ' + councilHtml + ".</p>\n" : "") +
      ((C.direttivo || {}).mandato || mine("direttivo.mandato") ? '<p class="council reveal"' + pe("direttivo.mandato") + ">" + t((C.direttivo || {}).mandato) + "</p>\n" : "") +
      (page ? '<p class="reveal"><a class="btn btn-outline" href="trasparenza.html">Statuto e documenti ' + I.arrow + "</a></p>\n" : "") + "</div>\n" +
      '<aside class="join reveal d2" id="socio">\n<h3>Diventa socio o volontario</h3>\n<ol><li>Compila la domanda di adesione online</li><li>Vieni in sede o a uno degli eventi del tesseramento, che comunicheremo</li><li>Versa la quota annuale di ' + pv("sito.quota", t(S.quota)) + ", ritira la tessera e firma il modulo</li></ol>\n" +
      "<p>Possono iscriversi anche i non residenti, come soci ordinari o sostenitori. Vuoi solo dare una mano? Puoi entrare come volontario anche senza essere socio.</p>\n" +
      '<a class="btn btn-navy" href="tesseramento.html">Compila il modulo ' + I.arrow + "</a>\n</aside>\n</div>\n</section>";
  }

  function field(id, label, opt) {
    opt = opt || {};
    var req = opt.req !== false;
    return '<div class="field ' + (opt.size || "") + '"><label for="' + id + '">' + label + (req ? ' <span class="req" aria-hidden="true">*</span>' : "") +
      '</label><input id="' + id + '" name="' + id + '" type="' + (opt.type || "text") + '"' + (opt.ac ? ' autocomplete="' + opt.ac + '"' : "") +
      (opt.max ? ' maxlength="' + opt.max + '"' : ' maxlength="120"') + (req ? " required" : "") + "></div>";
  }
  function choice(name, val, label, checked, req) {
    return '<label class="choice"><input type="radio" name="' + name + '" value="' + val + '"' + (checked ? " checked" : "") + (req ? " required" : "") + ">" + label + "</label>";
  }
  function check(id, label, req) {
    return '<label class="check" for="' + id + '"><input id="' + id + '" name="' + id + '" type="checkbox"' + (req ? " required" : "") + "><span>" + label + (req ? ' <span class="req" aria-hidden="true">*</span>' : "") + "</span></label>";
  }
  function step(n, title, inner, note) {
    return '<fieldset class="step reveal"><legend><span>' + n + "</span>" + title + '</legend><div class="grid">' + (note ? '<p class="note">' + note + "</p>" : "") + inner + "</div></fieldset>";
  }

  /* testo del modulo ufficiale "Domanda di adesione alla Pro Loco di Fabbrico APS" (usato anche per la stampa nell'area riservata) */
  var MODULO = {
    domanda: "di essere ammessa/o in qualità di socio alla “Pro Loco di Fabbrico APS” con sede in Fabbrico (RE) via Piave nr. 56/b. Mi impegno al rispetto dello Statuto Sociale. Dichiaro di non avere pendenze penali e di avere il pieno godimento dei Diritti Civili.",
    informativa_titolo: "Informativa ai sensi del Regolamento (UE) 2016/679 del Parlamento europeo e del Consiglio del 27 aprile 2016 – GDPR (General Data Protection Regulation) – Pro Loco di Fabbrico APS.",
    informativa: [
      "Titolare del trattamento è la Pro Loco di Fabbrico APS, con sede in via Piave nr. 56/b – Fabbrico (RE), dati di contatto – e-mail: prolocofabbrico@gmail.com",
      "I dati conferiti saranno trattati nel rispetto del GDPR garantendo la riservatezza e la protezione dei dati raccolti. Il conferimento dei dati è necessario per l’instaurazione o il mantenimento del rapporto associativo e il raggiungimento delle finalità dell’associazione, e i dati conferiti saranno utilizzati esclusivamente per lo svolgimento dell’attività istituzionale, ed in particolare si informa:"],
    punti: [
      "che i dati personali raccolti con la domanda di adesione alla Pro Loco verranno trattati per esclusive finalità associative, mediante elaborazione con criteri prefissati e l’acquisizione dei dati personali è presupposto per l’instaurazione e mantenimento del contratto associativo e lo svolgimento dei rapporti cui la acquisizione è finalizzata;",
      "Il trattamento sarà svolto manualmente (es. compilazione di registri, libri sociali ecc.) e anche mediante strumenti elettronici, e previa adozione delle misure tecniche e organizzative adeguate per garantire un livello di sicurezza adeguato al rischio.",
      "Il trattamento sarà svolto dal Titolare del Trattamento. I dati raccolti saranno conservati per la durata del rapporto associativo.",
      "Si informa che l’associato ha il diritto di ottenere senza ritardo la conferma dell’esistenza dei dati personali che lo riguardano, la comunicazione in forma intelligibile dei medesimi e della loro origine. Inoltre, l’associato ha il diritto di accesso ai dati, il diritto di chiederne la rettifica, la cancellazione o la limitazione del trattamento, il diritto di opporsi al trattamento, il diritto di revocare il consenso al trattamento, in qualsiasi momento, il diritto di fare reclami al Garante della Privacy."],
    assicurazione: "La Pro Loco si riserva la facoltà di assicurare l’associato che presta attività di volontariato per la Pro Loco stessa. I suoi dati saranno comunicati alla compagnia di assicurazione e verranno utilizzati per attivare una polizza assicurativa sugli infortuni a suo nome come da condizioni allegate. Qualora non dia il consenso, la assicurazione non sarà attivata.",
  };

  /* quote annuali: il testo dell'area riservata, diviso in voci se separate da virgole o "e" */
  function fees(C) {
    var q = String((C.sito || {}).quota || "").trim();
    if (!q) return "";
    var parts = q.split(/\s*(?:,|;|·|\be\b(?=\s*\d))\s*/).filter(Boolean);
    return '<div class="fees reveal d2"><strong>Quota annuale</strong>' + parts.map(function (p) {
      var m = /^(\d+[.,]?\d*\s*€)\s*(.*)$/.exec(p);
      return m ? '<span><b>' + t(m[1]) + "</b>" + t(m[2]) + "</span>" : "<span>" + t(p) + "</span>";
    }).join("") + "</div>\n";
  }
  function signupSlot(C, ctx, page) {
    var info = '<details class="infopriv"><summary>Leggi l’informativa privacy del modulo (GDPR)</summary><p><strong>' + t(MODULO.informativa_titolo) + "</strong></p>" +
      MODULO.informativa.map(function (x) { return "<p>" + t(x) + "</p>"; }).join("") + "<ul>" + MODULO.punti.map(function (x) { return "<li>" + t(x) + "</li>"; }).join("") + "</ul></details>";
    var form = '<form class="form" data-iscrizione novalidate>\n' +
      step(1, "I tuoi dati", field("nome", "Nome", { ac: "given-name" }) + field("cognome", "Cognome", { ac: "family-name" }) +
        field("nascita_luogo", "Nata/o a (comune)") + field("nascita_prov", "Prov.", { size: "small", max: 30 }) + field("nascita_data", "Il (data di nascita)", { type: "date", size: "third" }) +
        field("cf", "Codice fiscale", { size: "full", max: 16 }), "Se sei nata/o all’estero, al posto della provincia scrivi lo Stato.") + "\n" +
      step(2, "Residenza e contatti", field("comune", "Residente a (comune)", { size: "wide", ac: "address-level2" }) + field("provincia", "Prov.", { size: "small", ac: "address-level1", max: 30 }) +
        field("indirizzo", "In via (via e numero civico)", { size: "full", ac: "street-address" }) +
        field("telefono", "Telefono", { type: "tel", ac: "tel", max: 30 }) + field("email", "Email", { type: "email", ac: "email" })) + "\n" +
      step(3, "Domanda di adesione", '<p class="quote"><strong>Chiedo</strong> ' + t(MODULO.domanda) + "</p>" +
        '<div class="checks">' + check("c_statuto", 'Confermo la domanda: chiedo di diventare socio, mi impegno a rispettare lo <a href="trasparenza.html" target="_blank">Statuto</a> e dichiaro di non avere pendenze penali e di avere il pieno godimento dei diritti civili', true) + "</div>") + "\n" +
      step(4, "Privacy e assicurazione", info + '<div class="checks">' + check("c_privacy", "Ho letto l’informativa e acconsento al trattamento dei miei dati per le finalità associative", true) + "</div>" +
        '<p class="quote">' + t(MODULO.assicurazione) + "</p>" +
        '<div class="choices" role="radiogroup" aria-label="Consenso per l’assicurazione">' + choice("assicurazione", "consento", "Consento", false, true) + choice("assicurazione", "non consento", "Non consento", false, true) + "</div>") + "\n" +
      step(5, "Se ti fa piacere", '<div class="checks">' + check("c_newsletter", "Voglio ricevere via email le novità della Pro Loco e de La Piazza") +
        check("c_volontario", "Mi piacerebbe dare una mano come volontario agli eventi") + "</div>") + "\n" +
      '<input class="hp" name="sito_web" tabindex="-1" autocomplete="off" aria-hidden="true">\n' +
      '<div class="submit-row">\n<button class="btn btn-sky" type="submit">Invia la domanda ' + I.arrow + "</button>\n<span>La domanda viene approvata dal Consiglio Direttivo. Pagamento della quota, consegna della tessera e firma del modulo si fanno in sede o durante gli appositi eventi del tesseramento, che comunicheremo.</span>\n</div>\n" +
      '<p class="form-notice" role="status" tabindex="-1" hidden></p>\n</form>';
    return '<section class="section signup on-dark' + (page ? " standalone" : "") + '" id="tesseramento">\n<div class="wrap">\n<span class="eyebrow reveal">Tesseramento</span>\n' +
      (page ? '<h1 class="reveal d1">Iscriviti alla Pro Loco.</h1>\n' : '<h2 class="reveal d1">Iscriviti alla Pro Loco.</h2>\n') +
      '<p class="intro reveal d2">È la domanda di adesione ufficiale, da compilare online in 3 minuti. Poi paghi la quota, ritiri la tessera e firmi il modulo in sede o durante gli appositi eventi del tesseramento 2027, che comunicheremo sul sito e sui social. I campi con <span class="req">*</span> sono obbligatori. ' +
      'Preferisci la carta? <a href="documenti/modulo-adesione-socio.pdf" download>Scarica il modulo (PDF)</a>.</p>\n' + fees(C) + form + "\n</div>\n</section>";
  }

  function docRow(d, ctx, path) {
    var url = mediaUrl(ctx, d.file) || safeUrl(d.link);
    path = path || "-";
    return '<a class="doc" href="' + a(url || "trasparenza.html") + '"' + pit(path, d.titolo) + '><span class="ico-box">' + I.doc + "</span><span" + pe(path + ".titolo") + ">" + t(d.titolo) + '</span><span class="kind">' + (url ? "PDF" : "Da caricare") + "</span></a>";
  }
  function docsSlot(C, ctx, page) {
    var rows = arr((C.documenti || {}).documenti).map(function (d, i) { return docRow(d, ctx, "documenti.documenti." + i); }).join("\n");
    if (page) return '<div class="doc-list reveal"' + plist("documenti.documenti", "Aggiungi documento") + '>\n' + rows + "\n</div>";
    return '<section class="section" id="trasparenza">\n<div class="wrap docs">\n<div class="reveal">\n<span class="eyebrow">Trasparenza</span>\n<h2>Documenti dell’associazione.</h2>\n' +
      '<p class="lead">Bilanci, rendiconti e contributi pubblici ricevuti, come previsto per gli enti del Terzo settore.</p>\n</div>\n<div class="doc-list reveal d1">\n' + rows + "\n</div>\n</div>\n</section>";
  }

  function prestitoBox(C) {
    var S = C.sito || {}, tel = String(S.telefono || "").replace(/[^0-9+]/g, "");
    return '<aside class="prestito reveal">\n<span class="ico-box">' + I.doc + '</span>\n<div>\n<h3>Associazioni: prestito di attrezzature</h3>\n' +
      "<p>Se alla vostra associazione serve materiale per una manifestazione (cavalletti, pannelli, espositori…), scaricate il modulo di prestito, compilatelo e firmatelo. " +
      "Poi contattateci al " + t(S.telefono) + " o a " + t(S.email) + " per fissare il ritiro al magazzino: il modulo firmato va consegnato quando ritirate l’attrezzatura.</p>\n" +
      '<div class="row"><a class="btn btn-navy" href="documenti/modulo-prestito-attrezzature.pdf" download>' + I.download + " Scarica il modulo (PDF)</a>" +
      (tel.length > 5 ? '<a class="btn btn-outline" href="tel:' + tel + '">' + I.phone + " Chiama</a>" : "") +
      (S.email ? '<a class="btn btn-outline" href="mailto:' + a(S.email) + '?subject=Prestito%20attrezzature">' + I.mail + " Scrivi</a>" : "") + "</div>\n</div>\n</aside>";
  }
  function contactSlot(C) {
    var S = C.sito || {}, PZ = C.piazza || {};
    var maps = "https://www.google.com/maps/search/?api=1&amp;query=" + encodeURIComponent("Pro Loco " + (S.sede || "Fabbrico")).replace(/%20/g, "+");
    var tel = String(S.telefono || "").replace(/[^0-9+]/g, "");
    var info = [["mail", "Email", pv("sito.email", t(S.email)), S.email ? "mailto:" + a(S.email) : ""], ["phone", "Telefono", pv("sito.telefono", t(S.telefono)), tel.length > 5 ? "tel:" + tel : ""],
      ["pin", "Sede", pv("sito.sede", t(S.sede)), maps]];
    var social = [["camera", "Instagram", pv("sito.instagram_nome", t(S.instagram_nome)), S.instagram], ["people", "Facebook", pv("sito.facebook_nome", t(S.facebook_nome)), S.facebook], ["news", "La Piazza", "Il giornale del paese", PZ.link]];
    function card(ico, label, value, href, i) {
      var inner = '<span class="ico-box">' + (I[ico] || I.doc) + "</span><span><small>" + label + "</small><strong>" + value + "</strong></span>";
      return href ? '<a class="info-card reveal d' + (i % 4) + '" href="' + href + '">' + inner + "</a>" : '<div class="info-card reveal d' + (i % 4) + '">' + inner + "</div>";
    }
    return '<div class="info-grid">\n' + info.map(function (x, i) { return card(x[0], x[1], x[2], x[3], i); }).join("\n") + "\n</div>\n" +
      '<section>\n<span class="eyebrow reveal">Social</span>\n<h2 class="title reveal">Seguici.</h2>\n<div class="info-grid">\n' +
      social.filter(function (x) { return safeUrl(x[3]); }).map(function (x, i) { return card(x[0], x[1], x[2], a(x[3]), i); }).join("\n") + "\n</div>\n</section>\n" +
      prestitoBox(C) + "\n" +
      '<section class="nl-card on-dark reveal">\n<span class="eyebrow light">Newsletter</span>\n<h2 class="title">Le novità nella tua email.</h2>\n' + newsletterForm() + "\n</section>";
  }

  /* ---------------------------------------------------------------- storia: l'archivio dell'Istituto Pietro Marani */
  function fmtN(n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function stData(C) { return C.storia || {}; }
  function catName(ST, k) {
    var c = arr(ST.categorie).filter(function (x) { return x.k === k; })[0];
    return c ? c.nome : k;
  }
  var ISMOS_TESTI = {
    archivio: [
      "Il sito Archivio Foto Storiche di Fabbrico è stato costruito per consentire, soprattutto ai fabbricesi ma non solo, di ripercorrere le immagini di 70 anni del secolo scorso, riconoscendo così le proprie radici e una identità che purtroppo va scolorendo.",
      "È rivolto a quelli che questa vicenda l’hanno vissuta e ai più giovani che sono abbastanza spaesati e che potrebbero ritrovarsi, coniugando il vecchio e il nuovo. Può inoltre interessare anche gli appassionati e studiosi di etnologia delle nostre terre.",
      "Le oltre 3100 fotografie provengono dagli album di famiglia, che i nostri concittadini hanno consegnato all’Istituto Marani nel corso di 8 anni, dal 2014 a oggi, perché venissero conservate e molte di esse sono già state stampate ed esposte nella vetrina dell’Istituto, offrendo una occasione di incontro per tanti che sono curiosi di ricordare come eravamo.",
      "Ora tutte insieme, queste immagini costituiscono un quadro storico di Fabbrico e della sua gente. A ben vedere però la lettura di questo quadro non si limita al ricordo, perché si possono approfondire aspetti sociali, di costume, culturali della nostra comunità, per finalità di studio e didattiche.",
      "Il sito è stato realizzato grazie al generoso contributo di Nicolò Bassoli e Angelo Marastoni."],
    istituto: [
      "L’ISMOS si costituì nel 1982 ad opera di un gruppo di studiosi di area socialista e in seguito al Convegno nazionale organizzato dall’Istituto Socialista di Studi Storici di Firenze su “Camillo Prampolini nella storia del socialismo italiano” che si svolse a Reggio Emilia nel 1978.",
      "L’istituto è dedicato alla figura dell’avvocato Pietro Marani, finissimo intellettuale, vice sindaco di Reggio Emilia e senatore socialista nell’immediato dopoguerra. Il senatore Pietro Marani nacque a Fabbrico nel 1894 e ha abitato nella casa di famiglia, in via Roma 20, fino al 1926. Giovanissimo, ha partecipato alla prima guerra mondiale, dalla quale ritornò gravemente ammalato. Di formazione cattolica, nell’anno 1921 – quando aveva 27 anni – fu più volte aggredito e bastonato dai picchiatori fascisti. Terminati gli studi di giurisprudenza, decise di trasferirsi in città, a Reggio Emilia, dove iniziò la sua attività professionale e, dal punto di vista politico, si avvicinò alle idee socialiste. Al termine della seconda guerra mondiale si iscrisse al Psiup (Partito socialista italiano di unità proletaria) e nel 1946 divenne segretario della Federazione, percorrendo un esemplare percorso politico che lo porterà alla carica di senatore nell’elezioni del 1948.",
      "Le finalità dell’istituto sono quelle di promuovere ricerche sul movimento operaio e socialista, studi di storia orale, etnografia e folklore, monografie di storia economica e sociale, saggi e bibliografie prevalentemente calibrati sul territorio reggiano e/o regionale. L’istituto pubblica semestralmente la rivista storica “L’Almanacco” (Rassegna di studi storici e di ricerche sulla società contemporanea) distribuita ai soci, agli studiosi, alle biblioteche della provincia, alle principali biblioteche ed Istituti di ricerca della regione e nazionali. La rivista dopo 30 anni di edizione cartacea, dal n° 61 sarà disponibile soltanto on line. L’Istituto incoraggia anche, pubblicandoli, elaborati di giovani e studenti.",
      "La biblioteca dell’ISMOS raccoglie i volumi già conservati nella biblioteca della Federazione Socialista Reggiana e si configura anche come Archivio del socialismo reggiano. Le acquisizioni dal 1993 sono state limitate. Il patrimonio librario di oltre 1000 volumi si è incrementato significativamente attraverso due donazioni avvenute nel 2012: Fondo Marcello Stecco sul tema sindacale e Fondo Alfonso Borghi sulla storia locale. In anni relativamente recenti l’archivio è stato schedato/inventariato da Claudia Codeluppi, attraverso una tesi di laurea presentata presso l’Università di Parma e discussa alla facoltà di lettere (laurea in Conservazione dei Beni Culturali) con la Soprintendente archivistica per l’Emilia-Romagna, Prof.ssa Euride Fregni nell’anno accademico 1997-1998. L’archivio è sotto la tutela della Soprintendenza Archivistica dell’Emilia Romagna."],
    almanacco: [
      "L’Istituto Marani ha pubblicato fino a dicembre 2018 la Rassegna di studi storici e ricerche sulla società contemporanea “L’Almanacco” con periodicità semestrale, arrivando al numero 72.",
      "Attualmente L’Almanacco esce saltuariamente, pubblicando specifici saggi, l’ultimo dei quali è del dicembre 2021: “Lega contro Cooperativa: il caso dei truciolai” a cura di Nando Odescalchi.",
      "Qui trovi gli indici di tutti i numeri pubblicati e le versioni complete, in PDF, dei numeri a partire dal 54."],
    piazza: "Dal 2014 l’Istituto Marani pubblica con cadenza bimestrale La Piazza, una rivista locale principalmente rivolta a temi di Fabbrico, ma non solo. Qui trovi tutti i numeri arretrati in PDF.",
  };
  function stHero(eyebrow, title, text) { return pageHero(eyebrow, title, text, "", "st-hero"); }
  function stBreadcrumb(here) {
    return '<div class="wrap"><nav class="st-crumbs" aria-label="Sezione Storia"><a href="storia.html"' + (here ? "" : ' aria-current="page"') + ">Storia</a>" +
      [["archivio-foto.html", "Archivio fotografico"], ["almanacco.html", "L’Almanacco"], ["la-piazza-arretrati.html", "La Piazza dal 2014"]].map(function (x) {
        return '<a href="' + x[0] + '"' + (x[0] === here ? ' aria-current="page"' : "") + ">" + x[1] + "</a>";
      }).join("") + "</nav></div>";
  }
  function storiaMain(C) {
    var ST = stData(C), all = arr(ST.categorie);
    var cats = all.filter(function (c) { return !c.padre; }).map(function (c) {
      var n = (+c.n || 0) + all.filter(function (x) { return x.padre === c.k; }).reduce(function (s, x) { return s + (+x.n || 0); }, 0);
      return { k: c.k, nome: c.nome, n: n };
    });
    var mosaic = arr(ST.campioni).slice(0, 6).map(function (id) { return '<img src="' + ARCH + "mini/" + id + '.jpg" alt="" loading="lazy" width="200" height="150">'; }).join("");
    var alm = arr((ST.istituto || {}).pdf).filter(function (x) { return x.copertina; });
    var almCover = alm.length ? alm[alm.length - 1].copertina : "";
    var pz = arr(ST.piazza), pzCover = pz.length ? pz[0].copertina : "";
    function card(href, cls, img, eyebrow, title, text, go) {
      return '<a class="st-card ' + cls + ' reveal" href="' + href + '">\n<div class="st-card-img">' + img + "</div>\n<div class=\"st-card-txt\"><span class=\"month\">" + eyebrow + "</span><h3>" + title + "</h3><p>" + text + '</p><span class="go">' + go + " " + I.arrow + "</span></div>\n</a>";
    }
    return stBreadcrumb("") + '\n<section class="section tight">\n<div class="wrap">\n<div class="st-cards">\n' +
      card("archivio-foto.html", "st-big", '<div class="st-mosaic">' + mosaic + "</div>", "Archivio fotografico", fmtN(ST.totale_foto || 3095) + " foto di Fabbrico",
        "Gli album di famiglia consegnati dai fabbricesi all’Istituto Marani, in " + (cats.length || 16) + " temi: dalle vie del paese al lavoro, dallo sport al carnevale.", "Sfoglia le foto") + "\n" +
      card("almanacco.html", "", almCover ? '<img src="' + ARCH + a(almCover) + '" alt="" loading="lazy">' : "", "Rivista storica", "L’Almanacco", "Rassegna di studi storici e ricerche sulla società contemporanea: indici di tutti i numeri e PDF dal 54.", "Leggi i numeri") + "\n" +
      card("la-piazza-arretrati.html", "st-lp", pzCover ? '<img src="' + ARCH + a(pzCover) + '" alt="" loading="lazy">' : "", "Rivista locale", "La Piazza dal 2014", (pz.length || 41) + " numeri pubblicati dall’Istituto Marani, tutti da scaricare.", "Vai ai numeri") + "\n</div>\n" +
      (cats.length ? '<div class="st-cats reveal"><span>Cerca per tema:</span>' + cats.map(function (c) { return '<a class="pill" href="archivio-foto.html#c=' + a(c.k) + '">' + t(c.nome) + " <small>" + fmtN(c.n) + "</small></a>"; }).join("") + "</div>\n" : "") +
      "</div>\n</section>\n" +
      '<section class="section tight st-istituto">\n<div class="wrap st-text">\n<div class="reveal">\n<img class="st-logo" src="' + ARCH + 'ismos/mi1_820.jpg" alt="Logo dell’ISMOS, Istituto Pietro Marani" loading="lazy" onerror="this.remove()">\n' +
      '<span class="eyebrow">Chi ha raccolto questo archivio</span>\n<h2>L’Istituto Pietro Marani (ISMOS)</h2>\n</div>\n<div class="reveal">' +
      ISMOS_TESTI.istituto.map(function (p) { return "<p>" + t(p) + "</p>"; }).join("\n") + "</div>\n</div>\n</section>\n" +
      '<section class="section tight">\n<div class="wrap st-text">\n<div class="reveal"><span class="eyebrow">Archivio foto storiche di Fabbrico</span>\n<h2>Perché questo archivio</h2></div>\n<div class="reveal">' +
      ISMOS_TESTI.archivio.map(function (p) { return "<p>" + t(p) + "</p>"; }).join("\n") +
      '<div class="st-contacts"><strong>Contatti dell’Istituto Pietro Marani</strong>' +
      '<span>Telefono: <a href="tel:+393356563975">335/6563975</a> (Terenziani) – <a href="tel:+393398817352">339/8817352</a> (Odescalchi)</span>' +
      '<span>Mail: <a href="mailto:dino.terenziani@gmail.com">dino.terenziani@gmail.com</a></span></div>' +
      '<p class="small">Testi, foto e documenti provengono dai siti dell’Istituto Marani (istitutomarani-almanacco.it e archiviofotofabbrico-ismos.it), chiusi nel 2026 e raccolti qui dalla Pro Loco perché restino a disposizione di tutti. ' +
      'Se riconosci qualcuno o vuoi aggiungere una foto, <a href="contatti.html">scrivici</a>.</p></div>\n</div>\n</section>';
  }
  function archivioFotoMain(C) {
    var ST = stData(C), cats = arr(ST.categorie);
    var fallback = cats.filter(function (c) { return !c.padre; }).map(function (c) { return "<li>" + t(c.nome) + " (" + fmtN(c.n) + ")</li>"; }).join("");
    return stBreadcrumb("archivio-foto.html") + "\n" + gallery("", "", "Cerca un nome, un luogo, un anno…", "Carico l’archivio…", "Temi dell’archivio:", fallback);
  }
  /* foto degli eventi recenti: stesse funzioni dell'archivio, dati in archivio-storico/dati/eventi.json */
  function fotoEventiMain(C) {
    var al = visibleAlbums(C);
    var fallback = al.map(function (a) { return "<li>" + t(a.evento) + " " + t(a.nome) + " (" + a.n + " foto)</li>"; }).join("");
    return gallery("dati/eventi.json", "eventi/", "Cerca una serata, una partita…", "Carico le foto…", "Album:", fallback, Object.keys(hiddenPhotos(C)));
  }
  function gallery(json, base, ph, loading, fbTitle, fallback, hidden) {
    return '<section class="section tight">\n<div class="wrap">\n<div id="galleria" class="gallery" data-arch="' + ARCH + '" data-rel="' + ARCH_REL + '"' + (json ? ' data-json="' + json + '" data-base="' + base + '"' : "") +
      (hidden && hidden.length ? ' data-hidden="' + a(hidden.join(" ")) + '"' : "") + '>\n' +
      '<div class="g-tools">\n<label class="g-search"><span class="sr-only">Cerca tra le foto</span>' + I.search + '<input type="search" placeholder="' + ph + '" autocomplete="off" data-q></label>\n<p class="g-count" data-count aria-live="polite">' + loading + '</p>\n</div>\n' +
      '<div class="g-cats" data-cats></div>\n<div class="g-sub" data-sub></div>\n<div class="g-grid" data-grid></div>\n<div class="g-more"><button class="btn btn-outline" type="button" data-more hidden>Mostra altre foto</button></div>\n' +
      "<noscript><p>Per sfogliare le foto serve JavaScript. " + fbTitle + "</p><ul>" + fallback + "</ul></noscript>\n</div>\n</div>\n</section>\n" +
      '<dialog class="lightbox" data-lightbox aria-label="Foto">\n<div class="lb-top"><span class="lb-count" data-lb-count></span>' +
      '<button class="lb-btn lb-close" type="button" data-lb-close aria-label="Chiudi" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>\n' +
      '<div class="lb-stage" data-lb-stage><img alt="" data-lb-img>' +
      '<button class="lb-btn lb-arrow lb-prev" type="button" data-lb-prev aria-label="Foto precedente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<button class="lb-btn lb-arrow lb-next" type="button" data-lb-next aria-label="Foto successiva"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>\n' +
      '<div class="lb-cap"><strong data-lb-title></strong><span data-lb-meta></span>' +
      '<span class="lb-links"><a data-lb-dl download>' + I.download + ' Scarica la foto</a><a data-lb-orig>Originale ad alta risoluzione</a></span></div>\n</dialog>';
  }
  function mbTxt(mb) { mb = +mb || 0; return mb < 0.1 ? "meno di 0,1 MB" : String(mb).replace(".", ",") + " MB"; }
  function almTitle(s) {
    s = String(s || "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
    var m = /Monografico.*$/i.exec(s);
    if (m) return m[0];
    return s.replace(/^Almanacco\s*n?°?\s*/i, "L’Almanacco n. ").replace(/n\. (\d+)\s*-\s*(\d+)/, "n. $1-$2");
  }
  function almanaccoMain(C) {
    var IS = stData(C).istituto || {}, pdf = arr(IS.pdf).filter(function (x) { return x.file; });
    var indici = pdf.filter(function (x) { return /^archivio/i.test(x.titolo); }), numeri = pdf.filter(function (x) { return !/^archivio/i.test(x.titolo); });
    return stBreadcrumb("almanacco.html") + '\n<section class="section tight">\n<div class="wrap">\n<div class="st-intro reveal">' + ISMOS_TESTI.almanacco.map(function (p) { return "<p>" + t(p) + "</p>"; }).join("") + "</div>\n" +
      (indici.length ? '<h2 class="title reveal">Gli indici di tutti i numeri</h2>\n<div class="doc-list st-docs reveal">' + indici.map(function (x) {
        return '<a class="doc" href="' + ARCH + a(x.file) + '"><span class="ico-box">' + I.doc + "</span><span><strong>" + t(x.titolo.replace(/^Archivio/i, "Indice dei numeri")) + "</strong><small>PDF · " + mbTxt(x.mb) + '</small></span><span class="kind">Apri</span></a>';
      }).join("") + "</div>\n" : "") +
      '<h2 class="title reveal">I numeri da leggere</h2>\n<div class="covers">' + numeri.map(function (x) {
        return '<a class="cover reveal" href="' + ARCH + a(x.file) + '">' + (x.copertina ? '<img src="' + ARCH + a(x.copertina) + '" alt="" loading="lazy">' : '<span class="cover-ph">' + I.doc + "</span>") +
          "<strong>" + t(almTitle(x.titolo)) + "</strong><small>PDF · " + mbTxt(x.mb) + "</small></a>";
      }).join("") + "</div>\n</div>\n</section>";
  }
  function piazzaArretratiMain(C) {
    var pz = arr(stData(C).piazza);
    return stBreadcrumb("la-piazza-arretrati.html") + '\n<section class="section tight">\n<div class="wrap">\n<div class="st-intro reveal"><p>' + t(ISMOS_TESTI.piazza) + ' Il giornale di oggi è <a href="la-piazza.html">qui</a>.</p></div>\n<div class="covers">' +
      pz.map(function (x) {
        return '<a class="cover lp-c reveal" href="' + ARCH_REL + "la-piazza-arretrati/" + a(x.file) + '">' + (x.copertina ? '<img src="' + ARCH + a(x.copertina) + '" alt="" loading="lazy">' : '<span class="cover-ph">' + I.doc + "</span>") +
          "<strong>" + t(x.titolo) + "</strong><small>Scarica il PDF · " + mbTxt(x.mb) + "</small></a>";
      }).join("") + "</div>\n" + (pz.length ? "" : '<p class="box">I numeri arretrati sono in fase di caricamento: torna tra poco.</p>') + "</div>\n</section>";
  }

  /* dati strutturati per Google: nome, logo, contatti e social della Pro Loco */
  function orgLd(C) {
    var S = C.sito || {};
    var ld = { "@context": "https://schema.org", "@type": "Organization", name: "Pro Loco di Fabbrico APS", alternateName: "Pro Loco Fabbrico",
      url: BASE, logo: BASE + "img/icona-512.png", email: S.email || undefined, telephone: S.telefono || undefined,
      address: { "@type": "PostalAddress", streetAddress: String(S.sede || "").split(",")[0], postalCode: "42042", addressLocality: "Fabbrico", addressRegion: "RE", addressCountry: "IT" },
      sameAs: [S.instagram, S.facebook].filter(function (u) { return safeUrl(u); }) };
    return '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>";
  }

  /* ---------------------------------------------------------------- altre pagine */
  function pageHero(eyebrow, title, text, extra, cls) {
    return '<section class="page-hero' + (cls ? " " + cls : "") + '"' + (extra ? ' style="padding-bottom:120px"' : "") + '>\n<div class="wrap">\n<span class="eyebrow light">' + eyebrow + "</span>\n<h1>" + title + "</h1>\n<p>" + text + "</p>\n" + (extra || "") + "</div>\n</section>";
  }

  function archiveSlot(C, ctx) {
    var posts = sortedPosts(C);
    var keys = [["tutti", "Tutti", posts.length]].concat(Object.keys(CAT).map(function (l) {
      return [CAT[l], l, posts.filter(function (p) { return CAT[p.categoria] === CAT[l]; }).length];
    })).filter(function (k) { return k[2]; });
    var filters = keys.map(function (k) { return '<button class="filter" type="button" data-cat="' + k[0] + '" aria-pressed="' + (k[0] === "tutti") + '">' + k[1] + " <span>" + k[2] + "</span></button>"; }).join("\n");
    var years = [];
    posts.forEach(function (p) {
      var y = String(p.data || "").slice(0, 4) || "—";
      if (!years.length || years[years.length - 1][0] !== y) years.push([y, []]);
      years[years.length - 1][1].push(p);
    });
    return '<div class="filters" role="group" aria-label="Filtra per categoria"' + plist("articoli.articoli", "Nuovo articolo") + '>\n' + filters + "\n</div>\n" +
      years.map(function (y) { return '<section class="year"><h2>' + t(y[0]) + '</h2><div class="timeline">' + y[1].map(function (p) { return postCard(p, "", ctx, postPath(C, p)); }).join("\n") + "</div></section>"; }).join("\n");
  }

  function lotteryPageSlot(C) {
    var LOT = C.lotteria || {}, S = C.sito || {};
    var nums = arr(LOT.numeri_estratti).map(function (n) { return String(n).trim(); }).filter(Boolean);
    var estr = nums.length
      ? '<ol class="numbers">' + nums.map(function (n, i) { return "<li><small>" + (i + 1) + "° premio</small><b" + pe("lotteria.numeri_estratti." + i) + ">" + t(n) + "</b></li>"; }).join("") + "</ol>"
      : '<p class="box reveal">I numeri vincenti verranno pubblicati qui subito dopo l’estrazione. Per informazioni sul ritiro dei premi scrivi a <a href="mailto:' + a(S.email) + '?subject=Lotteria%20Idea%20Verde">' + t(S.email) + "</a>.</p>";
    var prizes = arr(LOT.premi).map(function (p, i) {
      var pp = "lotteria.premi." + i;
      return '<li class="prize"' + pit(pp, p.premio) + "><b>" + (i + 1) + "</b><span>" + pv(pp + ".premio", t(p.premio)) + "<small>Offerto da " + pv(pp + ".offerto_da", t(p.offerto_da)) + "</small></span>" +
        (String(p.numero || "").trim() ? '<em class="won">N. ' + pv(pp + ".numero", t(p.numero)) + "</em>" : "") + "</li>";
    }).join("\n");
    var prossima = String(LOT.anno || "").trim();
    return ticket(C, false) + (prossima || nums.length ? '\n<section id="estrazione">\n<span class="eyebrow reveal">Estrazione</span>\n<h2 class="title reveal">Numeri estratti</h2>\n' + estr + "\n</section>\n" : '\n<span id="estrazione"></span>\n') +
      '<section id="premi">\n<span class="eyebrow reveal">Edizione ' + pv("lotteria.premi_anno", t(LOT.premi_anno)) + '</span>\n<h2 class="title reveal">I ' + arr(LOT.premi).length + " premi dell’ultima edizione</h2>\n" + (LOT.premi_nota || mine("lotteria.premi_nota") ? '<p class="lead reveal"' + pe("lotteria.premi_nota") + ">" + t(LOT.premi_nota) + "</p>\n" : "") +
      '<ol class="prizes"' + plist("lotteria.premi", "Aggiungi premio") + '>\n' + prizes + "\n</ol>\n</section>";
  }

  function privacySlot(C) {
    var S = C.sito || {};
    var mail = '<a href="mailto:' + a(S.email) + '">' + t(S.email) + "</a>";
    function ul(items) { return "<ul>" + items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + "</ul>"; }
    return "<h2>Chi tratta i tuoi dati</h2><p>Titolare del trattamento è la <strong>Pro Loco Fabbrico APS</strong>, " + t(S.sede) + ", C.F. " + t(S.codice_fiscale) + ". Per qualsiasi richiesta: " + mail + ".</p>" +
      "<h2>Quali dati raccogliamo</h2>" + ul([
        "<strong>Tesseramento:</strong> i dati della domanda di adesione che compili online o su carta (nome e cognome, luogo e data di nascita, codice fiscale, residenza, telefono, email) e le tue scelte sui consensi, compreso quello per l’assicurazione dei volontari.",
        "<strong>Newsletter:</strong> l’indirizzo email che ci lasci per ricevere le novità.",
        "<strong>Contatti:</strong> i dati che ci scrivi quando ci mandi una email.",
        "<strong>Statistiche:</strong> contiamo le visite solo come numeri complessivi per giorno (pagine viste, sito di provenienza come Google o Instagram, telefono o computer). Non usiamo cookie, non salviamo nulla sul tuo dispositivo e non registriamo indirizzi IP o altri dati che ti identifichino.",
        "<strong>Navigazione:</strong> il servizio che ospita il sito (GitHub Pages) può registrare l’indirizzo IP del tuo dispositivo per motivi tecnici e di sicurezza. I caratteri tipografici sono caricati dal sito stesso."]) +
      "<h2>Dove sono conservati</h2><p>I dati del modulo di tesseramento, della newsletter e le statistiche sono conservati nel database Firebase (Google Cloud) della Pro Loco, su server in Europa. Possono leggerli solo i componenti del Consiglio Direttivo, con un accesso personale.</p>" +
      "<h2>Perché li usiamo e su quale base</h2>" + ul([
        "Gestire la tua iscrizione e il rapporto associativo (convocazioni, quote, tessera): è necessario per l’adesione all’associazione (art. 6.1.b GDPR).",
        "Tenere il libro soci e rispettare gli obblighi di legge e dello statuto, anche contabili e fiscali (art. 6.1.c GDPR).",
        "Attivare a tuo nome la polizza infortuni per chi fa volontariato con la Pro Loco, inviarti le novità via email, contattarti come volontario: solo se ci dai il consenso, che puoi ritirare quando vuoi (art. 6.1.a GDPR).",
        "Contare le visite in forma anonima e aggregata, per capire quali pagine sono utili: legittimo interesse dell’associazione (art. 6.1.f GDPR)."]) +
      "<h2>Chi può vederli</h2><p>I dati sono trattati dai componenti del Consiglio Direttivo e dai volontari incaricati, solo per le finalità indicate. Se acconsenti all’assicurazione, i tuoi dati vengono comunicati alla compagnia di assicurazione per attivare la polizza infortuni. I dati dei soci vengono comunicati anche all’UNPLI (Unione Nazionale Pro Loco d’Italia) per il tesseramento e le attività associative. Per il resto non li vendiamo e non li cediamo ad altri, salvo quando lo richiede la legge.</p>" +
      "<h2>Per quanto tempo li conserviamo</h2><p>Per tutta la durata dell’iscrizione e, dopo, per il tempo richiesto dagli obblighi di legge. Le richieste di iscrizione non accolte vengono cancellate. L’email della newsletter resta finché non chiedi di toglierla.</p>" +
      "<h2>I tuoi diritti</h2><p>Puoi chiedere in ogni momento di vedere, correggere o cancellare i tuoi dati, limitarne l’uso, opporti al trattamento o riceverne una copia (artt. 15-22 GDPR), scrivendo a " + mail +
      ". Se ritieni che i tuoi dati siano trattati in modo non corretto puoi presentare reclamo al Garante per la protezione dei dati personali.</p>";
  }

  /* ---------------------------------------------------------------- pagine */
  var PAGES = {
    "index.html": { body: "home", page: "home", title: "Pro Loco Fabbrico – Eventi, lotteria e tesseramento",
      desc: "Pro Loco Fabbrico APS: il prossimo evento, il calendario, la Lotteria di Idea Verde, La Piazza, il tesseramento e i contatti.",
      slots: [["hero", heroSlot], ["home", homeSlot]] },
    "eventi.html": { body: "inner", page: "eventi", title: "Calendario eventi – Pro Loco Fabbrico", desc: "Il calendario delle feste e degli eventi organizzati dalla Pro Loco a Fabbrico.",
      hero: function (C) { var EV = C.eventi || {}; return pageHero("Calendario " + pv("eventi.anno", t(EV.anno)), "Un anno di feste.", pv("eventi.sottotitolo", t(EV.sottotitolo))); },
      content: "page-body", slots: [["eventi", function (C, ctx) { return eventsSlot(C, ctx, true) + albumsSlot(C); }]] },
    "foto-eventi.html": { body: "inner", page: "foto-eventi", title: "Foto degli eventi – Pro Loco Fabbrico",
      desc: "Le foto delle feste e degli eventi di Fabbrico: una selezione per ogni serata.",
      hero: function () { return pageHero("Foto degli eventi", "Com’è andata.", "Una selezione di foto per ogni evento: partite, pubblico, festa e premiazioni."); },
      main: fotoEventiMain, slots: [], scripts: ["js/archivio.js"] },
    "tesseramento.html": { body: "inner", page: "tesseramento", title: "Tesseramento: diventa socio – Pro Loco Fabbrico",
      desc: "Domanda di adesione alla Pro Loco di Fabbrico APS: compila il modulo online o scarica quello cartaceo.",
      slots: [["tesseramento", function (C, ctx) { return signupSlot(C, ctx, true); }]] },
    "chi-siamo.html": { body: "inner", page: "chi-siamo", title: "Chi siamo – Pro Loco Fabbrico", desc: "La Pro Loco di Fabbrico APS: i volontari, il consiglio direttivo e come diventare socio.",
      hero: function (C) { return pageHero("Chi siamo", "Un gruppo di volontari, aperto a tutti.", "Organizziamo feste ed eventi a Fabbrico insieme alle associazioni, ai negozi e al Comune."); },
      content: "page-body", slots: [["associazione", function (C, ctx) { return aboutSlot(C, ctx, true) + '\n<section class="section tight"><div class="wrap">' + prestitoBox(C) + "</div></section>"; }]] },
    "trasparenza.html": { body: "inner", page: "trasparenza", title: "Trasparenza – Pro Loco Fabbrico", desc: "Statuto, bilanci, rendiconti e contributi pubblici ricevuti dalla Pro Loco di Fabbrico APS.",
      hero: function () { return pageHero("Trasparenza", "Documenti dell’associazione.", "Statuto, bilanci, rendiconti e contributi pubblici ricevuti, come previsto per gli enti del Terzo settore."); },
      content: "content", slots: [["documenti", function (C, ctx) { return docsSlot(C, ctx, true); }]] },
    "la-piazza.html": { body: "inner", page: "la-piazza", title: "La Piazza, il giornale di Fabbrico – Pro Loco Fabbrico", desc: "La Piazza, il giornale del paese di Fabbrico: leggilo online.",
      hero: function () { return pageHero("Il giornale del paese", piazzaLogo("xl light"), "Notizie, storie e appuntamenti di Fabbrico, raccontati da chi ci vive.", "", "lp-hero"); },
      content: "page-body", slots: [["piazza", piazzaSlot]] },
    "storia.html": { body: "inner storia", page: "storia", title: "Storia di Fabbrico: foto d’epoca, L’Almanacco e La Piazza – Pro Loco Fabbrico",
      desc: "L’archivio storico di Fabbrico raccolto dall’Istituto Pietro Marani (ISMOS): oltre 3.000 foto d’epoca, la rivista L’Almanacco e i numeri storici de La Piazza.",
      hero: function () { return stHero("Storia di Fabbrico", "Come eravamo.", "Foto di famiglia, riviste e ricerche raccolte dall’Istituto Pietro Marani: ora sono qui, a disposizione di tutti."); },
      main: storiaMain, slots: [] },
    "archivio-foto.html": { body: "inner storia", page: "archivio-foto", title: "Archivio fotografico storico di Fabbrico – Pro Loco Fabbrico",
      desc: "Oltre 3.000 foto storiche di Fabbrico dagli album di famiglia, divise per tema: panorami, gruppi, lavoro, scuole, sport, carnevale e altro.",
      hero: function (C) { return stHero("Archivio fotografico", fmtN((C.storia || {}).totale_foto || 3095) + " foto di Fabbrico.", "Le foto degli album di famiglia consegnate dai fabbricesi all’Istituto Marani dal 2014. Cerca un nome, un luogo o un anno, oppure sfoglia per tema."); },
      main: archivioFotoMain, slots: [], scripts: ["js/archivio.js"] },
    "almanacco.html": { body: "inner storia", page: "almanacco", title: "L’Almanacco dell’Istituto Marani – Pro Loco Fabbrico",
      desc: "L’Almanacco, rassegna di studi storici e ricerche sulla società contemporanea dell’Istituto Pietro Marani: indici e numeri in PDF.",
      hero: function () { return stHero("Rivista storica", "L’Almanacco.", "Rassegna di studi storici e ricerche sulla società contemporanea, pubblicata dall’Istituto Pietro Marani."); },
      main: almanaccoMain, slots: [] },
    "la-piazza-arretrati.html": { body: "inner storia", page: "la-piazza-arretrati", title: "La Piazza: i numeri arretrati dal 2014 – Pro Loco Fabbrico",
      desc: "Tutti i numeri arretrati de La Piazza pubblicati dall’Istituto Marani, da scaricare in PDF.",
      hero: function () { return pageHero("Numeri arretrati", piazzaLogo("xl light"), "I numeri de La Piazza pubblicati dall’Istituto Pietro Marani dal 2014.", "", "lp-hero"); },
      main: piazzaArretratiMain, slots: [] },
    "contatti.html": { body: "inner", page: "contatti", title: "Contatti – Pro Loco Fabbrico", desc: "Email, telefono, sede e social della Pro Loco Fabbrico APS.",
      hero: function () { return pageHero("Contatti", "Come trovarci.", "Per eventi, tesseramento, lotteria o per dare una mano come volontario."); },
      content: "content", slots: [["contatti", contactSlot]] },
    "archivio.html": { body: "inner", page: "archivio", title: "Archivio articoli – Pro Loco Fabbrico", desc: "Tutti gli articoli della Pro Loco Fabbrico: avvisi ai soci, trasparenza, eventi e notizie.",
      hero: function () { return pageHero("Archivio", "Tutti gli articoli.", "Notizie, avvisi ai soci, eventi e documenti pubblicati dalla Pro Loco, dal più recente al più vecchio."); },
      content: "content", slots: [["archivio", archiveSlot]] },
    "lotteria.html": { body: "inner", page: "lotteria", title: "Lotteria di Idea Verde – Pro Loco Fabbrico",
      desc: "Lotteria di Idea Verde della Pro Loco Fabbrico: biglietti, estrazione, numeri vincenti e premi. Il ricavato va alle associazioni di volontariato del paese.",
      hero: function () { return pageHero("Solidarietà", "Lotteria di Idea Verde.", "L’intero incasso viene ripartito tra le associazioni di volontariato di Fabbrico. I premi sono offerti da artisti, negozi e artigiani del paese: grazie a tutti!"); },
      content: "content", slots: [["lotteria-pagina", lotteryPageSlot]] },
    "privacy.html": { body: "inner", page: "privacy", title: "Privacy e cookie – Pro Loco Fabbrico", desc: "Informativa sul trattamento dei dati personali della Pro Loco Fabbrico APS.",
      hero: function () { return pageHero("Privacy e cookie", "Informativa sui dati.", "Come la Pro Loco Fabbrico usa i dati personali di chi visita il sito, ci scrive o si iscrive all’associazione. Ultimo aggiornamento: 11 dicembre 2026."); },
      content: "content prose", slots: [["privacy", privacySlot]] },
    "404.html": { body: "inner", page: "404", title: "Pagina non trovata – Pro Loco Fabbrico", desc: "La pagina cercata non esiste.", extraHead: '<base href="/prolocofabbrico/">\n<meta name="robots" content="noindex">\n', nostats: true,
      hero: function () { return pageHero("Errore 404", "Questa pagina non c’è.", "Forse il link è vecchio o l’indirizzo è cambiato. Riparti dalla home o guarda l’archivio degli articoli.",
        '<div class="actions" style="margin-top:32px">\n<a class="btn btn-sky" href="index.html">Vai alla home ' + I.arrow + '</a>\n<a class="btn btn-ghost" href="archivio.html">Archivio articoli</a>\n</div>\n'); },
      slots: [] },
    "admin.html": { body: "inner admin-page", page: "admin", title: "Area riservata – Pro Loco Fabbrico", desc: "Gestione del sito della Pro Loco Fabbrico.", extraHead: '<meta name="robots" content="noindex, nofollow">\n', nostats: true, admin: true,
      hero: function () { return pageHero("Area riservata", "Pannello della Pro Loco.", "Contenuti del sito, statistiche delle visite, iscrizioni e newsletter. Si entra con lo stesso utente del gestionale del direttivo."); },
      content: "content admin", slots: [] },
    "scarica.html": { body: "inner", page: "scarica", title: "Documento – Pro Loco Fabbrico", desc: "Apertura di un documento della Pro Loco.", extraHead: '<meta name="robots" content="noindex">\n', nostats: true,
      hero: function () { return pageHero("Documento", "Apro il documento…", "Se non si apre da solo, controlla la connessione e ricarica la pagina."); }, slots: [] },
  };

  function withPreview(ctx, fn) {
    PV = ctx && ctx.preview && ctx.preview.doc ? ctx.preview : null;
    try { return fn(); } finally { PV = null; }
  }
  function renderSlots(name, C, ctx) {
    var P = PAGES[name], out = {};
    return withPreview(ctx, function () {
      (P.slots || []).concat([["footer", footerSlot]]).forEach(function (s) { out[s[0]] = cleanLinks(s[1](C, ctx)); });
      return out;
    });
  }
  /* parte alta delle pagine interne e menu, ridisegnati con i contenuti aggiornati */
  function renderHero(name, C, ctx) { var P = PAGES[name]; return P && P.hero ? withPreview(ctx, function () { return cleanLinks(P.hero(C)); }) : ""; }
  function renderHeader(name, C, ctx) { return withPreview(ctx, function () { return header(C, name); }); }

  function renderPage(name, C, ctx) {
    var P = PAGES[name], url = BASE + cleanUrl(name).slice(1), S = C.sito || {};
    var main = (P.main ? P.main(C, ctx) + "\n" : "") + (P.slots || []).map(function (s) { return slot(s[0], s[1](C, ctx)); }).join("\n\n");
    if (P.content) main = '<div class="' + P.content + '">\n' + main + (P.admin ? '<div id="admin-app"><p class="box">Caricamento…</p></div>' : "") + "\n</div>";
    if (P.hero) main = P.hero(C) + "\n" + main;
    var cfg = ctx.firebase || {};
    var head = '<!doctype html>\n<html lang="it">\n<head>\n<meta charset="utf-8">\n' + (P.extraHead || "") +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + t(P.title) + "</title>\n" +
      '<meta name="description" content="' + a(P.desc) + '">\n<link rel="canonical" href="' + url + '">\n' +
      '<meta property="og:type" content="website">\n<meta property="og:site_name" content="Pro Loco Fabbrico">\n' +
      '<meta property="og:title" content="' + a(P.title) + '">\n<meta property="og:description" content="' + a(P.desc) + '">\n' +
      '<meta property="og:url" content="' + url + '">\n<meta property="og:image" content="' + BASE + LOGO + '">\n<meta property="og:locale" content="it_IT">\n' +
      '<meta name="theme-color" content="#0B3C78">\n<link rel="icon" href="favicon.ico" sizes="48x48">\n' + (name === "index.html" ? orgLd(C) : "") + '\n<link rel="icon" type="image/png" sizes="96x96" href="img/icona-96.png">\n<link rel="icon" type="image/png" sizes="192x192" href="img/icona-192.png">\n<link rel="apple-touch-icon" href="img/apple-touch-icon.png">\n' +
      '<link rel="preload" href="fonts/montserrat.woff" as="font" type="font/woff" crossorigin>\n<link rel="stylesheet" href="' + v("css/style.css") + '">\n' +
      "<script>document.documentElement.classList.add('js')</script>\n</head>";
    var data = ' data-page="' + P.page + '" data-version="' + hash(C) + '" data-media="' + a((ctx.builtMedia || []).join(",")) + '"' +
      ' data-fb-project="' + a(cfg.projectId || "") + '" data-fb-key="' + a(cfg.apiKey || "") + '"' + (P.nostats ? ' data-nostats="1"' : "");
    var scripts = '<script src="' + v("js/render.js") + '"></script>\n<script src="' + v("js/main.js") + '"></script>\n' + (P.scripts || []).map(function (x) { return '<script src="' + v(x) + '"></script>\n'; }).join("");
    if (P.admin) {
      scripts += '<script type="application/json" id="plf-content">' + JSON.stringify(C).replace(/</g, "\\u003c") + "</script>\n" +
        '<script>window.PLF_FIREBASE = ' + JSON.stringify(cfg).replace(/</g, "\\u003c") + ";</script>\n" +
        '<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>\n' +
        '<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>\n' +
        '<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"></script>\n' +
        '<script src="' + v("js/admin.js") + '"></script>\n';
    }
    return head + cleanLinks('\n<body class="' + P.body + '"' + data + ">\n" + header(C, name) + '\n<main id="contenuto">\n' + main + "\n</main>\n\n" + footer(C)) + "\n" + scripts + "</body>\n</html>\n";
  }

  return {
    setAsset: function (x) { ASSET = x; }, BASE: BASE, SECTIONS: SECTIONS, PAGES: PAGES, CAT: CAT, MENU: MENU, menuItems: menuItems, homeCards: homeCards, homeBlocks: homeBlocks, COLORI: COLORI, ARCH: ARCH, cleanUrl: cleanUrl, header: header,
    renderPage: renderPage, renderSlots: renderSlots, renderHero: renderHero, renderHeader: renderHeader, hash: hash, mediaIds: mediaIds, placeholders: placeholders,
    parseStart: parseStart, dataIt: dataIt, MODULO: MODULO, applyUpdate: applyUpdate, esc: t, attr: a, safeUrl: safeUrl, icons: I,
  };
});
