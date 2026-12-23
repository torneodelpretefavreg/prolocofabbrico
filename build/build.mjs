// Costruisce le pagine del sito della Pro Loco Fabbrico.
//
// 1. legge i contenuti più recenti da Firebase (collezione sito_contenuti, lettura pubblica);
//    se Firebase non risponde usa la copia salvata in content/*.json
// 2. salva le immagini e i PDF caricati dall'area admin in img/media/
// 3. scrive le pagine HTML con js/render.js (lo stesso codice che usa il browser)
//
// Si lancia da solo su GitHub (.github/workflows/costruisci-sito.yml). A mano: node build/build.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
const PLF = require(path.join(ROOT, "js", "render.js"));

// Progetto Firebase della Pro Loco (configurazione web pubblica, la stessa del gestionale)
export const FIREBASE = {
  apiKey: "AIzaSyDNDyh4671mqETRzEYyBnrjg_SvMwlRWEI",
  authDomain: "proloco-fabbrico.firebaseapp.com",
  projectId: "proloco-fabbrico",
  appId: "1:842802975890:web:716840a5d68dc51b85024b",
};
const DOCS = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
const OFFLINE = process.argv.includes("--offline");

function decode(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decode);
  if ("mapValue" in v) return decodeFields(v.mapValue.fields || {});
  return null;
}
function decodeFields(f) {
  const o = {};
  for (const k of Object.keys(f || {})) o[k] = decode(f[k]);
  return o;
}

async function getJSON(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

function readLocal() {
  const C = {};
  for (const k of PLF.SECTIONS) {
    const f = path.join(ROOT, "content", k + ".json");
    C[k] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
  }
  return C;
}

async function readFirebase(C) {
  if (OFFLINE) return false;
  try {
    const res = await getJSON(`${DOCS}/sito_contenuti?pageSize=50&key=${FIREBASE.apiKey}`);
    let n = 0;
    for (const d of res.documents || []) {
      const id = d.name.split("/").pop();
      if (!PLF.SECTIONS.includes(id)) continue;
      const data = decodeFields(d.fields);
      delete data._aggiornato;
      delete data._da;
      C[id] = data;
      fs.writeFileSync(path.join(ROOT, "content", id + ".json"), JSON.stringify(data, null, 2) + "\n");
      n++;
    }
    console.log(n ? `contenuti letti da Firebase: ${n} sezioni` : "Firebase non ha ancora contenuti: uso content/*.json");
    return true;
  } catch (e) {
    console.log("Firebase non raggiungibile (" + e.message + "): uso content/*.json");
    return false;
  }
}

const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

async function saveMedia(C, online) {
  const dir = path.join(ROOT, "img", "media");
  fs.mkdirSync(dir, { recursive: true });
  const built = [];
  for (const id of PLF.mediaIds(C)) {
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) continue;
    let file = fs.readdirSync(dir).find((f) => f.startsWith(id + "."));
    if (!file && online) {
      try {
        const d = await getJSON(`${DOCS}/sito_media/${id}?key=${FIREBASE.apiKey}`);
        const m = decodeFields(d.fields);
        const mm = /^data:([a-z/+.-]+);base64,(.+)$/i.exec(m.data || "");
        if (mm && EXT[mm[1]]) {
          file = id + "." + EXT[mm[1]];
          fs.writeFileSync(path.join(dir, file), Buffer.from(mm[2], "base64"));
          console.log("salvato", "img/media/" + file);
        }
      } catch (e) {
        console.log("file non scaricato", id, e.message);
      }
    }
    if (file) built.push(file);
  }
  return built;
}

