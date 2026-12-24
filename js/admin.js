/* Pro Loco Fabbrico — area riservata del sito
   Si entra con gli stessi account del gestionale del direttivo (progetto Firebase proloco-fabbrico). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = PLF.esc, attr = PLF.attr;
  var APP = $("#admin-app");
  var USER_DOMAIN = "utenti.proloco-fabbrico.firebaseapp.com";
  var SNAPSHOT = JSON.parse($("#plf-content").textContent);
  var SECTIONS = PLF.SECTIONS;

  if (!window.firebase || !window.PLF_FIREBASE) {
    APP.innerHTML = '<p class="box">Non riesco a caricare Firebase: controlla la connessione e ricarica la pagina.</p>';
    return;
  }
  firebase.initializeApp(window.PLF_FIREBASE);
  var auth = firebase.auth(), db = firebase.firestore();
  var FV = firebase.firestore.FieldValue;

  var me = null, C = {}, saved = {}, missing = [], dirty = {}, UPD = null, pending = [], mediaCache = {}, tab = "panoramica", sub = "prossimo";

  /* ------------------------------------------------ schema dei moduli */
  var SCHEMA = {
    prossimo: { label: "Prossimo evento", fields: [
      { n: "attivo", l: "Mostra sul sito", t: "bool", d: "Togli la spunta per nascondere la sezione quando non c’è un evento in arrivo." },
      { n: "titolo", l: "Titolo", t: "string", req: true },
      { n: "titolo_colorato", l: "Seconda parte del titolo (in azzurro)", t: "string" },
      { n: "etichetta", l: "Etichetta breve in alto", t: "string", d: "Ad esempio “Vigilia · 24/12”." },
      { n: "inizio", l: "Data e ora d’inizio", t: "datetime", d: "Serve al conto alla rovescia e a scrivere il giorno in automatico." },
      { n: "giorno", l: "Testo del giorno (facoltativo)", t: "string", d: "Lascia vuoto per scriverlo dalla data (es. “Giovedì 24 dicembre”)." },
      { n: "orario", l: "Testo dell’orario (facoltativo)", t: "string", d: "Lascia vuoto per “dalle” + l’ora d’inizio." },
      { n: "luogo", l: "Indirizzo", t: "string" },
      { n: "comune", l: "Comune", t: "string" },
      { n: "tipo", l: "Com’è (es. Festa al coperto)", t: "string" },
      { n: "locandina", l: "Locandina", t: "image" },
      { n: "descrizione_locandina", l: "Descrizione della locandina (per chi non vede le immagini)", t: "text" } ] },
    eventi: { label: "Calendario eventi", fields: [
      { n: "anno", l: "Anno del calendario", t: "string" },
      { n: "sottotitolo", l: "Frase accanto al titolo", t: "text" },
      { n: "eventi", l: "Eventi", t: "list", add: "Aggiungi evento", item: "titolo", fields: [
        { n: "mese", l: "Mese o data (es. Aprile, 25 aprile)", t: "string", req: true },
        { n: "titolo", l: "Nome dell’evento", t: "string", req: true },
        { n: "testo", l: "Descrizione breve", t: "text" },
        { n: "colore", l: "Colore della tessera", t: "select", o: ["bianco", "azzurro", "scuro", "grande"] },
        { n: "da_definire", l: "Data da definire", t: "bool" } ] } ] },
    articoli: { label: "Articoli e avvisi", fields: [
      { n: "articoli", l: "Articoli", t: "list", add: "Nuovo articolo", item: "titolo", top: true, fields: [
        { n: "data", l: "Data", t: "date", req: true },
        { n: "titolo", l: "Titolo", t: "string", req: true },
        { n: "categoria", l: "Categoria", t: "select", o: ["Avvisi ai soci", "Trasparenza", "Eventi", "Notizie"] },
        { n: "riassunto", l: "Riassunto", t: "text" },
        { n: "file", l: "PDF allegato (facoltativo)", t: "file" },
        { n: "link", l: "Link esterno (facoltativo, se non c’è il PDF)", t: "string" } ] } ] },
    lotteria: { label: "Lotteria di Idea Verde", fields: [
      { n: "anno", l: "Anno della prossima edizione (lascia vuoto finché non è decisa: il sito non mostra date)", t: "string" },
      { n: "inizio_vendita", l: "Inizio vendita biglietti (es. 10 marzo)", t: "string" },
      { n: "prezzo", l: "Prezzo del biglietto", t: "string" },
      { n: "estrazione", l: "Data e luogo dell’estrazione", t: "string" },
      { n: "numeri_estratti", l: "Numeri estratti", t: "lines", d: "Uno per riga, nell’ordine dei premi (1° premio per primo). Vuoto finché non c’è l’estrazione." },
      { n: "premi_anno", l: "Anno dei premi elencati", t: "string" },
      { n: "premi_nota", l: "Nota sopra l’elenco dei premi (facoltativa)", t: "string" },
      { n: "premi", l: "Premi", t: "list", add: "Aggiungi premio", item: "premio", fields: [
        { n: "premio", l: "Premio", t: "string" }, { n: "offerto_da", l: "Offerto da", t: "string" }, { n: "numero", l: "Numero estratto (facoltativo)", t: "string" } ] } ] },
    direttivo: { label: "Consiglio direttivo", fields: [
      { n: "cariche", l: "Cariche", t: "list", add: "Aggiungi carica", item: "nome", fields: [
        { n: "ruolo", l: "Ruolo", t: "string" }, { n: "nome", l: "Nome e cognome", t: "string" } ] },
      { n: "consiglieri", l: "Consiglieri", t: "lines", d: "Un nome per riga." },
      { n: "mandato", l: "Durata del mandato e prossime elezioni", t: "text" } ] },
    documenti: { label: "Documenti (Trasparenza)", fields: [
      { n: "documenti", l: "Documenti", t: "list", add: "Aggiungi documento", item: "titolo", fields: [
        { n: "titolo", l: "Titolo", t: "string" }, { n: "file", l: "PDF", t: "file" }, { n: "link", l: "Oppure link esterno", t: "string" } ] } ] },
    piazza: { label: "La Piazza", fields: [
      { n: "link", l: "Link al sito de La Piazza", t: "string" }, { n: "prossima_uscita", l: "Prossima uscita", t: "string" },
      { n: "ultimo_numero", l: "Ultimo numero uscito (es. N. 1 – Gennaio 2027)", t: "string" },
      { n: "copertina", l: "Copertina dell’ultimo numero", t: "image", d: "Finché non la carichi, il sito mostra una copertina vuota con il marchio del giornale." },
      { n: "testo", l: "Testo", t: "text" }, { n: "sezioni", l: "Sezioni del giornale", t: "lines", d: "Una per riga." } ] },
    associazione: { label: "Chi siamo", fields: [
      { n: "testo", l: "Presentazione", t: "text" }, { n: "nota", l: "Nota sotto il testo", t: "text" }, { n: "anno_fondazione", l: "Anno di fondazione", t: "string" } ] },
    sito: { label: "Impostazioni e contatti", fields: [
      { n: "hero_titolo", l: "Titolo della home", t: "string" }, { n: "hero_titolo_colorato", l: "Seconda parte del titolo (in azzurro)", t: "string" },
      { n: "hero_testo", l: "Testo sotto il titolo", t: "text" }, { n: "email", l: "Email", t: "string" }, { n: "sede", l: "Indirizzo della sede", t: "string" },
      { n: "telefono", l: "Telefono", t: "string" }, { n: "codice_fiscale", l: "Codice fiscale", t: "string" },
      { n: "quota", l: "Quota annuale (testo breve)", t: "string" }, { n: "instagram", l: "Link Instagram", t: "string" }, { n: "instagram_nome", l: "Nome Instagram (es. @prolocofabbrico)", t: "string" },
      { n: "facebook", l: "Link Facebook", t: "string" }, { n: "facebook_nome", l: "Nome pagina Facebook", t: "string" } ] },
  };
  // voce a parte nel menu di sinistra, ma i dati stanno nel documento "sito"
  SCHEMA.menu = { label: "Menu del sito", doc: "sito", fields: [
{ n: "menu", l: "Menu del sito: ordine e nomi delle pagine", t: "list", fixed: true, item: "nome",
        d: "Con le frecce ↑ ↓ cambi l’ordine del menu e delle schede della home; puoi rinominare ogni voce o nasconderla dal menu (la pagina resta raggiungibile).",
        fields: [{ n: "nome", l: "Nome nel menu", t: "string", req: true }, { n: "mostra", l: "Mostra nel menu", t: "bool" }] } ] };
  // home page: sezioni e schede (dati nel documento "sito")
  SCHEMA.home = { label: "Home page", doc: "sito", fields: [
    { n: "home_blocchi", l: "Sezioni della home, in ordine", t: "list", fixed: true, item: "nome",
      d: "Sotto la parte iniziale con il logo. Con le frecce ↑ ↓ cambi l’ordine; togli la spunta per nascondere una sezione.",
      fields: [{ n: "mostra", l: "Mostra in home", t: "bool" }] },
    { n: "home_foto_titolo", l: "Foto degli ultimi eventi: titolo", t: "string", ph: "Com’è andata." },
    { n: "home_foto_testo", l: "Foto degli ultimi eventi: testo", t: "text", ph: "Una selezione di foto per ogni evento. Le apri, le sfogli con le frecce e le scarichi." },
    { n: "home_foto_album", l: "Quanti album mostrare (i più recenti)", t: "select", o: ["1", "2", "3", "4", "6"] },
    { n: "home_schede_titolo", l: "Schede delle pagine: titolo della sezione", t: "string", ph: "Tutto il resto." },
    { n: "home_schede", l: "Schede delle pagine", t: "list", fixed: true, item: "nome",
      d: "Ordine con le frecce, spunta per mostrarla. I testi lasciati vuoti si compilano da soli (es. numero di eventi o di premi).",
      fields: [{ n: "mostra", l: "Mostra in home", t: "bool" },
        { n: "colore", l: "Colore e misura", t: "select", o: Object.keys(PLF.COLORI) },
        { n: "etichetta", l: "Scritta piccola in alto", t: "string", ph: "automatica" },
        { n: "titolo", l: "Titolo", t: "string", ph: "automatico" },
        { n: "testo", l: "Testo", t: "text", ph: "automatico" },
        { n: "link", l: "Scritta del collegamento", t: "string", ph: "automatica" }] }] };
  // foto degli eventi: i dati (foto nascoste e foto nuove da importare) stanno nel documento "eventi"
  SCHEMA.foto = { label: "Foto degli eventi", doc: "eventi", fields: [{ n: "foto_admin", l: "Foto degli eventi", t: "fotoeventi" }] };
  var ORDER = ["home", "prossimo", "eventi", "foto", "articoli", "lotteria", "direttivo", "documenti", "piazza", "associazione", "menu", "sito"];
  function docOf(k) { return (SCHEMA[k] && SCHEMA[k].doc) || k; }

  /* ------------------------------------------------ utilità */
  function toast(msg, bad) {
    var el = $("#toast") || (function () { var d = document.createElement("div"); d.id = "toast"; d.setAttribute("role", "status"); document.body.appendChild(d); return d; })();
    el.textContent = msg; el.className = "show" + (bad ? " bad" : "");
    clearTimeout(el._t); el._t = setTimeout(function () { el.className = ""; }, 3600);
  }
  function clone(x) { return JSON.parse(JSON.stringify(x == null ? null : x)); }
  function fmtTs(ts) {
    var d = ts && ts.toDate ? ts.toDate() : null;
    return d ? d.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  }
  function dayKey(d) { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(d); }
  function csv(rows) {
    return "﻿" + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? "" : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(";"); }).join("\r\n");
  }
  function download(name, text, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type || "text/csv;charset=utf-8" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  function normUser(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim().replace(/\s+/g, ".").replace(/[^a-z0-9._-]/g, "").replace(/\.{2,}/g, ".").replace(/^\.|\.$/g, "");
  }

  /* ------------------------------------------------ accesso */
  function showLogin(err) {
    APP.innerHTML = '<form class="login card" id="login">\n<h2>Entra nell’area riservata</h2>\n<p class="muted">Usa il tuo nome utente (o email) e la password del gestionale della Pro Loco.</p>\n' +
      '<div class="field full"><label for="lu">Nome utente o email</label><input id="lu" autocomplete="username" required></div>\n' +
      '<div class="field full"><label for="lp">Password</label><input id="lp" type="password" autocomplete="current-password" required></div>\n' +
      '<p class="err" id="lerr" role="alert">' + esc(err || "") + '</p>\n<button class="btn btn-navy" type="submit">Entra</button>\n</form>';
    $("#login").addEventListener("submit", function (e) {
      e.preventDefault();
      var chi = $("#lu").value.trim(), pw = $("#lp").value, b = $("#login button");
      if (!chi || !pw) { $("#lerr").textContent = "Scrivi nome utente e password."; return; }
      b.disabled = true; b.textContent = "Accesso…"; $("#lerr").textContent = "";
      emailOf(chi).then(function (email) { return auth.signInWithEmailAndPassword(email, pw); }).catch(function (ex) {
        b.disabled = false; b.textContent = "Entra";
        var c = ex && ex.code || "";
        $("#lerr").textContent = c === "auth/network-request-failed" ? "Connessione assente: riprova quando sei online."
          : c === "auth/too-many-requests" ? "Troppi tentativi: aspetta qualche minuto." : "Nome utente o password non validi.";
      });
    });
    setTimeout(function () { var u = $("#lu"); if (u) u.focus(); }, 0);
  }
  function emailOf(v) {
    v = String(v || "").trim();
    if (v.indexOf("@") !== -1) return Promise.resolve(v.toLowerCase());
    var u = normUser(v);
    return db.collection("accessi").doc(u).get().then(function (d) { return d.exists && d.data().email ? d.data().email : u + "@" + USER_DOMAIN; })
      .catch(function () { return u + "@" + USER_DOMAIN; });
  }

  auth.onAuthStateChanged(function (user) {
    if (!user) { me = null; showLogin(); return; }
    db.collection("utenti").doc(user.uid).get().then(function (d) {
      var p = d.exists ? d.data() : null;
      if (!p || p.attivo === false) {
        auth.signOut();
        showLogin(p ? "Questo account è stato disattivato." : "Questo account non fa parte del direttivo della Pro Loco.");
        return;
      }
      me = { uid: user.uid, nome: p.nome || user.email, admin: p.ruolo === "admin" };
      return loadContent().then(function () { route(); });
    }).catch(function (e) {
      APP.innerHTML = '<p class="box">Non riesco a leggere il database (' + esc(e.message || e) + '). Probabilmente vanno pubblicate le regole di Firebase del sito: trovi le istruzioni nel README del repository.</p>';
    });
  });

  function loadContent() {
    var upd = fetch("content/aggiornamenti.json?v=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    return Promise.all([db.collection("sito_contenuti").get(), upd]).then(function (res) {
      var have = {}, applied = {};
      res[0].forEach(function (d) { var x = d.data(); applied[d.id] = x._proposta; delete x._aggiornato; delete x._da; delete x._proposta; have[d.id] = x; });
      missing = SECTIONS.filter(function (k) { return !have[k]; });
      SECTIONS.forEach(function (k) { C[k] = clone(have[k] || SNAPSHOT[k] || {}); });
      C.sito.menu = clone(PLF.menuItems(C)); // sempre tutte le pagine, nell'ordine salvato
      C.sito.home_blocchi = clone(PLF.homeBlocks(C));
      C.sito.home_schede = clone(PLF.homeCards(C));
      if (!C.sito.home_foto_album) C.sito.home_foto_album = "3";
      UPD = res[1] && res[1].id && res[1].campi ? res[1] : null;
      pending = UPD ? Object.keys(UPD.campi).filter(function (k) { return SECTIONS.indexOf(k) !== -1 && applied[k] !== UPD.id; }) : [];
      pending.forEach(function (k) {
        Object.keys(UPD.campi[k]).forEach(function (f) { if (UPD.campi[k][f] === null) delete C[k][f]; else C[k][f] = clone(UPD.campi[k][f]); });
      });
      SECTIONS.forEach(function (k) { saved[k] = JSON.stringify(C[k]); });
    });
  }
  function stamp(k) {
    var x = { _aggiornato: FV.serverTimestamp(), _da: me.nome };
    if (UPD && pending.indexOf(k) !== -1) x._proposta = UPD.id;
    return x;
  }
  function applyUpdates() {
    var batch = db.batch(), todo = pending.concat(missing.filter(function (k) { return pending.indexOf(k) === -1; }));
    todo.forEach(function (k) { batch.set(db.collection("sito_contenuti").doc(k), Object.assign(clone(C[k]), stamp(k))); });
    var b = $("#apply-upd"); if (b) { b.disabled = true; b.textContent = "Applico…"; }
    return batch.commit().then(function () { pending = []; missing = []; toast("Aggiornamenti applicati: il sito si aggiorna subito."); shell(); })
      .catch(function (e) { if (b) { b.disabled = false; b.textContent = "Applica al sito"; } toast("Non applicati: " + e.message, true); });
  }

  /* ------------------------------------------------ struttura */
  var TABS = [["panoramica", "Panoramica"], ["contenuti", "Contenuti"], ["statistiche", "Statistiche"], ["iscrizioni", "Iscrizioni"], ["newsletter", "Newsletter"]];
  function route() {
    var h = (location.hash || "").replace("#", "").split("/");
    if (TABS.some(function (x) { return x[0] === h[0]; })) tab = h[0];
    if (h[1] && SCHEMA[h[1]]) sub = h[1];
    shell();
  }
  window.addEventListener("hashchange", function () { if (me) route(); });
  window.addEventListener("beforeunload", function (e) { if (Object.keys(dirty).some(function (k) { return dirty[k]; })) { e.preventDefault(); e.returnValue = ""; } });

  function shell() {
    APP.innerHTML = '<div class="admin-bar"><span>Ciao <strong>' + esc(me.nome) + '</strong></span><button class="link-btn" id="logout" type="button">Esci</button></div>\n' +
      (pending.length ? '<div class="banner"><p><strong>Aggiornamenti pronti da applicare</strong> (' + esc(UPD.data || UPD.id) + "):</p><ul>" +
        (UPD.voci || []).map(function (v) { return "<li>" + esc(v) + "</li>"; }).join("") + '</ul><p class="muted">Li vedi già nelle sezioni dei contenuti. Premi il pulsante per pubblicarli sul sito.</p>' +
        '<button class="btn btn-navy" id="apply-upd" type="button">Applica al sito</button></div>' : "") +
      (missing.length && !pending.length ? '<div class="banner"><p><strong>Primo avvio:</strong> i contenuti del sito non sono ancora nel database. Pubblicali una volta per poterli modificare da qui.</p><button class="btn btn-navy" id="seed" type="button">Pubblica i contenuti attuali</button></div>' : "") +
      '<nav class="admin-tabs" aria-label="Sezioni">' + TABS.map(function (x) { return '<a href="#' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : "") + ">" + x[1] + "</a>"; }).join("") + "</nav>\n" +
      '<div id="view"></div>';
    $("#logout").addEventListener("click", function () { auth.signOut(); });
    if ($("#seed")) $("#seed").addEventListener("click", seedAll);
    if ($("#apply-upd")) $("#apply-upd").addEventListener("click", applyUpdates);
    ({ panoramica: viewHome, contenuti: viewContent, statistiche: viewStats, iscrizioni: viewSignups, newsletter: viewNewsletter })[tab]();
  }

  function seedAll() {
    var batch = db.batch();
    missing.forEach(function (k) { batch.set(db.collection("sito_contenuti").doc(k), Object.assign(clone(C[k]), { _aggiornato: FV.serverTimestamp(), _da: me.nome })); });
    return batch.commit().then(function () { missing = []; toast("Contenuti pubblicati sul database: ora si modificano da qui."); shell(); })
      .catch(function (e) { toast("Non pubblicati: " + (e.code === "permission-denied" ? "mancano le regole di Firebase del sito." : e.message), true); });
  }

  /* ------------------------------------------------ panoramica */
  function viewHome() {
    var v = $("#view"), N = C.prossimo || {}, st = PLF.parseStart(N.inizio);
    var days = st ? Math.ceil((new Date(st.iso) - Date.now()) / 86400000) : null;
    var todo = PLF.placeholders(C);
    var noStats = false; try { noStats = !!localStorage.getItem("plf_no_stats"); } catch (e) {}
    v.innerHTML = '<div class="stats admin-stats">' +
      '<div class="stat"><strong>' + (N.attivo && days !== null && days >= 0 ? days : "–") + '</strong><span>giorni a ' + esc(N.attivo ? N.titolo : "nessun evento") + "</span></div>" +
      '<div class="stat"><strong id="k-today">–</strong><span>visite oggi</span></div>' +
      '<div class="stat"><strong id="k-week">–</strong><span>visite negli ultimi 7 giorni</span></div>' +
      '<div class="stat"><strong id="k-new">–</strong><span>iscrizioni da vedere</span></div></div>' +
      '<h2 class="title">Cosa vuoi fare?</h2><div class="tools">' +
      tool("#contenuti/prossimo", "Cambiare il prossimo evento", "Titolo, data, luogo e locandina: il sito si aggiorna subito.") +
      tool("#contenuti/articoli", "Pubblicare un articolo o un avviso", "Con un PDF allegato o un link.") +
      tool("#contenuti/lotteria", "Lotteria: premi e numeri estratti", "I numeri compaiono subito nella pagina della lotteria.") +
      tool("#iscrizioni", "Vedere le richieste di tesseramento", "Approvale, stampale o esportale.") +
      tool("index.html", "Aprire il sito pubblico", "Per controllare come appare.") + "</div>" +
      '<h2 class="title">Da completare</h2><p class="muted">Testi ancora tra parentesi quadre: sul sito compaiono così finché non vengono sostituiti.</p>' +
      '<ul class="todo">' + (todo.length ? todo.map(function (x) { return '<li><a href="#contenuti/' + x.sezione + '"><span class="pill">' + esc(SCHEMA[x.sezione].label) + "</span> " + esc(x.testo) + "</a></li>"; }).join("") : "<li>Tutto completato.</li>") + "</ul>" +
      '<h2 class="title">Questo dispositivo</h2><label class="check"><input type="checkbox" id="nostats"' + (noStats ? " checked" : "") + "><span>Non contare le visite fatte da questo dispositivo (per non falsare le statistiche mentre controlli il sito)</span></label>";
    $("#nostats").addEventListener("change", function (e) {
      try { if (e.target.checked) localStorage.setItem("plf_no_stats", "1"); else localStorage.removeItem("plf_no_stats"); } catch (x) {}
      toast(e.target.checked ? "Le tue visite non verranno contate." : "Le tue visite verranno contate.");
    });
    loadStats(7).then(function (days) {
      var today = days[days.length - 1];
      $("#k-today").textContent = today ? today.pv : 0;
      $("#k-week").textContent = days.reduce(function (s, d) { return s + d.pv; }, 0);
    }).catch(function () {});
    db.collection("sito_iscrizioni").where("stato", "==", "nuova").get().then(function (s) { $("#k-new").textContent = s.size; }).catch(function () {});
  }
  function tool(href, title, text) {
    return '<a class="tool" href="' + href + '"><span class="tool-ico">' + PLF.icons.arrow + "</span><span><strong>" + esc(title) + "</strong><small>" + esc(text) + "</small></span></a>";
  }

  /* ------------------------------------------------ contenuti */
  function viewContent() {
    var v = $("#view");
    v.innerHTML = '<div class="editor">\n<nav class="side" aria-label="Sezioni del sito">' + ORDER.map(function (k) {
      return '<a href="#contenuti/' + k + '"' + (k === sub ? ' aria-current="page"' : "") + ">" + esc(SCHEMA[k].label) + (dirty[docOf(k)] ? ' <span class="dot" title="Modifiche non salvate"></span>' : "") + "</a>";
    }).join("") + '</nav>\n<form class="edit-form" id="ef" novalidate></form>\n</div>';
    drawForm();
  }

  /* ------------------------------------------------ anteprima: la pagina del sito con le modifiche non ancora salvate */
  var PV_PAGE = { home: "index.html", prossimo: "index.html", eventi: "eventi.html", foto: "foto-eventi.html", articoli: "archivio.html", lotteria: "lotteria.html",
    direttivo: "chi-siamo.html", documenti: "trasparenza.html", piazza: "la-piazza.html", associazione: "chi-siamo.html", menu: "index.html", sito: "index.html" };
  var view = { home: "anteprima" }, device = "pc";
  function seg(attrName, opts, cur) {
    return '<span class="seg" role="group">' + opts.map(function (o) { return '<button type="button" ' + attrName + '="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + o[1] + "</button>"; }).join("") + "</span>";
  }
  function previewHtml() {
    var help = sub === "home" ? "Passa sopra a una parte per spostarla o nasconderla; clicca su un titolo o su un testo e scrivi. Un testo cancellato torna quello automatico. Sul sito va solo quando premi «Salva e pubblica»."
      : sub === "foto" ? "Così si vedono le foto sul sito. Per aggiungerle o nasconderle torna su «Modulo»."
      : "Clicca su un testo con il bordo tratteggiato e scrivi. Passando sopra a una voce (un evento, un premio, un documento…) la sposti, la elimini o con «Modifica» apri tutti i suoi campi: date, immagini, colori. Sul sito va solo quando premi «Salva e pubblica».";
    return '<div class="pv-tools"><p class="muted small">' + help + "</p>" + seg("data-device", [["pc", "Computer"], ["tel", "Telefono"]], device) + "</div>" +
      '<div class="pv-frame' + (device === "tel" ? " tel" : "") + '"><iframe id="pv" title="Anteprima della pagina" src="' + PV_PAGE[sub] + '?anteprima=1"></iframe></div>';
  }
  function fitPreview() {
    var fr = $("#pv"), box = fr && fr.parentNode;
    if (!fr) return;
    if (device === "tel") { fr.style.width = ""; fr.style.height = ""; fr.style.transform = ""; return; }
    var k = Math.min(1, box.clientWidth / 1280);
    fr.style.width = "1280px"; fr.style.height = Math.round(box.clientHeight / k) + "px"; fr.style.transform = "scale(" + k + ")";
  }
  window.addEventListener("resize", fitPreview);
  function sendPreview(vai, scrivi) {
    var fr = $("#pv");
    if (!fr || !fr.contentWindow) return;
    var data = clone(C); data.storia = SNAPSHOT.storia || {};
    fr.contentWindow.postMessage({ type: "plf-preview", C: data, vai: vai || "", scrivi: !!scrivi, scala: device === "tel" ? 1 : Math.min(1, fr.parentNode.clientWidth / 1280), pv: { doc: docOf(sub), home: sub === "home" } }, location.origin);
  }
  window.addEventListener("message", function (e) {
    var fr = $("#pv");
    if (!fr || e.source !== fr.contentWindow || e.origin !== location.origin) return;
    var m = e.data || {};
    if (m.type === "plf-ready") sendPreview();
    else if (m.type === "plf-act") pvAct(m);
  });
  function pvAct(m) {
    var S = C.sito, L, i, x;
    var doc = docOf(sub);
    if (m.act === "testo") {
      var k = String(m.chiave || ""), v = String(m.valore || "").slice(0, 2000), w = writable(k);
      if (!w) return;
      if (w.line) { var lines = get(w.base) || []; lines[w.ix] = v; set(w.base, lines); } else set(k, v);
      return;
    }
    if (m.act === "fine-testo") {
      // le righe svuotate (es. un consigliere cancellato) spariscono dalla lista
      Object.keys(SCHEMA).filter(function (k) { return docOf(k) === doc; }).reduce(function (a, k) { return a.concat(SCHEMA[k].fields); }, []).forEach(function (fd) { if (fd.t === "lines" && Array.isArray(C[doc][fd.n])) C[doc][fd.n] = C[doc][fd.n].filter(function (r) { return String(r).trim(); }); });
      sendPreview(); return;
    }
    if (m.act === "nuovo" || m.voce) return pvList(m);
    if (m.blocco) { L = S.home_blocchi; i = L.map(function (b) { return b.k; }).indexOf(m.blocco); }
    else if (m.scheda) { L = S.home_schede; i = L.map(function (c) { return c.pagina; }).indexOf(m.scheda); }
    if (!L || i < 0) return;
    x = L[i];
    if (m.act === "su" || m.act === "giu") {
      var to = i + (m.act === "su" ? -1 : 1);
      if (to < 0 || to >= L.length) return;
      L[i] = L[to]; L[to] = x;
    } else if (m.act === "mostra") x.mostra = x.mostra === false;
    else if (m.act === "colore") { var cs = Object.keys(PLF.COLORI); x.colore = cs[(cs.indexOf(x.colore) + 1) % cs.length]; }
    else if (m.act === "modifica") {
      if (m.blocco === "prossimo") { location.hash = "#contenuti/prossimo"; return; }
      view.home = "modulo"; drawForm();
      var el = $('[data-path="sito.' + (m.blocco === "foto" ? "home_foto_titolo" : "home_schede_titolo") + '"]');
      if (el) { el.scrollIntoView({ block: "center" }); el.focus(); }
      return;
    }
    markDirty("sito"); sendPreview(m.blocco || m.scheda);
  }

  /* il testo scritto nell'anteprima va solo in un campo di testo della sezione aperta */
  function writable(path) {
    var parts = path.split("."), doc = docOf(sub);
    if (parts[0] !== doc || parts.some(function (x) { return !/^[a-z0-9_]+$/.test(x); })) return null;
    var fields = Object.keys(SCHEMA).filter(function (k) { return docOf(k) === doc; }).reduce(function (a, k) { return a.concat(SCHEMA[k].fields); }, []), fd = null;
    for (var i = 1; i < parts.length; i++) {
      if (/^\d+$/.test(parts[i])) {
        if (fd && fd.t === "lines" && i === parts.length - 1) return { line: true, base: parts.slice(0, i).join("."), ix: +parts[i] };
        if (!fd || fd.t !== "list") return null;
        continue;
      }
      fd = fields.filter(function (x) { return x.n === parts[i]; })[0];
      if (!fd) return null;
      fields = fd.fields || [];
    }
    return fd && (!fd.t || fd.t === "string" || fd.t === "text") ? { line: false } : null;
  }
  /* voci delle liste nell'anteprima: sposta, elimina, aggiungi, apri nel modulo */
  function pvList(m) {
    var path = String(m.voce || m.lista || ""), base = m.voce ? path.slice(0, path.lastIndexOf(".")) : path, ix = m.voce ? +path.slice(path.lastIndexOf(".") + 1) : -1;
    var fd = listSchema(base), L = get(base);
    if (!fd || fd.t !== "list" || base.split(".")[0] !== docOf(sub) || !Array.isArray(L)) return;
    if (m.act === "nuovo") {
      var item = {};
      fd.fields.forEach(function (sf) { item[sf.n] = sf.t === "bool" ? false : sf.t === "select" ? sf.o[0] : sf.t === "date" ? dayKey(new Date()) : ""; });
      if (fd.top) L.unshift(item); else L.push(item);
      set(base, L); sendPreview(base + "." + (fd.top ? 0 : L.length - 1), true); return;
    }
    if (ix < 0 || ix >= L.length) return;
    if (m.act === "su" || m.act === "giu") {
      var to = ix + (m.act === "su" ? -1 : 1);
      if (to < 0 || to >= L.length) return;
      var tmp = L[ix]; L[ix] = L[to]; L[to] = tmp; set(base, L); sendPreview(base + "." + to); return;
    }
    if (m.act === "via") {
      if (!confirm("Eliminare «" + (L[ix][fd.item] || "questa voce") + "»? Sul sito sparisce quando premi «Salva e pubblica».")) return;
      L.splice(ix, 1); set(base, L); sendPreview(); return;
    }
    if (m.act === "modifica") {
      view[sub] = "modulo"; drawForm();
      var el = $('[data-path^="' + path + '."]');
      if (el) { var d = el.closest("details"); if (d) d.open = true; el.scrollIntoView({ block: "center" }); el.focus(); }
    }
  }

  function drawForm() {
    var f = $("#ef"), S = SCHEMA[sub], doc = docOf(sub), data = C[doc], pv = view[sub] === "anteprima" && PV_PAGE[sub];
    f.innerHTML = '<div class="edit-head"><h2>' + esc(S.label) + "</h2>" + (PV_PAGE[sub] ? seg("data-view", [["modulo", "Modulo"], ["anteprima", "Anteprima"]], pv ? "anteprima" : "modulo") : "") +
      '<div class="edit-actions"><button class="btn btn-outline" type="button" id="undo">Annulla modifiche</button>' +
      '<button class="btn btn-navy" type="submit">Salva e pubblica</button></div></div>' + (pv ? previewHtml() : S.fields.map(function (fd) { return fieldHtml(fd, data, doc + "." + fd.n); }).join(""));
    f.classList.toggle("pv-on", !!pv);
    f.onsubmit = function (e) { e.preventDefault(); save(doc); };
    $("#undo").onclick = function () { C[doc] = JSON.parse(saved[doc]); dirty[doc] = false; viewContent(); };
    var top = function () { var y = f.getBoundingClientRect().top + window.scrollY - 90; if (window.scrollY > y || f.getBoundingClientRect().top > window.innerHeight * .4) window.scrollTo(0, y); };
    $$("[data-view]", f).forEach(function (b) { b.onclick = function () { view[sub] = b.getAttribute("data-view"); drawForm(); top(); }; });
    $$("[data-device]", f).forEach(function (b) { b.onclick = function () { device = b.getAttribute("data-device"); drawForm(); top(); }; });
    if (pv) { fitPreview(); return; }
    hydrateMedia(f);
    var fa = $("[data-fotoeventi]", f);
    if (fa) fotoAdmin(fa);
  }

  /* ------------------------------------------------ foto degli eventi
     Le foto pubblicate stanno nell'archivio su GitHub (archivio-storico/dati/eventi.json).
     Nascondere: la foto sparisce subito dal sito (elenco foto_nascoste).
     Aggiungere: le foto ridotte finiscono nel database; GitHub le importa nell'archivio entro un'ora. */
  var archEventi = null, faAlbum = "", faEvento = "", faAnno = String(new Date().getFullYear());
  function loadArchEventi(force) {
    if (archEventi && !force) return Promise.resolve(archEventi);
    return fetch(PLF.ARCH + "dati/eventi.json?t=" + Date.now()).then(function (r) { return r.ok ? r.json() : { categorie: [], foto: [] }; })
      .catch(function () { return { categorie: [], foto: [] }; }).then(function (d) { archEventi = d; return d; });
  }
  function fotoAdmin(box) {
    loadArchEventi().then(function (A) {
      // le foto già importate da GitHub escono dall'elenco "da pubblicare" e dal database
      var done = {}; (A.foto || []).forEach(function (f) { if (f.media) done[f.media] = 1; });
      var nuove = Array.isArray(C.eventi.foto_nuove) ? C.eventi.foto_nuove : [];
      var rest = nuove.filter(function (x) { return !done[String(x.media).replace(/^media:/, "")]; });
      if (rest.length !== nuove.length) {
        nuove.filter(function (x) { return done[String(x.media).replace(/^media:/, "")]; }).forEach(function (x) { db.collection("sito_media").doc(String(x.media).replace(/^media:/, "")).delete().catch(function () {}); });
        C.eventi.foto_nuove = rest;
        var sv = JSON.parse(saved.eventi); sv.foto_nuove = rest; saved.eventi = JSON.stringify(sv); markDirty("eventi");
        db.collection("sito_contenuti").doc("eventi").update({ foto_nuove: rest }).catch(function () {});
      }
      drawFotoAdmin(box, A);
    });
  }
  function albumName(A, k) {
    var c = (A.categorie || []).filter(function (x) { return x.k === k; })[0]; if (!c) return k;
    var p = (A.categorie || []).filter(function (x) { return x.k === c.padre; })[0];
    return (p ? p.nome + " · " : "") + c.nome;
  }
  function drawFotoAdmin(box, A) {
    var hid = {}; (C.eventi.foto_nascoste || []).forEach(function (id) { hid[id] = 1; });
    var albums = (A.categorie || []).filter(function (c) { return c.padre; }).sort(function (x, y) { return String(y.data || "").localeCompare(String(x.data || "")); });
    var nuove = C.eventi.foto_nuove || [];
    box.innerHTML =
      '<section class="fa-sec"><h3>Aggiungi foto</h3>' +
      '<p class="muted">Scegli l’album e carica una selezione di foto (meglio 15–40 per evento, non tutte). Le foto vengono ridotte prima di caricarle. Dopo <b>Salva e pubblica</b> compaiono sul sito entro un’ora.</p>' +
      '<div class="fa-row"><label>Album<select data-fa-album><option value="">+ Nuovo album</option>' +
      albums.map(function (c) { return '<option value="' + attr(c.k) + '"' + (c.k === faAlbum ? " selected" : "") + ">" + esc(albumName(A, c.k)) + "</option>"; }).join("") + "</select></label>" +
      '<label' + (faAlbum ? " hidden" : "") + ' data-fa-new>Evento<input data-fa-evento placeholder="es. Vigilia di Natale" value="' + attr(faEvento) + '"></label>' +
      '<label' + (faAlbum ? " hidden" : "") + ' data-fa-new>Anno<input data-fa-anno inputmode="numeric" value="' + attr(faAnno) + '"></label></div>' +
      '<label class="btn btn-navy fa-pick">Scegli le foto<input type="file" accept="image/*" multiple hidden data-fa-files></label> <span class="muted" data-fa-status></span>' +
      (nuove.length ? '<h4>Da pubblicare (' + nuove.length + ")</h4><div class=\"fa-new\">" + nuove.map(function (x, i) {
        return '<div class="fa-card"><div class="thumb" data-fa-thumb="' + attr(x.media) + '"></div><small>' + esc(x.album ? albumName(A, x.album) : x.evento + " · " + x.anno) + "</small>" +
          '<input placeholder="Didascalia (facoltativa)" value="' + attr(x.didascalia || "") + '" data-path="eventi.foto_nuove.' + i + '.didascalia">' +
          '<button type="button" class="link-btn" data-fa-del="' + i + '">Togli</button></div>';
      }).join("") + "</div>" : "") + "</section>" +
      '<section class="fa-sec"><h3>Foto pubblicate</h3><p class="muted">Tocca una foto per nasconderla dal sito (o per rimetterla). Poi premi <b>Salva e pubblica</b>.</p>' +
      albums.map(function (c) {
        var fs = (A.foto || []).filter(function (f) { return f.c === c.k; });
        var vis = fs.filter(function (f) { return !hid[f.id]; }).length;
        return "<h4>" + esc(albumName(A, c.k)) + " <small>" + vis + " visibili su " + fs.length + '</small></h4><div class="fa-grid">' + fs.map(function (f) {
          return '<button type="button" class="fa-ph' + (hid[f.id] ? " off" : "") + '" data-fa-toggle="' + attr(f.id) + '" title="' + attr(f.t || "") + '"><img src="' + PLF.ARCH + "eventi/mini/" + attr(f.id) + '.jpg" alt="" loading="lazy"><span>' + (hid[f.id] ? "Nascosta" : "") + "</span></button>";
        }).join("") + "</div>";
      }).join("") + "</section>";
    $$("[data-fa-thumb]", box).forEach(function (th) { mediaSrc(th.getAttribute("data-fa-thumb")).then(function (src) { th.innerHTML = src ? '<img src="' + attr(src) + '" alt="">' : ""; }); });
    $("[data-fa-album]", box).onchange = function (e) { faAlbum = e.target.value; $$("[data-fa-new]", box).forEach(function (l) { l.hidden = !!faAlbum; }); };
    $("[data-fa-evento]", box).oninput = function (e) { faEvento = e.target.value; };
    $("[data-fa-anno]", box).oninput = function (e) { faAnno = e.target.value; };
    box.onclick = function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var id = b.getAttribute("data-fa-toggle");
      if (id) {
        var list = (C.eventi.foto_nascoste || []).slice(), i = list.indexOf(id);
        if (i === -1) list.push(id); else list.splice(i, 1);
        set("eventi.foto_nascoste", list);
        b.classList.toggle("off", i === -1); $("span", b).textContent = i === -1 ? "Nascosta" : "";
        return;
      }
      var del = b.getAttribute("data-fa-del");
      if (del != null) {
        var arrN = (C.eventi.foto_nuove || []).slice(), it = arrN.splice(+del, 1)[0];
        if (it) db.collection("sito_media").doc(String(it.media).replace(/^media:/, "")).delete().catch(function () {});
        set("eventi.foto_nuove", arrN); drawFotoAdmin(box, A);
      }
    };
    $("[data-fa-files]", box).onchange = function (e) {
      var files = Array.prototype.slice.call(e.target.files || []);
      if (!files.length) return;
      if (!faAlbum && (!faEvento.trim() || !/^\d{4}$/.test(faAnno.trim()))) { toast("Scrivi il nome dell’evento e l’anno (es. 2026) per il nuovo album.", true); return; }
      var st = $("[data-fa-status]", box), n = 0;
      files.reduce(function (p, file) {
        return p.then(function () {
          st.textContent = "Carico " + (++n) + " di " + files.length + "…";
          return shrink(file).then(function (data) {
            var ref = db.collection("sito_media").doc();
            return ref.set({ data: data, nome: file.name, tipo: "image/jpeg", ts: FV.serverTimestamp(), da: me.nome }).then(function () {
              mediaCache[ref.id] = data;
              var list = (C.eventi.foto_nuove || []).slice();
              list.push({ album: faAlbum, evento: faAlbum ? "" : faEvento.trim(), anno: faAlbum ? "" : faAnno.trim(), media: "media:" + ref.id, didascalia: "" });
              set("eventi.foto_nuove", list);
            });
          }).catch(function (er) { toast(file.name + ": " + (er.code === "permission-denied" ? "mancano le regole di Firebase." : er.message), true); });
        });
      }, Promise.resolve()).then(function () { toast("Foto caricate: ora premi Salva e pubblica."); drawFotoAdmin(box, A); });
    };
  }

  function get(path) {
    var p = path.split("."), o = C;
    for (var i = 0; i < p.length; i++) { if (o == null) return undefined; o = o[p[i]]; }
    return o;
  }
  function set(path, value) {
    var p = path.split("."), o = C;
    for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null) o[p[i]] = /^\d+$/.test(p[i + 1]) ? [] : {}; o = o[p[i]]; }
    o[p[p.length - 1]] = value;
    markDirty(p[0]);
  }
  function markDirty(sec) {
    dirty[sec] = JSON.stringify(C[sec]) !== saved[sec];
    var a = $('.side a[href="#contenuti/' + sec + '"]');
    if (a) { var dot = $(".dot", a); if (dirty[sec] && !dot) a.insertAdjacentHTML("beforeend", ' <span class="dot" title="Modifiche non salvate"></span>'); if (!dirty[sec] && dot) dot.remove(); }
  }

  function fieldHtml(fd, data, path) {
    var v = get(path), id = "f-" + path.replace(/\./g, "-");
    var help = fd.d ? '<small class="help">' + esc(fd.d) + "</small>" : "";
    var lab = '<label for="' + id + '">' + esc(fd.l) + (fd.req ? ' <span class="req">*</span>' : "") + "</label>";
    switch (fd.t) {
      case "bool":
        return '<div class="ef-field"><label class="switch"><input type="checkbox" id="' + id + '" data-path="' + path + '" data-type="bool"' + (v ? " checked" : "") + "><span>" + esc(fd.l) + "</span></label>" + help + "</div>";
      case "text":
        return '<div class="ef-field">' + lab + '<textarea id="' + id + '" rows="3"' + (fd.ph ? ' placeholder="' + attr(fd.ph) + '"' : "") + ' data-path="' + path + '">' + esc(v || "") + "</textarea>" + help + "</div>";
      case "lines":
        return '<div class="ef-field">' + lab + '<textarea id="' + id + '" rows="5" data-path="' + path + '" data-type="lines">' + esc((Array.isArray(v) ? v : []).join("\n")) + "</textarea>" + help + "</div>";
      case "select":
        return '<div class="ef-field">' + lab + '<select id="' + id + '" data-path="' + path + '">' + fd.o.map(function (o) { return "<option" + (o === v ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>" + help + "</div>";
      case "date":
      case "datetime":
        var val = String(v || "").slice(0, fd.t === "date" ? 10 : 16);
        return '<div class="ef-field">' + lab + '<input id="' + id + '" type="' + (fd.t === "date" ? "date" : "datetime-local") + '" value="' + attr(val) + '" data-path="' + path + '">' + help + "</div>";
      case "image":
      case "file":
        return '<div class="ef-field media-field" data-media-field="' + path + '" data-kind="' + fd.t + '">' + "<span class=\"lab\">" + esc(fd.l) + "</span>" +
          '<div class="media-box">' + (fd.t === "image" ? '<div class="thumb" data-thumb></div>' : '<div class="file-name" data-fname>' + (v ? esc(String(v).replace(/^media:/, "PDF caricato · ")) : "Nessun file") + "</div>") +
          '<div class="media-btns"><label class="btn btn-outline">' + (fd.t === "image" ? "Carica immagine" : "Carica PDF") +
          '<input type="file" accept="' + (fd.t === "image" ? "image/*" : "application/pdf") + '" hidden></label>' +
          (v ? '<button class="link-btn" type="button" data-clear>Togli</button>' : "") + "</div></div>" + help + "</div>";
      case "fotoeventi":
        return '<div class="fa" data-fotoeventi><p class="muted">Carico le foto…</p></div>';
      case "list":
        var items = Array.isArray(v) ? v : [];
        return '<fieldset class="ef-list"><legend>' + esc(fd.l) + " <span>" + items.length + "</span></legend>" + (fd.d ? '<p class="muted small">' + esc(fd.d) + "</p>" : "") +
          (fd.fixed ? "" : '<button class="btn btn-outline add" type="button" data-add="' + path + '">+ ' + esc(fd.add) + "</button>") +
          items.map(function (it, i) {
            var p = path + "." + i;
            return '<details class="ef-item"' + (!fd.fixed && (items.length <= 8 || i === 0) ? " open" : "") + '><summary><b>' + (i + 1) + "</b> " + esc(it && it[fd.item] || "(senza titolo)") +
              (fd.fixed && (it.pagina || it.mostra === false) ? ' <small class="muted">' + esc(fd.n === "menu" && it.pagina ? it.pagina.replace(".html", "") : "") + (it.mostra === false ? (fd.n === "menu" && it.pagina ? " · " : "") + "nascosta" : "") + "</small>" : "") +
              '<span class="item-btns"><button type="button" class="icon-btn" data-move="' + p + '" data-dir="-1" aria-label="Sposta su">↑</button><button type="button" class="icon-btn" data-move="' + p + '" data-dir="1" aria-label="Sposta giù">↓</button>' +
              (fd.fixed ? "" : '<button type="button" class="icon-btn del" data-del="' + p + '" aria-label="Elimina">✕</button>') + "</span></summary><div class=\"ef-item-body\">" +
              fd.fields.map(function (sf) { return fieldHtml(sf, it, p + "." + sf.n); }).join("") + "</div></details>";
          }).join("") + "</fieldset>";
      default:
        return '<div class="ef-field">' + lab + '<input id="' + id + '" value="' + attr(v || "") + '"' + (fd.ph ? ' placeholder="' + attr(fd.ph) + '"' : "") + ' data-path="' + path + '">' + help + "</div>";
    }
  }

  function listSchema(path) {
    var parts = path.split("."), fd = null;
    var fields = Object.keys(SCHEMA).filter(function (k) { return docOf(k) === parts[0]; }).reduce(function (a, k) { return a.concat(SCHEMA[k].fields); }, []);
    for (var i = 1; i < parts.length; i++) {
      if (/^\d+$/.test(parts[i])) continue;
      fd = fields.filter(function (x) { return x.n === parts[i]; })[0];
      if (fd && fd.fields) fields = fd.fields;
    }
    return fd;
  }

  document.addEventListener("input", function (e) {
    var el = e.target, path = el.getAttribute && el.getAttribute("data-path");
    if (!path || !$("#ef") || !$("#ef").contains(el)) return;
    var type = el.getAttribute("data-type");
    set(path, type === "bool" ? el.checked : type === "lines" ? el.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean) : el.value);
  });
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el.getAttribute && el.getAttribute("data-type") === "bool" && $("#ef") && $("#ef").contains(el)) set(el.getAttribute("data-path"), el.checked);
    if (el.type === "file" && el.closest("[data-media-field]")) upload(el.closest("[data-media-field]"), el.files[0]);
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || !$("#ef") || !$("#ef").contains(b)) return;
    var p;
    if ((p = b.getAttribute("data-add"))) {
      var fd = listSchema(p), arr = get(p) || [], item = {};
      fd.fields.forEach(function (sf) { item[sf.n] = sf.t === "bool" ? false : sf.t === "select" ? sf.o[0] : sf.t === "date" ? dayKey(new Date()) : ""; });
      if (fd.top) arr.unshift(item); else arr.push(item);
      set(p, arr); drawForm();
    } else if ((p = b.getAttribute("data-del"))) {
      e.preventDefault();
      if (!confirm("Eliminare questa voce?")) return;
      var base = p.slice(0, p.lastIndexOf(".")), idx = +p.slice(p.lastIndexOf(".") + 1), list = get(base);
      list.splice(idx, 1); set(base, list); drawForm();
    } else if ((p = b.getAttribute("data-move"))) {
      e.preventDefault();
      var bs = p.slice(0, p.lastIndexOf(".")), ix = +p.slice(p.lastIndexOf(".") + 1), l = get(bs), to = ix + (+b.getAttribute("data-dir"));
      if (to < 0 || to >= l.length) return;
      var tmp = l[ix]; l[ix] = l[to]; l[to] = tmp; set(bs, l); drawForm();
    } else if (b.hasAttribute("data-clear")) {
      set(b.closest("[data-media-field]").getAttribute("data-media-field"), ""); drawForm();
    }
  });

  function hydrateMedia(root) {
    $$("[data-media-field]", root).forEach(function (box) {
      var th = $("[data-thumb]", box);
      if (!th) return;
      var ref = get(box.getAttribute("data-media-field"));
      if (!ref) { th.innerHTML = "<span>Nessuna immagine</span>"; return; }
      mediaSrc(ref).then(function (src) { th.innerHTML = src ? '<img src="' + attr(src) + '" alt="">' : "<span>Immagine non trovata</span>"; });
    });
  }
  function mediaSrc(ref) {
    if (String(ref).indexOf("media:") !== 0) return Promise.resolve(PLF.safeUrl(ref));
    var id = ref.slice(6);
    if (mediaCache[id]) return Promise.resolve(mediaCache[id]);
    return db.collection("sito_media").doc(id).get().then(function (d) { mediaCache[id] = d.exists ? d.data().data : ""; return mediaCache[id]; }).catch(function () { return ""; });
  }

  /* immagini ridotte nel browser (così stanno nel database senza piano a pagamento) */
  function shrink(file) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, max = 1400, q = 0.82, out;
        for (var round = 0; round < 8; round++) {
          var s = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas");
          c.width = Math.round(w * s); c.height = Math.round(h * s);
          var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL("image/jpeg", q);
          if (out.length < 900000) break;
          if (q > 0.6) q -= 0.08; else max = Math.round(max * 0.8);
        }
        URL.revokeObjectURL(url); ok(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error("immagine non leggibile")); };
      img.src = url;
    });
  }
  function readFile(file) {
    return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ko; r.readAsDataURL(file); });
  }
  function upload(box, file) {
    if (!file) return;
    var kind = box.getAttribute("data-kind"), path = box.getAttribute("data-media-field");
    if (kind === "file" && file.size > 700 * 1024) { toast("PDF troppo grande (max 700 KB): mettilo su Google Drive e incolla il link.", true); return; }
    toast("Carico " + file.name + "…");
    (kind === "image" ? shrink(file) : readFile(file)).then(function (data) {
      if (data.length > 1000000) throw new Error("file troppo grande");
      var ref = db.collection("sito_media").doc();
      return ref.set({ data: data, nome: file.name, tipo: kind === "image" ? "image/jpeg" : file.type, ts: FV.serverTimestamp(), da: me.nome }).then(function () {
        mediaCache[ref.id] = data; set(path, "media:" + ref.id); drawForm();
        toast("Caricato. Ricordati di salvare.");
      });
    }).catch(function (e) { toast("Caricamento non riuscito: " + (e.code === "permission-denied" ? "mancano le regole di Firebase del sito." : e.message), true); });
  }

  function save(sec) {
    var S = SCHEMA[sec], errs = [];
    (function check(fields, data, label) {
      fields.forEach(function (fd) {
        var v = data ? data[fd.n] : undefined;
        if (fd.req && !String(v || "").trim()) errs.push(label + fd.l);
        if (fd.t === "list") (Array.isArray(v) ? v : []).forEach(function (it, i) { check(fd.fields, it, fd.l + " n. " + (i + 1) + ": "); });
      });
    })(S.fields, C[sec], "");
    if (errs.length) { toast("Manca: " + errs.slice(0, 3).join(", "), true); return; }
    var batch = db.batch();
    batch.set(db.collection("sito_contenuti").doc(sec), Object.assign(clone(C[sec]), stamp(sec)));
    missing.forEach(function (k) { if (k !== sec) batch.set(db.collection("sito_contenuti").doc(k), Object.assign(clone(C[k]), { _aggiornato: FV.serverTimestamp(), _da: me.nome })); });
    var b = $('#ef button[type="submit"]'); b.disabled = true; b.textContent = "Salvo…";
    batch.commit().then(function () {
      saved[sec] = JSON.stringify(C[sec]); dirty[sec] = false;
      var had = missing.length; missing = [];
      if (pending.indexOf(sec) !== -1) { pending.splice(pending.indexOf(sec), 1); if (!pending.length) had = 1; }
      toast("Salvato: sul sito si vede subito.");
      if (had) shell(); else { markDirty(sec); b.disabled = false; b.textContent = "Salva e pubblica"; }
    }).catch(function (e) {
      b.disabled = false; b.textContent = "Salva e pubblica";
      toast("Non salvato: " + (e.code === "permission-denied" ? "il tuo account non può modificare il sito, o mancano le regole di Firebase." : e.message), true);
    });
  }

  /* ------------------------------------------------ statistiche */
  var LABELS = {
    p_home: "Home", p_eventi: "Eventi", p_lotteria: "Lotteria", p_archivio: "Notizie", p_piazza: "La Piazza", p_chisiamo: "Chi siamo", p_tesseramento: "Tesseramento",
    p_trasparenza: "Trasparenza", p_contatti: "Contatti", p_privacy: "Privacy", p_altro: "Altre pagine",
    f_diretto: "Diretto o app di messaggi", f_google: "Motori di ricerca", f_instagram: "Instagram", f_facebook: "Facebook", f_whatsapp: "WhatsApp", f_piazza: "La Piazza", f_altro: "Altri siti",
    d_mobile: "Telefono o tablet", d_desktop: "Computer",
  };
  function loadStats(n) {
    var days = [], now = new Date();
    for (var i = n - 1; i >= 0; i--) days.push(dayKey(new Date(now.getTime() - i * 86400000)));
    return db.collection("sito_stats").where(firebase.firestore.FieldPath.documentId(), ">=", days[0]).get().then(function (s) {
      var map = {};
      s.forEach(function (d) { map[d.id] = d.data(); });
      return days.map(function (k) { var x = map[k] || {}; return Object.assign({ day: k, pv: x.pv || 0, ing: x["in"] || 0 }, x); });
    });
  }
  function viewStats() {
    var v = $("#view");
    v.innerHTML = '<div class="range" role="group" aria-label="Periodo">' + [7, 30, 90].map(function (n) { return '<button class="filter" type="button" data-range="' + n + '" aria-pressed="' + (n === 30) + '">Ultimi ' + n + " giorni</button>"; }).join("") + "</div><div id=\"sv\"><p class=\"box\">Carico le statistiche…</p></div>";
    $$("[data-range]", v).forEach(function (b) {
      b.addEventListener("click", function () { $$("[data-range]", v).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); drawStats(+b.getAttribute("data-range")); });
    });
    drawStats(30);
  }
  function drawStats(n) {
    var box = $("#sv");
    loadStats(n).then(function (days) {
      var tot = function (k) { return days.reduce(function (s, d) { return s + (d[k] || 0); }, 0); };
      var pv = tot("pv"), ing = tot("ing");
      var best = days.reduce(function (b, d) { return d.pv > (b ? b.pv : -1) ? d : b; }, null);
      box.innerHTML = '<div class="stats admin-stats">' +
        '<div class="stat"><strong>' + pv + "</strong><span>pagine viste</span></div>" +
        '<div class="stat"><strong>' + ing + "</strong><span>visite (ingressi nel sito)</span></div>" +
        '<div class="stat"><strong>' + (ing ? (pv / ing).toFixed(1).replace(".", ",") : "–") + "</strong><span>pagine per visita</span></div>" +
        '<div class="stat"><strong>' + (best && best.pv ? PLF.dataIt(best.day).replace(/ \d{4}$/, "").replace(/ (\S{3})\S*$/, " $1") : "–") + "</strong><span>giorno con più pagine viste</span></div></div>" +
        '<figure class="chart"><figcaption>Pagine viste al giorno, ultimi ' + n + " giorni</figcaption>" + barChart(days) + "</figure>" +
        '<div class="chart-grid">' + hbars("Pagine più viste", days, "p_") + hbars("Da dove arrivano le visite", days, "f_") + hbars("Con che cosa", days, "d_") + "</div>" +
        '<p class="muted">Conteggi anonimi: niente cookie e nessun dato personale. Una “visita” è un ingresso nel sito da fuori (Google, Instagram, un link, l’indirizzo scritto a mano); le pagine viste contano anche gli spostamenti interni.</p>' +
        '<button class="btn btn-outline" type="button" id="stcsv">' + PLF.icons.download + " Scarica i dati (CSV)</button>";
      $("#stcsv").addEventListener("click", function () {
        var keys = ["pv", "in"].concat(Object.keys(LABELS));
        download("statistiche-sito-" + days[0].day + ".csv", csv([["giorno"].concat(keys.map(function (k) { return k === "pv" ? "pagine viste" : k === "in" ? "visite" : LABELS[k]; }))]
          .concat(days.map(function (d) { return [d.day].concat(keys.map(function (k) { return d[k] || 0; })); }))));
      });
    }).catch(function (e) {
      box.innerHTML = '<p class="box">Statistiche non leggibili (' + esc(e.code || e.message) + "). Se è la prima volta, controlla che le regole di Firebase del sito siano pubblicate.</p>";
    });
  }
  function barChart(days) {
    var W = 900, H = 240, pad = { l: 36, r: 8, t: 12, b: 26 }, max = Math.max(4, Math.max.apply(null, days.map(function (d) { return d.pv; })));
    var step = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / step) * step;
    if (top / step < 3) { step = step / 2; top = Math.ceil(max / step) * step; }
    var iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, bw = iw / days.length, gap = Math.min(4, bw * 0.25);
    var y = function (v) { return pad.t + ih - (v / top) * ih; };
    var grid = "";
    for (var v = 0; v <= top; v += step) grid += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="gl"/><text x="' + (pad.l - 8) + '" y="' + (y(v) + 4) + '" class="ax" text-anchor="end">' + v + "</text>";
    var every = Math.ceil(days.length / 8);
    var bars = days.map(function (d, i) {
      var x = pad.l + i * bw + gap / 2, h = Math.max(d.pv ? 2 : 0, ih - (y(d.pv) - pad.t)), r = Math.min(4, (bw - gap) / 2, h);
      var label = PLF.dataIt(d.day).replace(/ \d{4}$/, "");
      var path = h ? '<path class="bar" d="M' + x + "," + (pad.t + ih) + "V" + (pad.t + ih - h + r) + "q0,-" + r + " " + r + ",-" + r + "h" + (bw - gap - 2 * r) + "q" + r + ",0 " + r + "," + r + "V" + (pad.t + ih) + 'z"/>' : "";
      return '<g class="col" tabindex="0" aria-label="' + attr(label + ": " + d.pv + " pagine viste, " + d.ing + " visite") + '"><rect x="' + (pad.l + i * bw) + '" y="' + pad.t + '" width="' + bw + '" height="' + ih + '" class="hit"/>' + path +
        "<title>" + esc(label + ": " + d.pv + " pagine viste · " + d.ing + " visite") + "</title>" +
        (i % every === 0 ? '<text x="' + (pad.l + i * bw + bw / 2) + '" y="' + (H - 8) + '" class="ax" text-anchor="middle">' + esc(label.replace(/ (\w{3})\w*$/, " $1")) + "</text>" : "") + "</g>";
    }).join("");
    return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Grafico a barre delle pagine viste per giorno">' + grid + bars + "</svg>";
  }
  function hbars(title, days, prefix) {
    var rows = Object.keys(LABELS).filter(function (k) { return k.indexOf(prefix) === 0; })
      .map(function (k) { return [LABELS[k], days.reduce(function (s, d) { return s + (d[k] || 0); }, 0)]; })
      .sort(function (a, b) { return b[1] - a[1]; });
    var max = Math.max(1, rows[0] ? rows[0][1] : 1), sum = rows.reduce(function (s, r) { return s + r[1]; }, 0);
    return '<div class="hbars"><h3>' + esc(title) + "</h3>" + rows.map(function (r) {
      return '<div class="hb" title="' + attr(r[0] + ": " + r[1]) + '"><span class="hb-l">' + esc(r[0]) + '</span><span class="hb-t"><span class="hb-f" style="width:' + (r[1] / max * 100).toFixed(1) + '%"></span></span><span class="hb-v">' + r[1] +
        (sum ? ' <small>' + Math.round(r[1] / sum * 100) + "%</small>" : "") + "</span></div>";
    }).join("") + "</div>";
  }

  /* ------------------------------------------------ iscrizioni */
  var STATI = [["nuova", "Da vedere"], ["approvata", "Approvata"], ["pagata", "Quota pagata"], ["rifiutata", "Non accolta"]];
  var signups = [];
  function viewSignups() {
    var v = $("#view");
    v.innerHTML = '<div class="list-head"><div class="filters" role="group" aria-label="Filtra">' + [["tutte", "Tutte"]].concat(STATI).map(function (s, i) {
      return '<button class="filter" type="button" data-st="' + s[0] + '" aria-pressed="' + (i === 0) + '">' + s[1] + "</button>"; }).join("") +
      '</div><button class="btn btn-outline" type="button" id="iscsv">' + PLF.icons.download + ' Esporta (CSV)</button></div><div id="il"><p class="box">Carico le richieste…</p></div>';
    db.collection("sito_iscrizioni").orderBy("ts", "desc").get().then(function (s) {
      signups = []; s.forEach(function (d) { signups.push(Object.assign({ id: d.id }, d.data())); });
      drawSignups("tutte");
    }).catch(function (e) { $("#il").innerHTML = '<p class="box">Richieste non leggibili (' + esc(e.code || e.message) + ").</p>"; });
    $$("[data-st]", v).forEach(function (b) { b.addEventListener("click", function () { $$("[data-st]", v).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); drawSignups(b.getAttribute("data-st")); }); });
    $("#iscsv").addEventListener("click", function () {
      var cols = ["stato", "ts", "cognome", "nome", "nascita_luogo", "nascita_prov", "nascita_data", "cf", "comune", "provincia", "indirizzo", "cap", "telefono", "email", "assicurazione", "c_newsletter", "c_volontario", "tipo", "categoria", "genitore", "genitore_cf", "pagamento", "c_foto"];
      download("iscrizioni-pro-loco.csv", csv([cols].concat(signups.map(function (x) { return cols.map(function (c) { return c === "ts" ? fmtTs(x.ts) : typeof x[c] === "boolean" ? (x[c] ? "sì" : "no") : x[c]; }); }))));
    });
  }
  function drawSignups(st) {
    var list = signups.filter(function (x) { return st === "tutte" || x.stato === st; });
    $("#il").innerHTML = list.length ? '<div class="rows">' + list.map(function (x) {
      return '<details class="row-card"><summary><span class="who"><strong>' + esc(x.cognome + " " + x.nome) + "</strong><small>" + esc([fmtTs(x.ts), x.tipo, x.categoria].filter(Boolean).join(" · ")) + "</small></span>" +
        '<span class="pill st-' + esc(x.stato) + '">' + esc((STATI.filter(function (s) { return s[0] === x.stato; })[0] || [0, x.stato])[1]) + "</span></summary>" +
        '<dl class="kv">' + [["Nato/a a", nascita(x)], ["Codice fiscale", x.cf], ["Residenza", residenza(x)],
          ["Telefono", x.telefono], ["Email", x.email], ["Assicurazione", x.assicurazione], ["Genitore", x.genitore ? x.genitore + " · " + x.genitore_cf : ""], ["Pagamento", x.pagamento],
          ["Consensi", ["domanda e privacy", x.c_foto ? "foto" : "", x.c_newsletter ? "newsletter" : "", x.c_volontario ? "volontario" : ""].filter(Boolean).join(", ")]]
          .filter(function (r) { return String(r[1] || "").trim(); }).map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>" +
        '<div class="row-actions"><label>Stato <select data-set="' + x.id + '">' + STATI.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === x.stato ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") + "</select></label>" +
        '<button class="btn btn-outline" type="button" data-print="' + x.id + '">Stampa il modulo</button>' +
        '<a class="btn btn-outline" href="mailto:' + attr(x.email) + '?subject=Tesseramento%20Pro%20Loco%20Fabbrico">Scrivi</a>' +
        '<button class="link-btn danger" type="button" data-rm="' + x.id + '">Elimina</button></div></details>';
    }).join("") + "</div>" : '<p class="box">Nessuna richiesta' + (st === "tutte" ? " per ora." : " in questo stato.") + "</p>";
    $$("[data-set]").forEach(function (s) { s.addEventListener("change", function () {
      var id = s.getAttribute("data-set");
      db.collection("sito_iscrizioni").doc(id).update({ stato: s.value }).then(function () {
        signups.forEach(function (x) { if (x.id === id) x.stato = s.value; }); toast("Stato aggiornato.");
      }).catch(function (e) { toast("Non aggiornato: " + e.message, true); });
    }); });
    $$("[data-rm]").forEach(function (b) { b.addEventListener("click", function () {
      if (!confirm("Eliminare definitivamente questa richiesta e i suoi dati personali?")) return;
      var id = b.getAttribute("data-rm");
      db.collection("sito_iscrizioni").doc(id).delete().then(function () { signups = signups.filter(function (x) { return x.id !== id; }); drawSignups(st); toast("Richiesta eliminata."); })
        .catch(function (e) { toast("Non eliminata: " + e.message, true); });
    }); });
    $$("[data-print]").forEach(function (b) { b.addEventListener("click", function () { printSignup(signups.filter(function (x) { return x.id === b.getAttribute("data-print"); })[0]); }); });
  }
  function nascita(x) {
    return [x.nascita_luogo, x.nascita_prov ? "(" + x.nascita_prov + ")" : ""].filter(Boolean).join(" ") + (x.nascita_data ? ", " + PLF.dataIt(x.nascita_data) : "");
  }
  function residenza(x) {
    return [x.indirizzo, [x.cap, x.comune, x.provincia ? "(" + x.provincia + ")" : ""].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  }
  /* il modulo ufficiale "Domanda di adesione" compilato con i dati inviati dal sito, pronto da stampare e firmare */
  function printSignup(x) {
    var w = window.open("", "_blank");
    if (!w) { toast("Il browser ha bloccato la finestra di stampa.", true); return; }
    var M = PLF.MODULO, logo = new URL("img/logo-proloco-fabbrico.png", location.href).href;
    var day = x.ts && x.ts.toDate ? x.ts.toDate().toLocaleDateString("it-IT", { timeZone: "Europe/Rome" }) : "";
    function v(s, min) { return '<span class="v" style="min-width:' + (min || 120) + 'px">' + esc(s || "") + "</span>"; }
    function box(on) { return '<span class="box">' + (on ? "X" : "") + "</span>"; }
    var extra = [x.c_newsletter ? "newsletter: sì" : "", x.c_volontario ? "disponibile come volontario" : "", x.genitore ? "genitore: " + x.genitore + " " + (x.genitore_cf || "") : ""].filter(Boolean).join(" · ");
    w.document.write('<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Domanda di adesione – ' + esc(x.cognome + " " + x.nome) + "</title><style>" +
      "@page{size:A4;margin:14mm 16mm}*{box-sizing:border-box}body{font:11.5px/1.45 Arial,Helvetica,sans-serif;color:#000;margin:0 auto;max-width:180mm}" +
      ".head{display:flex;gap:16px;align-items:center}.head img{width:92px;height:auto}.head div{font-size:11px;line-height:1.35}.head b{color:#1F5FA8;font-size:12px}" +
      "h1{text-align:center;font-size:18px;margin:16px 0 14px}.f{font-weight:700;line-height:2.2;margin:0}.v{display:inline-block;border-bottom:1px solid #000;padding:0 4px;font-weight:400;font-family:'Courier New',monospace;font-size:12.5px;line-height:1.4}" +
      ".c{text-align:center;font-weight:700;letter-spacing:.35em;margin:10px 0}.b{font-weight:700;margin:0 0 12px}.row{display:flex;justify-content:space-between;align-items:flex-end;font-weight:700;margin:14px 0 18px}" +
      ".line{display:inline-block;width:240px;border-bottom:1px solid #000}.legal{font-size:9.6px;line-height:1.4}.legal p{margin:0 0 6px}.box{display:inline-block;width:13px;height:13px;border:1px solid #000;text-align:center;line-height:12px;font-weight:700;margin-right:4px;vertical-align:-2px}" +
      ".sig{margin:12px 0 0;font-size:11px}.note{margin-top:16px;font-size:9.5px;color:#555;border-top:1px solid #bbb;padding-top:6px}</style></head><body>" +
      '<div class="head"><img src="' + logo + '" alt=""><div><b>Pro Loco di Fabbrico APS</b><br>Via Piave n°56/b<br>42042 Fabbrico (RE)<br>prolocofabbrico@gmail.com<br>PEC: info@pec.prolocofabbrico.it<br>Telefono: 370 3518540<br>Codice fiscale: 91178240353</div></div>' +
      "<h1>Domanda di adesione alla Pro Loco di Fabbrico APS</h1>" +
      '<p class="f">Io sottoscritta/o ' + v(x.nome + " " + x.cognome, 230) + " nata/o a " + v(x.nascita_luogo, 150) + " ( " + v(x.nascita_prov, 28) + " ) il " + v(x.nascita_data ? PLF.dataIt(x.nascita_data) : "", 90) + "</p>" +
      '<p class="f">residente a ' + v(x.comune, 150) + " ( " + v(x.provincia, 28) + " ) in via " + v([x.indirizzo, x.cap].filter(Boolean).join(" – "), 300) + "</p>" +
      '<p class="f">codice fiscale: ' + v(x.cf, 170) + ", telefono: " + v(x.telefono, 110) + ", e-mail: " + v(x.email, 170) + "</p>" +
      '<p class="c">c h i e d o</p><p class="b">' + esc(M.domanda) + "</p>" +
      '<div class="row"><span>Fabbrico lì, ' + v(day, 110) + '</span><span>Firma <span class="line"></span></span></div>' +
      '<div class="legal"><p><b>' + esc(M.informativa_titolo) + "</b> " + esc(M.informativa[0]) + "</p><p>" + esc(M.informativa[1]) + "</p>" +
      M.punti.map(function (p) { return "<p>* " + esc(p) + "</p>"; }).join("") + "<p>* " + esc(M.assicurazione) + "</p></div>" +
      '<p class="sig">' + box(x.assicurazione === "consento") + " consento &nbsp; " + box(x.assicurazione === "non consento") + ' non consento &nbsp; <b>firma</b> <span class="line"></span></p>' +
      '<p class="sig" style="margin-top:22px">Per la Pro Loco: il Presidente Pro Loco <b>firma</b> <span class="line"></span></p>' +
      '<p class="sig">Per presa visione e accettazione: il Socio <b>firma</b> <span class="line"></span></p>' +
      '<p class="sig"><b>Fabbrico lì,</b> <span class="line" style="width:160px"></span></p>' +
      '<p class="note">Domanda inviata online dal sito il ' + esc(fmtTs(x.ts)) + (extra ? " · " + esc(extra) : "") + ".</p>" +
      '<script>var i=document.images[0],d=0;function p(){if(!d){d=1;window.print()}}if(i.complete)p();else{i.onload=p;i.onerror=p;setTimeout(p,2500)}<\/script></body></html>');
    w.document.close();
  }

  /* ------------------------------------------------ newsletter */
  function viewNewsletter() {
    var v = $("#view");
    v.innerHTML = '<div class="list-head"><p class="muted" id="nlc">Carico gli iscritti…</p><div class="row-actions"><button class="btn btn-outline" type="button" id="nlcopy">Copia tutti gli indirizzi</button>' +
      '<button class="btn btn-outline" type="button" id="nlcsv">' + PLF.icons.download + " Esporta (CSV)</button></div></div><div id=\"nll\"></div>" +
      '<p class="muted">Per scrivere a tutti: copia gli indirizzi e incollali nel campo <strong>Ccn</strong> (copia nascosta) della tua email, così nessuno vede gli indirizzi degli altri.</p>';
    db.collection("sito_newsletter").orderBy("ts", "desc").get().then(function (s) {
      var all = [], seen = {};
      s.forEach(function (d) { var x = Object.assign({ id: d.id }, d.data()); x.dup = !!seen[x.email]; seen[x.email] = 1; all.push(x); });
      var uniq = all.filter(function (x) { return !x.dup; });
      $("#nlc").textContent = uniq.length + (uniq.length === 1 ? " indirizzo iscritto" : " indirizzi iscritti") + (all.length > uniq.length ? " (" + (all.length - uniq.length) + " iscrizioni doppie)" : "");
      $("#nll").innerHTML = all.length ? '<table class="tbl"><thead><tr><th>Email</th><th>Da dove</th><th>Quando</th><th><span class="sr-only">Azioni</span></th></tr></thead><tbody>' + all.map(function (x) {
        return "<tr" + (x.dup ? ' class="dup"' : "") + "><td>" + esc(x.email) + (x.dup ? " <small>(doppia)</small>" : "") + "</td><td>" + esc(x.fonte === "tesseramento" ? "Modulo di tesseramento" : "Sito") + "</td><td>" + esc(fmtTs(x.ts)) +
          '</td><td><button class="link-btn danger" type="button" data-nlrm="' + x.id + '">Togli</button></td></tr>';
      }).join("") + "</tbody></table>" : '<p class="box">Nessun iscritto per ora.</p>';
      $("#nlcopy").onclick = function () {
        var text = uniq.map(function (x) { return x.email; }).join(", ");
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast("Indirizzi copiati: incollali in Ccn."); }, function () { prompt("Copia gli indirizzi:", text); });
      };
      $("#nlcsv").onclick = function () { download("newsletter-pro-loco.csv", csv([["email", "fonte", "data"]].concat(uniq.map(function (x) { return [x.email, x.fonte, fmtTs(x.ts)]; })))); };
      $$("[data-nlrm]").forEach(function (b) { b.addEventListener("click", function () {
        if (!confirm("Togliere questo indirizzo dalla newsletter?")) return;
        db.collection("sito_newsletter").doc(b.getAttribute("data-nlrm")).delete().then(function () { toast("Indirizzo tolto."); viewNewsletter(); }).catch(function (e) { toast("Non tolto: " + e.message, true); });
      }); });
    }).catch(function (e) { $("#nlc").textContent = "Iscritti non leggibili (" + (e.code || e.message) + ")."; });
  }
})();
