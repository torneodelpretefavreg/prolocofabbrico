/* Pro Loco Fabbrico — interazioni del sito pubblico
   - menu, animazioni, conto alla rovescia, filtri dell'archivio
   - contenuti sempre aggiornati: li legge da Firebase e ridisegna solo le sezioni cambiate
   - statistiche anonime (nessun cookie, niente salvato sul dispositivo)
   - modulo di tesseramento e iscrizione alla newsletter, salvati su Firebase */
(function () {
  "use strict";
  var body = document.body;
  var PROJECT = body.getAttribute("data-fb-project");
  var KEY = body.getAttribute("data-fb-key");
  var DOCS = "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents";
  var PAGE = body.getAttribute("data-page") === "home" ? "index.html" : body.getAttribute("data-page") + ".html";

  /* nella barra degli indirizzi niente "index.html" né ".html": /eventi invece di /eventi.html */
  if (/\.html$/.test(location.pathname) && history.replaceState) {
    try { history.replaceState(null, "", location.pathname.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "") + location.search + location.hash); } catch (e) {}
  }

  /* vecchi link alle sezioni della home (es. index.html#tesseramento): ora sono pagine a sé */
  if (PAGE === "index.html") {
    var MOVED = { eventi: "eventi.html", lotteria: "lotteria.html", notizie: "archivio.html", lapiazza: "la-piazza.html", associazione: "chi-siamo.html", socio: "chi-siamo.html",
      tesseramento: "tesseramento.html", trasparenza: "trasparenza.html", contatti: "contatti.html" };
    var moved = MOVED[location.hash.slice(1)];
    if (moved) { location.replace("/" + moved.replace(/\.html$/, "")); return; }
  }
  if (PAGE === "home.html") PAGE = "index.html";

  /* ------------------------------------------------ Firestore senza librerie (API REST) */
  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    if (typeof v === "object") { var f = {}; Object.keys(v).forEach(function (k) { f[k] = enc(v[k]); }); return { mapValue: { fields: f } }; }
    return { stringValue: String(v) };
  }
  function dec(v) {
    if (!v) return null;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return v.doubleValue;
    if ("timestampValue" in v) return v.timestampValue;
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
    if ("mapValue" in v) return decFields(v.mapValue.fields);
    return null;
  }
  function decFields(f) { var o = {}; Object.keys(f || {}).forEach(function (k) { o[k] = dec(f[k]); }); return o; }
  function docName(path) { return "projects/" + PROJECT + "/databases/(default)/documents/" + path; }
  function commit(writes) {
    return fetch(DOCS + ":commit?key=" + KEY, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ writes: writes }) })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function newId() {
    var c = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", s = "", r = new Uint8Array(20);
    window.crypto.getRandomValues(r);
    for (var i = 0; i < 20; i++) s += c[r[i] % c.length];
    return s;
  }
  /* nuovo documento con data e ora del server (le regole controllano che sia così) */
  function createDoc(coll, data) {
    var fields = {};
    Object.keys(data).forEach(function (k) { fields[k] = enc(data[k]); });
    return commit([{ update: { name: docName(coll + "/" + newId()), fields: fields }, currentDocument: { exists: false },
      updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }] }]);
  }

  /* ------------------------------------------------ intestazione e menu */
  var header = document.querySelector(".site-header");
  function onScroll() { if (header) header.classList.toggle("scrolled", window.scrollY > 24); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var btn = document.querySelector(".menu-btn"), nav = document.getElementById("menu");
  if (btn && nav) {
    var closeMenu = function () { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-label", "Apri il menu"); };
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Chiudi il menu" : "Apri il menu");
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { closeMenu(); btn.focus(); } });
  }

  /* ------------------------------------------------ elementi che compaiono scorrendo */
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }) : null;
  function reveal(root, instant) {
    (root || document).querySelectorAll(".reveal:not(.in)").forEach(function (el) {
      if (instant || !io) el.classList.add("in"); else io.observe(el);
    });
  }

  /* ------------------------------------------------ conto alla rovescia */
  var timers = [];
  function countdowns() {
    timers.forEach(clearInterval); timers = [];
    document.querySelectorAll(".countdown").forEach(function (cd) {
      var target = new Date(cd.getAttribute("data-target")).getTime(), u = {}, timer;
      cd.querySelectorAll("[data-unit]").forEach(function (b) { u[b.getAttribute("data-unit")] = b; });
      var tick = function () {
        var diff = target - Date.now();
        if (!(diff > 0)) { cd.classList.add("done"); clearInterval(timer); return; }
        var s = Math.floor(diff / 1000), p = function (n) { return String(n).padStart(2, "0"); };
        u.d.textContent = Math.floor(s / 86400); u.h.textContent = p(Math.floor(s % 86400 / 3600));
        u.m.textContent = p(Math.floor(s % 3600 / 60)); u.s.textContent = p(s % 60);
      };
      timer = setInterval(tick, 1000); timers.push(timer); tick();
    });
  }

  /* ------------------------------------------------ archivio: filtri */
  document.addEventListener("click", function (e) {
    var f = e.target.closest(".filter");
    if (!f) return;
    var cat = f.getAttribute("data-cat");
    document.querySelectorAll(".filter").forEach(function (o) { o.setAttribute("aria-pressed", o === f ? "true" : "false"); });
    document.querySelectorAll(".year").forEach(function (y) {
      var visible = 0;
      y.querySelectorAll(".post").forEach(function (p) {
        var show = cat === "tutti" || p.getAttribute("data-cat") === cat;
        p.style.display = show ? "" : "none";
        if (show) { visible++; p.classList.add("in"); }
      });
      y.style.display = visible ? "" : "none";
    });
  });

  /* ------------------------------------------------ modulo di tesseramento e newsletter */
  var formDirty = false;
  document.addEventListener("input", function (e) { if (e.target.closest("[data-iscrizione]")) formDirty = true; });

  function notice(el, text, ok) {
    el.hidden = false; el.textContent = text; el.classList.toggle("ok", !!ok); el.classList.toggle("err", !ok);
    el.focus();
  }
  function val(form, n) { var el = form.elements[n]; return el ? String(el.value || "").trim() : ""; }
  function radio(form, n) { var el = form.querySelector('input[name="' + n + '"]:checked'); return el ? el.value : ""; }
  function flag(form, n) { var el = form.elements[n]; return !!(el && el.checked); }

  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (form.matches("[data-iscrizione]")) { e.preventDefault(); sendSignup(form); }
    else if (form.matches("[data-newsletter]")) { e.preventDefault(); sendNewsletter(form); }
  });

  function sendSignup(form) {
    var msg = form.querySelector(".form-notice");
    if (val(form, "sito_web")) { notice(msg, "Richiesta inviata. Grazie!", true); return; } // compilato solo dai programmi automatici
    form.classList.add("checked");
    if (!form.checkValidity()) {
      var bad = form.querySelector(":invalid");
      notice(msg, "Controlla i campi evidenziati: mancano dati obbligatori o non sono scritti correttamente.", false);
      if (bad) bad.focus();
      return;
    }
    var cf = val(form, "cf").toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9]{11,16}$/.test(cf)) { notice(msg, "Il codice fiscale non sembra corretto: 16 caratteri, senza spazi.", false); form.elements.cf.focus(); return; }
    if (!radio(form, "assicurazione")) { notice(msg, "Scegli se consenti o no l’assicurazione per i volontari.", false); form.querySelector('[name="assicurazione"]').focus(); return; }
    var data = {
      nome: val(form, "nome"), cognome: val(form, "cognome"), nascita_luogo: val(form, "nascita_luogo"), nascita_prov: val(form, "nascita_prov").toUpperCase(),
      nascita_data: val(form, "nascita_data"), cf: cf, comune: val(form, "comune"), provincia: val(form, "provincia").toUpperCase(), indirizzo: val(form, "indirizzo"),
      telefono: val(form, "telefono"), email: val(form, "email").toLowerCase(), c_statuto: flag(form, "c_statuto"), c_privacy: flag(form, "c_privacy"),
      assicurazione: radio(form, "assicurazione"), c_newsletter: flag(form, "c_newsletter"), c_volontario: flag(form, "c_volontario"), stato: "nuova",
    };
    var button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    createDoc("sito_iscrizioni", data).then(function () {
      if (data.c_newsletter) createDoc("sito_newsletter", { email: data.email, fonte: "tesseramento" }).catch(function () {});
      form.reset(); formDirty = false; form.classList.remove("checked");
      notice(msg, "Domanda inviata, grazie " + data.nome + "! Ti contatteremo per la tessera e la quota.", true);
    }).catch(function () {
      notice(msg, "Non sono riuscito a inviare la richiesta. Riprova tra poco oppure scrivi a info@prolocofabbrico.it.", false);
    }).then(function () { button.disabled = false; });
  }

  function sendNewsletter(form) {
    var msg = form.querySelector(".nl-msg"), email = val(form, "email").toLowerCase();
    msg.className = "nl-msg";
    if (val(form, "sito_web")) { msg.textContent = "Fatto, grazie!"; return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg.textContent = "Scrivi un indirizzo email valido."; msg.classList.add("err"); return; }
    if (!flag(form, "ok")) { msg.textContent = "Per iscriverti serve accettare l’informativa privacy."; msg.classList.add("err"); return; }
    var b = form.querySelector("button"); b.disabled = true;
    createDoc("sito_newsletter", { email: email, fonte: "sito" }).then(function () {
      form.reset(); msg.textContent = "Iscrizione fatta: riceverai le novità della Pro Loco."; msg.classList.add("ok");
    }).catch(function () {
      msg.textContent = "Non è andata a buon fine: riprova tra poco."; msg.classList.add("err");
    }).then(function () { b.disabled = false; });
  }

  /* ------------------------------------------------ statistiche anonime */
  function stats() {
    if (!PROJECT || body.getAttribute("data-nostats") || navigator.webdriver) return;
    try { if (localStorage.getItem("plf_no_stats")) return; } catch (e) {} // scelto dall'area admin su questo dispositivo
    var day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
    var page = { "index.html": "p_home", "archivio.html": "p_archivio", "lotteria.html": "p_lotteria", "privacy.html": "p_privacy", "eventi.html": "p_eventi",
      "tesseramento.html": "p_tesseramento", "chi-siamo.html": "p_chisiamo", "trasparenza.html": "p_trasparenza", "la-piazza.html": "p_piazza", "contatti.html": "p_contatti" }[PAGE] || "p_altro";
    var keys = ["pv", page, /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth < 820 ? "d_mobile" : "d_desktop"];
    try {
      var ref = document.referrer, r = ref ? new URL(ref) : null, here = location.pathname.split("/")[1];
      var utm = (new URLSearchParams(location.search).get("utm_source") || "").toLowerCase();
      var internal = r && r.host === location.host && r.pathname.split("/")[1] === here;
      if (!internal) {
        var h = (utm || (r ? r.hostname + r.pathname : "")).toLowerCase();
        keys.push("in", !h ? "f_diretto" : /google|bing|duckduckgo|ecosia|yahoo/.test(h) ? "f_google" : /instagram/.test(h) ? "f_instagram"
          : /facebook|fb\.|^fb$/.test(h) ? "f_facebook" : /whatsapp|wa\.me/.test(h) ? "f_whatsapp" : /lapiazza/.test(h) ? "f_piazza" : "f_altro");
      }
    } catch (e) {}
    function send(ks) {
      return commit([{ transform: { document: docName("sito_stats/" + day),
        fieldTransforms: ks.map(function (k) { return { fieldPath: k, increment: { integerValue: "1" } }; }) } }]);
    }
    // se le regole di Firebase non conoscono ancora questa pagina, la conto tra le "altre pagine"
    send(keys).catch(function () { if (page !== "p_altro") send(keys.map(function (k) { return k === page ? "p_altro" : k; })).catch(function () {}); });
  }

  /* ------------------------------------------------ contenuti aggiornati da Firebase */
  var built = {};
  (body.getAttribute("data-media") || "").split(",").filter(Boolean).forEach(function (f) { built[f.split(".")[0]] = "img/media/" + f; });

  function loadContent() {
    if (!PROJECT || !window.PLF || !PLF.PAGES[PAGE]) return;
    var upd = fetch("content/aggiornamenti.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    Promise.all([fetch(DOCS + "/sito_contenuti?pageSize=50&key=" + KEY).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), upd]).then(function (both) {
      return storiaData().then(function (st) { both.push(st); return both; });
    }).then(function (both) {
      var res = both[0], C = {}, n = 0;
      (res.documents || []).forEach(function (d) {
        var id = d.name.split("/").pop();
        if (PLF.SECTIONS.indexOf(id) !== -1) { C[id] = decFields(d.fields); n++; }
      });
      if (n < PLF.SECTIONS.length) return; // il database non è ancora stato riempito dall'area admin
      PLF.applyUpdate(C, both[1]);
      if (PLF.hash(C) === body.getAttribute("data-version")) return; // niente di nuovo
      C.storia = both[2] || {}; // archivio storico e album degli eventi: non stanno su Firebase
      var data = {};
      var need = PLF.mediaIds(C).filter(function (id) { return !built[id]; });
      return Promise.all(need.map(function (id) {
        return fetch(DOCS + "/sito_media/" + id + "?key=" + KEY).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          var m = d ? decFields(d.fields) : null;
          if (m && /^data:image\//.test(m.data || "")) data[id] = m.data;
        }).catch(function () {});
      })).then(function () { apply(C, data); });
    }).catch(function () {});
  }

  /* archivio storico e album delle foto: li prepara la costruzione del sito in content/storia.json */
  var storiaP = null;
  function storiaData() {
    if (!storiaP) storiaP = fetch("content/storia.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return storiaP;
  }

  function isVisible(el) { var r = el.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; }
  function apply(C, data, preview) {
    var ctx = { preview: preview || null, media: function (id) { return built[id] || data[id] || "/scarica#" + id; } };
    var html = PLF.renderSlots(PAGE, C, ctx);
    Object.keys(html).forEach(function (name) {
      var el = document.querySelector('[data-slot="' + name + '"]');
      if (!el) return;
      if (name === "tesseramento" && (formDirty || el.contains(document.activeElement))) return; // non cancello quello che stai scrivendo
      var tmp = document.createElement("div");
      tmp.innerHTML = html[name];
      var before = el.cloneNode(true);
      before.querySelectorAll(".reveal").forEach(function (x) { x.classList.remove("in"); });
      if (tmp.innerHTML === before.innerHTML) return;
      el.innerHTML = html[name];
      reveal(el, !!preview || isVisible(el));
    });
    // parte alta delle pagine interne (es. anno e frase del calendario)
    var hero = document.querySelector("main > .page-hero"), hh = PLF.renderHero ? PLF.renderHero(PAGE, C, ctx) : "";
    if (hero && hh) {
      var ht = document.createElement("div"); ht.innerHTML = hh;
      var nh = ht.firstElementChild;
      if (nh && nh.innerHTML !== hero.innerHTML) hero.innerHTML = nh.innerHTML;
    }
    // menu: ordine e nomi salvati nell'area riservata valgono subito, senza aspettare la ricostruzione del sito
    var nav = document.querySelector(".site-header .nav");
    if (nav && PLF.header) {
      var h = document.createElement("div");
      h.innerHTML = PLF.renderHeader ? PLF.renderHeader(PAGE, C, ctx) : PLF.header(C, PAGE);
      var nn = h.querySelector(".nav");
      if (nn) {
        nn.querySelectorAll("a[href]").forEach(function (x) { var u = x.getAttribute("href"); if (!/^(https?:|mailto:|tel:|#)/.test(u)) x.setAttribute("href", PLF.cleanUrl(u)); });
        if (nn.innerHTML !== nav.innerHTML) nav.innerHTML = nn.innerHTML;
      }
    }
    body.setAttribute("data-version", PLF.hash(C));
    countdowns();
  }

  /* ------------------------------------------------ pagina che apre un documento caricato dall'admin */
  function download() {
    var id = location.hash.slice(1);
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return;
    fetch(DOCS + "/sito_media/" + id + "?key=" + KEY).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      var m = decFields(d.fields), mm = /^data:([^;]+);base64,(.+)$/.exec(m.data || "");
      if (!mm) throw new Error("vuoto");
      var bin = atob(mm[2]), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      location.replace(URL.createObjectURL(new Blob([bytes], { type: mm[1] })));
    }).catch(function () {
      var p = document.querySelector(".page-hero p");
      if (p) p.textContent = "Documento non trovato: forse è stato tolto. Scrivi a info@prolocofabbrico.it.";
    });
  }

  /* ------------------------------------------------ anteprima dentro l'area riservata
     La pagina riceve dall'area riservata i contenuti non ancora salvati e li mostra.
     In home ogni parte ha i suoi pulsanti (sposta, nascondi, colore) e i testi si scrivono direttamente. */
  function previewMode() {
    body.classList.add("pv");
    var media = {}, to = location.origin;
    function send(m) { m.type = "plf-act"; window.parent.postMessage(m, to); }
    function bar(html) { var d = document.createElement("div"); d.className = "pv-bar"; d.innerHTML = html; return d; }
    function b(act, label, title) { return '<button type="button" data-pv="' + act + '" title="' + title + '">' + label + "</button>"; }
    function decorate() {
      document.querySelectorAll("[data-pv-block]").forEach(function (el) {
        if (el.querySelector(":scope > .pv-bar")) return;
        var off = el.classList.contains("pv-off");
        el.insertBefore(bar("<b>" + el.getAttribute("data-pv-name").replace(/[<&]/g, "") + (off ? " · nascosta" : "") + "</b>" + b("su", "↑", "Sposta su") + b("giu", "↓", "Sposta giù") +
          b("mostra", off ? "Mostra" : "Nascondi", off ? "Rimetti in home" : "Togli dalla home") + b("modifica", "Modifica", "Apri le impostazioni")), el.firstChild);
      });
      document.querySelectorAll("[data-pv-card]").forEach(function (el) {
        if (el.querySelector(":scope > .pv-bar")) return;
        var off = el.classList.contains("pv-off");
        var x = bar(b("su", "←", "Sposta prima") + b("giu", "→", "Sposta dopo") + b("colore", "Colore", "Cambia colore e misura") + b("mostra", off ? "Mostra" : "Nascondi", off ? "Rimetti in home" : "Togli dalla home"));
        x.classList.add("pv-card-bar");
        el.insertBefore(x, el.firstChild);
      });
      document.querySelectorAll("[data-pv-item]").forEach(function (el) {
        if (el.querySelector(":scope > .pv-bar")) return;
        var x = bar((el.hasAttribute("data-pv-nomove") ? "" : b("su", "↑", "Sposta prima") + b("giu", "↓", "Sposta dopo")) + b("modifica", "Modifica", "Apri tutti i campi (date, immagini, colori…)") + b("via", "✕", "Elimina"));
        x.classList.add("pv-item-bar");
        el.appendChild(x);
      });
      document.querySelectorAll("[data-pv-list]").forEach(function (el) {
        var nx = el.nextElementSibling;
        if (nx && nx.classList.contains("pv-add")) return;
        var add = document.createElement("button");
        add.type = "button"; add.className = "pv-add"; add.setAttribute("data-pv-nuovo", el.getAttribute("data-pv-list"));
        add.textContent = "+ " + el.getAttribute("data-pv-add");
        el.parentNode.insertBefore(add, el.nextSibling);
      });
      document.querySelectorAll("[data-pv-edit]").forEach(function (el) {
        el.setAttribute("contenteditable", "plaintext-only");
        if (el.contentEditable !== "plaintext-only") el.setAttribute("contenteditable", "true");
        el.setAttribute("spellcheck", "true");
        el.title = "Clicca e scrivi";
      });
    }
    window.addEventListener("message", function (e) {
      if (e.origin !== to || e.source !== window.parent) return;
      var m = e.data || {};
      if (m.type !== "plf-preview" || !m.C) return;
      // anteprima rimpicciolita nell'area riservata: i pulsanti restano di misura leggibile
      document.documentElement.style.setProperty("--pvz", String(Math.min(1.6, 1 / (m.scala || 1))));
      var a = document.activeElement;
      if (a && a.isContentEditable) return; // non disturbo chi sta scrivendo
      var need = PLF.mediaIds(m.C).filter(function (id) { return !built[id] && !(id in media); });
      Promise.all(need.map(function (id) {
        return fetch(DOCS + "/sito_media/" + id + "?key=" + KEY).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          var x = d ? decFields(d.fields) : null; media[id] = x && /^data:image\//.test(x.data || "") ? x.data : "";
        }).catch(function () { media[id] = ""; });
      })).then(function () {
        apply(m.C, media, m.pv || { doc: "-" }); decorate();
        if (m.vai) {
          var t = null;
          document.querySelectorAll("[data-pv-block],[data-pv-card],[data-pv-item]").forEach(function (x) {
            if ([x.getAttribute("data-pv-block"), x.getAttribute("data-pv-card"), x.getAttribute("data-pv-item")].indexOf(m.vai) !== -1) t = x;
          });
          if (t) { t.scrollIntoView({ block: "center" }); t.classList.add("pv-flash"); setTimeout(function () { t.classList.remove("pv-flash"); }, 1200); }
          if (t && m.scrivi) { var f = t.querySelector("[data-pv-edit]"); if (f) f.focus(); }
        }
      });
    });
    document.addEventListener("click", function (e) {
      var btn = e.target.closest(".pv-bar button");
      if (btn) {
        e.preventDefault(); e.stopPropagation();
        var host = btn.closest("[data-pv-item],[data-pv-block],[data-pv-card]");
        send({ act: btn.getAttribute("data-pv"), voce: host.getAttribute("data-pv-item"), blocco: host.getAttribute("data-pv-block"), scheda: host.getAttribute("data-pv-card") });
        return;
      }
      var nuovo = e.target.closest("[data-pv-nuovo]");
      if (nuovo) { e.preventDefault(); send({ act: "nuovo", lista: nuovo.getAttribute("data-pv-nuovo") }); return; }
      if (e.target.closest("[data-pv-edit]")) { e.preventDefault(); return; }
      var link = e.target.closest("a[href]");
      if (link && !e.target.closest(".lightbox")) e.preventDefault(); // in anteprima i link non portano via
    }, true);
    document.addEventListener("input", function (e) {
      var el = e.target.closest && e.target.closest("[data-pv-edit]");
      if (el) send({ act: "testo", chiave: el.getAttribute("data-pv-edit"), valore: el.textContent.replace(/\s+/g, " ").trim() });
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.isContentEditable) { e.preventDefault(); e.target.blur(); } });
    document.addEventListener("focusout", function (e) { if (e.target.isContentEditable) send({ act: "fine-testo" }); });
    window.parent.postMessage({ type: "plf-ready" }, to);
  }

  reveal();
  countdowns();
  var PREVIEW = /[?&]anteprima=1/.test(location.search) && window.parent !== window;
  if (PAGE === "scarica.html") download();
  else if (PREVIEW) previewMode();
  else if (PAGE !== "admin.html") { stats(); loadContent(); }
})();