const C = readLocal();
const online = await readFirebase(C);
// aggiornamenti preparati in content/aggiornamenti.json: valgono finché non vengono applicati dall'area riservata
const updFile = path.join(ROOT, "content", "aggiornamenti.json");
if (fs.existsSync(updFile)) {
  const done = PLF.applyUpdate(C, JSON.parse(fs.readFileSync(updFile, "utf8")));
  if (done.length) console.log("aggiornamenti preparati in attesa di essere applicati: " + done.join(", "));
}
// archivio storico (repository archivio-storico): elenchi di foto, Almanacco e La Piazza; se non si raggiunge resta l'ultima copia
const STORIA_FILE = path.join(ROOT, "content", "storia.json");
if (!OFFLINE) {
  try {
    const ARCH = "https://torneodelpretefavreg.github.io/archivio-storico/dati/";
    const get = async (n) => { const r = await fetch(ARCH + n + ".json"); return r.ok ? r.json() : null; };
    const [foto, istituto, piazza, eventi] = await Promise.all([get("foto"), get("istituto"), get("la-piazza"), get("eventi")]);
    if (foto || istituto || piazza || eventi) {
      const old = fs.existsSync(STORIA_FILE) ? JSON.parse(fs.readFileSync(STORIA_FILE, "utf8")) : {};
      const st = { ...old };
      if (foto) {
        const ok = foto.foto.filter((f) => !f.errore);
        st.totale_foto = ok.length;
        st.categorie = foto.categorie.map((c) => ({ k: c.k, nome: c.nome, padre: c.padre, n: c.n }));
        const per = {};
        for (const f of ok) (per[f.c.split("/")[0]] ||= []).push(f.id);
        st.campioni = Object.values(per).map((ids) => ids[Math.floor(ids.length / 3)]).slice(0, 12);
      }
      if (istituto) st.istituto = { pdf: istituto.pdf };
      if (piazza) st.piazza = piazza;
      // foto degli eventi recenti: un album per ogni evento ed edizione
      if (eventi) {
        st.eventi_foto = eventi.categorie.filter((c) => c.padre).map((c) => {
          const ids = eventi.foto.filter((f) => f.c === c.k).map((f) => f.id);
          const top = eventi.categorie.find((x) => x.k === c.padre) || {};
          return { k: c.k, data: c.data || "", evento: top.nome || "", nome: c.nome, desc: c.desc || "", n: ids.length, ids, cover: (c.cover || ids).slice(0, 4) };
        }).filter((a) => a.n).sort((x, y) => String(y.data || "").localeCompare(String(x.data || "")));
      }
      fs.writeFileSync(STORIA_FILE, JSON.stringify(st, null, 1) + "\n");
      console.log("archivio storico aggiornato:", st.totale_foto || 0, "foto");
    }
  } catch (e) {
    console.log("archivio storico non raggiungibile, uso l'ultima copia:", e.message);
  }
}
{
  const { createHash } = await import("node:crypto");
  const h = createHash("sha1");
  for (const f of ["css/style.css", "js/render.js", "js/main.js", "js/archivio.js", "js/admin.js"]) if (fs.existsSync(path.join(ROOT, f))) h.update(fs.readFileSync(path.join(ROOT, f)));
  PLF.setAsset(h.digest("hex").slice(0, 8));
}
C.storia = fs.existsSync(STORIA_FILE) ? JSON.parse(fs.readFileSync(STORIA_FILE, "utf8")) : {};
const built = await saveMedia(C, online);
const byId = Object.fromEntries(built.map((f) => [f.split(".")[0], "img/media/" + f]));
C._anno = new Date().getFullYear();
const ctx = { firebase: FIREBASE, builtMedia: built, media: (id) => byId[id] || "scarica.html#" + id };

for (const name of Object.keys(PLF.PAGES)) {
  fs.writeFileSync(path.join(ROOT, name), PLF.renderPage(name, C, ctx));
  console.log("scritto", name);
}

const pages = ["", "eventi.html", "lotteria.html", "archivio.html", "la-piazza.html", "chi-siamo.html", "tesseramento.html", "trasparenza.html", "contatti.html", "storia.html", "archivio-foto.html", "almanacco.html", "la-piazza-arretrati.html", "foto-eventi.html", "privacy.html"];
fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map((p) => `  <url><loc>${PLF.BASE}${p ? PLF.cleanUrl(p).slice(1) : ""}</loc></url>\n`).join("") + "</urlset>\n");
fs.writeFileSync(path.join(ROOT, "robots.txt"),
  `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /scarica\n\nSitemap: ${PLF.BASE}sitemap.xml\n`);
