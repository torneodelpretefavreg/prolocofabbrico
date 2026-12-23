/* Archivio fotografico storico: ricerca, temi e visualizzatore. I dati sono nel repository archivio-storico. */
(function () {
  "use strict";
  var root = document.getElementById("galleria");
  if (!root) return;
  var ARCH = root.getAttribute("data-arch"), REL = root.getAttribute("data-rel");
  // stesso visualizzatore per l'archivio storico e per le foto degli eventi
  var DATA = root.getAttribute("data-json") || "dati/foto.json", BASE = ARCH + (root.getAttribute("data-base") || "");
  var STEP = 48;
  var $ = function (s, el) { return (el || root).querySelector(s); };
  var grid = $("[data-grid]"), count = $("[data-count]"), more = $("[data-more]"), input = $("[data-q]");
  var catsBox = $("[data-cats]"), subBox = $("[data-sub]");
  var lb = document.querySelector("[data-lightbox]");
  var all = [], cats = [], byKey = {}, list = [], shown = 0, cur = -1, state = { c: "", q: "" };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’`]/g, " "); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function key(s) { return norm(s).replace(/[^a-z0-9]/g, ""); }
  function desc(f) { return f.d && key(f.d) !== key(f.t) ? f.d : ""; }
  function label(f) { return desc(f) || f.t || "Foto senza titolo"; }
  function catLabel(k) {
    var c = byKey[k]; if (!c) return k;
    return c.padre && byKey[c.padre] ? byKey[c.padre].nome + " · " + c.nome : c.nome;
  }

  function readHash() {
    var h = new URLSearchParams(location.hash.slice(1));
    state.c = h.get("c") || ""; state.q = h.get("q") || "";
    return h.get("f");
  }
  function writeHash(f) {
    var h = new URLSearchParams();
    if (state.c) h.set("c", state.c);
    if (state.q) h.set("q", state.q);
    if (f) h.set("f", f);
    var s = h.toString();
    history.replaceState(null, "", s ? "#" + s : location.pathname + location.search);
  }

  function chips() {
    var top = cats.filter(function (c) { return !c.padre; });
    var parent = state.c.split("/")[0];
    catsBox.innerHTML = '<button type="button" class="pill' + (state.c ? "" : " on") + '" data-c="">Tutte <small>' + fmt(all.length) + "</small></button>" +
      top.map(function (c) {
        var n = all.filter(function (f) { return f.c === c.k || f.c.indexOf(c.k + "/") === 0; }).length;
        return '<button type="button" class="pill' + (parent === c.k ? " on" : "") + '" data-c="' + esc(c.k) + '">' + esc(c.nome) + " <small>" + fmt(n) + "</small></button>";
      }).join("");
    var subs = cats.filter(function (c) { return c.padre && c.padre === parent; });
    subBox.innerHTML = subs.length ? '<span>Dentro “' + esc(byKey[parent].nome) + '”:</span><button type="button" class="pill' + (state.c === parent ? " on" : "") + '" data-c="' + esc(parent) + '">Tutte</button>' +
      subs.map(function (c) { return '<button type="button" class="pill' + (state.c === c.k ? " on" : "") + '" data-c="' + esc(c.k) + '">' + esc(c.nome) + " <small>" + fmt(all.filter(function (f) { return f.c === c.k || f.c.indexOf(c.k + "/") === 0; }).length) + "</small></button>"; }).join("") : "";
    subBox.hidden = !subs.length;
  }

  function filter() {
    var q = norm(state.q).trim().split(/\s+/).filter(Boolean);
    list = all.filter(function (f) {
      if (state.c && !(f.c === state.c || f.c.indexOf(state.c + "/") === 0)) return false;
      if (!q.length) return true;
      var hay = f._s || (f._s = norm(f.t + " " + (f.d || "") + " " + catLabel(f.c)));
      return q.every(function (w) { return hay.indexOf(w) !== -1; });
    });
    shown = 0; grid.innerHTML = "";
    count.textContent = list.length ? fmt(list.length) + (list.length === 1 ? " foto" : " foto") + (state.c ? " in “" + catLabel(state.c) + "”" : "") + (state.q ? " per “" + state.q + "”" : "")
      : "Nessuna foto trovata" + (state.q ? " per “" + state.q + "”" : "") + ".";
    page();
  }
  function page() {
    var html = "", end = Math.min(list.length, shown + STEP);
    for (var i = shown; i < end; i++) {
      var f = list[i];
      html += '<button type="button" class="g-item" data-i="' + i + '"><img src="' + BASE + "mini/" + f.id + '.jpg" alt="' + esc(label(f)) + '" loading="lazy" decoding="async"' +
        (f.w ? ' width="' + Math.round(f.w > f.h ? 400 : 400 * f.w / f.h) + '" height="' + Math.round(f.w > f.h ? 400 * f.h / f.w : 400) + '"' : "") + "><span>" + esc(label(f)) + "</span></button>";
    }
    grid.insertAdjacentHTML("beforeend", html);
    shown = end;
    more.hidden = shown >= list.length;
    more.textContent = "Mostra altre foto (" + fmt(list.length - shown) + ")";
  }

  function open(i) {
    if (i < 0 || i >= list.length) return;
    cur = i;
    var f = list[i];
    var img = lb.querySelector("[data-lb-img]");
    img.classList.add("loading");
    img.onload = img.onerror = function () { img.classList.remove("loading"); };
    img.src = BASE + "foto/" + f.id + ".jpg";
    img.alt = label(f);
    lb.querySelector("[data-lb-title]").textContent = label(f);
    lb.querySelector("[data-lb-meta]").textContent = catLabel(f.c) + (desc(f) && f.t ? " · " + f.t : "");
    lb.querySelector("[data-lb-count]").textContent = (i + 1) + " di " + fmt(list.length);
    var dl = lb.querySelector("[data-lb-dl]");
    dl.href = BASE + "foto/" + f.id + ".jpg";
    dl.setAttribute("download", "fabbrico-" + f.id + ".jpg");
    var orig = lb.querySelector("[data-lb-orig]");
    orig.hidden = !f.zip;
    if (f.zip) { orig.href = REL + "foto-originali/" + f.zip; orig.title = "Nel file " + f.zip + " (tutte le foto originali di questo tema)"; }
    lb.querySelector("[data-lb-prev]").disabled = i === 0;
    lb.querySelector("[data-lb-next]").disabled = i === list.length - 1;
    if (!lb.open) { if (lb.showModal) lb.showModal(); else lb.setAttribute("open", ""); }
    writeHash(f.id);
    if (i >= shown - 4 && shown < list.length) page();
    [i - 1, i + 1].forEach(function (j) { if (list[j]) { var p = new Image(); p.src = BASE + "foto/" + list[j].id + ".jpg"; } });
  }
  function close() { if (lb.open) { if (lb.close) lb.close(); else lb.removeAttribute("open"); } cur = -1; writeHash(); }

  root.addEventListener("click", function (e) {
    var c = e.target.closest("[data-c]");
    if (c) { state.c = c.getAttribute("data-c"); chips(); filter(); writeHash(); return; }
    var it = e.target.closest(".g-item");
    if (it) open(+it.getAttribute("data-i"));
  });
  more.addEventListener("click", page);
  var timer;
  input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { state.q = input.value.trim(); filter(); writeHash(); }, 200); });
  lb.addEventListener("click", function (e) {
    if (e.target.closest("[data-lb-prev]")) open(cur - 1);
    else if (e.target.closest("[data-lb-next]")) open(cur + 1);
    else if (e.target.closest("[data-lb-close]") || e.target === lb || e.target.hasAttribute("data-lb-stage")) close();
  });
  lb.addEventListener("close", function () { cur = -1; writeHash(); });
  document.addEventListener("keydown", function (e) {
    if (cur < 0) return;
    if (e.key === "ArrowLeft") open(cur - 1);
    else if (e.key === "ArrowRight") open(cur + 1);
  });
  // scorrimento col dito: a sinistra la successiva, a destra la precedente
  var x0 = null, y0 = null;
  lb.addEventListener("touchstart", function (e) { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } else x0 = null; }, { passive: true });
  lb.addEventListener("touchend", function (e) {
    if (x0 == null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) open(cur + (dx < 0 ? 1 : -1));
  });

  // foto nascoste dall'area riservata: quelle scritte nella pagina più quelle salvate da poco
  var hidden = {};
  (root.getAttribute("data-hidden") || "").split(" ").forEach(function (id) { if (id) hidden[id] = 1; });
  var fresh = root.hasAttribute("data-json") && window.fetch ? fetch("https://firestore.googleapis.com/v1/projects/proloco-fabbrico/databases/(default)/documents/sito_contenuti/eventi?mask.fieldPaths=foto_nascoste")
    .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var v = d && d.fields && d.fields.foto_nascoste && d.fields.foto_nascoste.arrayValue;
      if (v) { hidden = {}; (v.values || []).forEach(function (x) { if (x.stringValue) hidden[x.stringValue] = 1; }); }
    }).catch(function () {}) : Promise.resolve();
  Promise.all([fresh, fetch(ARCH + DATA)]).then(function (res) { return res[1]; }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
    cats = data.categorie || [];
    cats.forEach(function (c) { byKey[c.k] = c; });
    all = (data.foto || []).filter(function (f) { return !f.errore && !hidden[f.id]; });
    // le categorie restano solo se hanno ancora foto visibili
    cats = cats.filter(function (c) { return all.some(function (f) { return f.c === c.k || f.c.indexOf(c.k + "/") === 0; }); });
    var f = readHash();
    input.value = state.q;
    chips(); filter();
    if (f) {
      var i = list.findIndex(function (x) { return String(x.id) === f; });
      if (i === -1) { state.c = ""; state.q = ""; input.value = ""; chips(); filter(); i = list.findIndex(function (x) { return String(x.id) === f; }); }
      if (i !== -1) { while (shown <= i) page(); open(i); }
    }
  }).catch(function () {
    count.textContent = "L’archivio fotografico è in caricamento o non raggiungibile: riprova tra qualche minuto.";
  });
})();
