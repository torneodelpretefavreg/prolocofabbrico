"""Costruisce le pagine del sito della Pro Loco Fabbrico partendo dai file in content/.

Si lancia da solo su GitHub (vedi .github/workflows/costruisci-sito.yml) ogni volta che
un contenuto cambia. Per provarlo a mano:  python3 build/build.py
I file HTML nella cartella principale vengono riscritti: non modificarli a mano,
cambia invece i file in content/ (o questo script, per la struttura delle pagine).
"""
import json, os, re
from datetime import datetime, date
from html import escape as e
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://torneodelpretefavreg.github.io/prolocofabbrico/"
LOGO = "img/logo-proloco-fabbrico.png"
ROME = ZoneInfo("Europe/Rome")


def load(name):
    with open(os.path.join(ROOT, "content", name + ".json"), encoding="utf-8") as f:
        return json.load(f)


S = load("sito")
NEXT = load("prossimo")
EV = load("eventi")
ART = load("articoli")["articoli"]
DIR = load("direttivo")
DOCS = load("documenti")["documenti"]
LOT = load("lotteria")
PZ = load("piazza")
ASS = load("associazione")

MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"]
CAT = {"Avvisi ai soci": "soci", "Trasparenza": "trasparenza", "Eventi": "eventi", "Notizie": "notizie"}
COLORE = {"grande": "big", "azzurro": "sky", "scuro": "ink", "bianco": ""}


def data_it(iso):
    d = date.fromisoformat(str(iso)[:10])
    return f"{d.day} {MESI[d.month - 1]} {d.year}"


def t(x):
    """testo sicuro per l'HTML"""
    return e(str(x or ""), quote=False)


def a(x):
    """valore sicuro per un attributo"""
    return e(str(x or ""), quote=True)


def safe_url(u):
    u = str(u or "").strip()
    return u if re.match(r"^(https?://|mailto:|img/|documenti/|#|[a-z0-9_-]+\.html)", u) else ""


ART.sort(key=lambda x: str(x.get("data", "")), reverse=True)

# ------------------------------------------------------------------ icone (disegnate a tratto, stesso stile)
def icon(path, fill=False):
    f = 'fill="currentColor" stroke="none"' if fill else 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
    return f'<svg class="ico" viewBox="0 0 24 24" {f} aria-hidden="true">{path}</svg>'

I = {
    "arrow": icon('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    "menu": icon('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    "camera": icon('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'),
    "people": icon('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.4M18 14.4c1.8.8 3 2.6 3 4.6"/>'),
    "news": icon('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5M8 16h3"/>'),
    "sun": icon('<path d="M7 18a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 18 18z"/><path d="M5 3.5l1 1.2M2.5 8H4"/>'),
    "pin": icon('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
    "mail": icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'),
    "doc": icon('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
    "download": icon('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    "clock": icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    "phone": icon('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
}

SOCIAL = [
    ("Instagram", S.get("instagram_nome", ""), S.get("instagram"), "camera"),
    ("Facebook", S.get("facebook_nome", ""), S.get("facebook"), "people"),
    ("La Piazza", "Il giornale del paese", PZ.get("link"), "news"),
    ("Meteo", "Previsioni per Fabbrico", "https://www.3bmeteo.com/meteo/fabbrico/", "sun"),
]


def social_cards(cls="social"):
    out = []
    for name, sub, url, ic in SOCIAL:
        if not safe_url(url):
            continue
        out.append(f'<a class="{cls}-card" href="{a(url)}"><span class="{cls}-ico">{I[ic]}</span><span><strong>{t(name)}</strong><small>{t(sub)}</small></span></a>')
    return "\n".join(out)


# ------------------------------------------------------------------ parti comuni
def analytics():
    code = re.sub(r"[^a-z0-9-]", "", str(S.get("goatcounter", "")).lower())
    if not code:
        return ""
    return f'<script data-goatcounter="https://{code}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>\n'


def head(title, desc, path, extra=""):
    url = BASE + path
    return f'''<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
{extra}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t(title)}</title>
<meta name="description" content="{a(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Pro Loco Fabbrico">
<meta property="og:title" content="{a(title)}">
<meta property="og:description" content="{a(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}{LOGO}">
<meta property="og:locale" content="it_IT">
<meta name="theme-color" content="#0B3C78">
<link rel="icon" type="image/png" href="{LOGO}">
<link rel="preload" href="fonts/montserrat.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="css/style.css">
<script>document.documentElement.classList.add('js')</script>
{analytics()}</head>'''


def social_icons(cls):
    links = [("Instagram", S.get("instagram"), "camera"), ("Facebook", S.get("facebook"), "people")]
    return f'<div class="{cls}">' + "".join(f'<a href="{a(u)}" aria-label="{n}" title="{n}">{I[ic]}<span>{n}</span></a>' for n, u, ic in links if safe_url(u)) + "</div>"


def header(home):
    h = "" if home else "index.html"
    links = [("Eventi", f"{h}#eventi"), ("Lotteria", f"{h}#lotteria"), ("Notizie", "archivio.html"),
             ("La Piazza", f"{h}#lapiazza"), ("Chi siamo", f"{h}#associazione"), ("Contatti", "#contatti")]
    nav = "\n".join(f'<a href="{u}">{x}</a>' for x, u in links)
    return f'''<a class="skip" href="#contenuto">Vai al contenuto</a>
<header class="site-header">
<div class="wrap header-row">
<a class="brand" href="index.html" aria-label="Pro Loco Fabbrico, home">
<img src="{LOGO}" alt="" width="78" height="60">
<span class="brand-text"><strong>Pro Loco Fabbrico</strong><span>APS · Fabbrico (RE)</span></span>
</a>
<button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" aria-label="Apri il menu">{I["menu"]}</button>
<nav class="nav" id="menu" aria-label="Menu principale">
{nav}
{social_icons("nav-social")}
<a class="btn btn-sky" href="{h}#tesseramento">Diventa socio</a>
</nav>
</div>
</header>'''


def footer():
    mail = a(S.get("email"))
    return f'''<footer class="site-footer" id="contatti">
<div class="wrap">
<div class="footer-top">
<div class="reveal">
<span class="eyebrow light">Contatti</span>
<h2>Scrivici, rispondiamo volentieri.</h2>
<a class="mail" href="mailto:{mail}">{t(S.get("email"))}</a>
</div>
<div class="footer-social reveal d1">
<span class="footer-label">Seguici</span>
<div class="social-grid">
{social_cards()}
</div>
</div>
</div>
<div class="footer-info reveal">
<div>{I["pin"]}<span><small>Sede</small>{t(S.get("sede"))}</span></div>
<div>{I["clock"]}<span><small>Quando ci trovi</small>{t(S.get("orari"))}</span></div>
<div>{I["phone"]}<span><small>Telefono</small>{t(S.get("telefono"))}</span></div>
</div>
<svg class="wordmark" viewBox="0 0 1000 170" aria-hidden="true"><text x="0" y="150" textLength="1000" lengthAdjust="spacingAndGlyphs">Fabbrico</text></svg>
<div class="legal">
<span>© {datetime.now(ROME).year} Pro Loco Fabbrico APS · Associazione di Promozione Sociale · {t(S.get("sede"))} · C.F. {t(S.get("codice_fiscale"))}</span>
<span><a href="index.html#trasparenza">Trasparenza</a> · <a href="privacy.html">Privacy e cookie</a></span>
</div>
</div>
</footer>
<script src="js/main.js"></script>
</body>
</html>
'''


def page(name, title, desc, body_class, main, extra_head=""):
    html = head(title, desc, "" if name == "index.html" else name, extra_head) + f'\n<body class="{body_class}">\n' + header(body_class == "home") + "\n" + main.strip() + "\n\n" + footer()
    with open(os.path.join(ROOT, name), "w", encoding="utf-8") as f:
        f.write(html)
    print("scritto", name)


def initials(n):
    return "".join(w[0] for w in str(n).split()[:2]).upper()


def post_card(p, extra=""):
    key = CAT.get(p.get("categoria"), "notizie")
    url = safe_url(p.get("file")) or safe_url(p.get("link")) or "archivio.html"
    return f'''<a class="post reveal{extra}" href="{a(url)}" data-cat="{key}">
<span class="meta"><span>{data_it(p["data"])}</span><span class="pill">{t(p.get("categoria"))}</span></span>
<h3>{t(p.get("titolo"))}</h3>
<p>{t(p.get("riassunto"))}</p>
<span class="more">Leggi {I["arrow"]}</span>
</a>'''


# ------------------------------------------------------------------ prossimo evento
def next_info():
    if not NEXT.get("attivo"):
        return None
    try:
        start = datetime.fromisoformat(str(NEXT["inizio"])).replace(tzinfo=ROME)
    except (KeyError, ValueError):
        start = None
    return start


START = next_info()
SHOW_NEXT = bool(NEXT.get("attivo"))
GIORNI = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"]
if START:
    NEXT["giorno"] = NEXT.get("giorno") or f"{GIORNI[START.weekday()]} {START.day} {MESI[START.month - 1]}"
    NEXT["orario"] = NEXT.get("orario") or f"dalle {START:%H:%M}"


def thumb(path, width=600):
    """crea una versione leggera della locandina (serve Pillow, installato dalla pubblicazione automatica)"""
    src = os.path.join(ROOT, path)
    if not path or not os.path.exists(src):
        return path
    base, _ = os.path.splitext(path)
    out = f"{base}-{width}.jpg"
    dst = os.path.join(ROOT, out)
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return out
    try:
        from PIL import Image
        im = Image.open(src).convert("RGB")
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(dst, quality=80, optimize=True, progressive=True)
        return out
    except Exception as err:  # senza Pillow si usa l'immagine originale
        print("anteprima non creata:", err)
        return path


def next_section():
    if not SHOW_NEXT:
        return ""
    target = START.isoformat() if START else ""
    maps = "https://www.google.com/maps/search/?api=1&amp;query=" + re.sub(r"\s+", "+", f'{NEXT.get("luogo", "")} {NEXT.get("comune", "")}'.strip())
    poster = ""
    big = safe_url(NEXT.get("locandina"))
    small = thumb(big) if big else ""
    if big:
        poster = f'''<a class="poster reveal" href="{a(big)}" aria-label="Apri la locandina">
<img src="{a(small)}" alt="{a(NEXT.get("descrizione_locandina"))}" width="600" height="848" loading="lazy">
</a>'''
    countdown = ""
    if target:
        countdown = f'''<div class="countdown reveal d2" data-target="{target}">
<div><b data-unit="d">–</b><small>giorni</small></div>
<div><b data-unit="h">–</b><small>ore</small></div>
<div><b data-unit="m">–</b><small>minuti</small></div>
<div><b data-unit="s">–</b><small>secondi</small></div>
</div>'''
    dl = f'<a class="btn btn-outline" href="{a(big)}" download>{I["download"]} Locandina</a>' if big else ""
    return f'''<section class="section next" id="prossimo">
<div class="wrap next-grid{' no-poster' if not big else ''}">
{poster}
<div class="next-info">
<span class="eyebrow reveal">Prossimo evento</span>
<h2 class="reveal d1">{t(NEXT.get("titolo"))} <span>{t(NEXT.get("titolo_colorato"))}</span></h2>
<div class="when reveal d2">
<div><small>Quando</small><strong>{t(NEXT.get("giorno"))}</strong><span>{t(NEXT.get("orario"))}</span></div>
<div><small>Dove</small><strong>{t(NEXT.get("luogo"))}</strong><span>{t(NEXT.get("comune"))}</span></div>
<div><small>Com’è</small><strong>{t(NEXT.get("tipo"))}</strong></div>
</div>
{countdown}
<div class="actions reveal d3">
<a class="btn btn-navy" href="{maps}">{I["pin"]} Come arrivare</a>
{dl}
</div>
<div class="follow reveal">
<span>Foto e aggiornamenti della serata:</span>
<div class="follow-links">
<a href="{a(S.get("instagram"))}">{I["camera"]} Instagram</a>
<a href="{a(S.get("facebook"))}">{I["people"]} Facebook</a>
</div>
</div>
</div>
</div>
</section>'''


# ------------------------------------------------------------------ home
def field(id, label, typ="text", size="", ac="", req=True):
    cls = f"field {size}".strip()
    star = ' <span class="req" aria-hidden="true">*</span>' if req else ""
    acs = f' autocomplete="{ac}"' if ac else ""
    return f'<div class="{cls}"><label for="{id}">{label}{star}</label><input id="{id}" name="{id}" type="{typ}"{acs}{" required" if req else ""}></div>'


def choice(name, val, label, checked=False):
    return f'<label class="choice"><input type="radio" name="{name}" value="{val}"{" checked" if checked else ""}>{label}</label>'


def check(id, label, req=False):
    star = ' <span class="req" aria-hidden="true">*</span>' if req else ""
    return f'<label class="check" for="{id}"><input id="{id}" name="{id}" type="checkbox"{" required" if req else ""}><span>{label}{star}</span></label>'


def step(n, title, inner, note=""):
    nt = f'<p class="note">{note}</p>' if note else ""
    return f'<fieldset class="step reveal"><legend><span>{n}</span>{title}</legend><div class="grid">{nt}{inner}</div></fieldset>'


def home():
    events = EV.get("eventi", [])
    names = ([f'{NEXT.get("titolo")} {NEXT.get("titolo_colorato")} · {NEXT.get("etichetta", "").split("·")[-1].strip()}'] if SHOW_NEXT else []) + [ev.get("titolo") for ev in events] + ["Lotteria", "La Piazza", "Tesseramento"]
    marquee = "".join(f"<span>{t(n)}</span>" for n in names)
    sticker = f'<a class="sticker" href="#prossimo"><small>Prossimo evento</small><strong>{t(NEXT.get("etichetta"))}</strong></a>' if SHOW_NEXT else ""
    hero_btn = f'<a class="btn btn-sky" href="#prossimo">Il prossimo evento {I["arrow"]}</a>' if SHOW_NEXT else f'<a class="btn btn-sky" href="#eventi">Il calendario {I["arrow"]}</a>'

    ev_html = "\n".join(f'''<article class="event {COLORE.get(ev.get("colore"), "")} reveal{' d1' if i % 2 else ''}">
<span class="month">{t(ev.get("mese"))}</span>
<h3>{t(ev.get("titolo"))}</h3>
<p>{t(ev.get("testo"))}</p>
{'<span class="pill pill-red">Da definire</span>' if ev.get("da_definire") else ''}
</article>''' for i, ev in enumerate(events))
    confirmed = sum(1 for ev in events if not ev.get("da_definire"))
    members = len(DIR.get("cariche", [])) + len(DIR.get("consiglieri", []))
    posts = "\n".join(post_card(p, f" d{i}") for i, p in enumerate(ART[:3]))
    board = "\n".join(f'<div class="member"><span class="avatar" aria-hidden="true">{initials(m["nome"])}</span><span><small>{t(m["ruolo"])}</small><strong>{t(m["nome"])}</strong></span></div>' for m in DIR.get("cariche", []))
    docs = "\n".join(doc_row(d) for d in DOCS)
    tags = "".join(f'<span class="pill">{t(x)}</span>' for x in PZ.get("sezioni", []))
    q = t(S.get("quota"))

    form = f'''<form class="form" action="#tesseramento" method="post">
{step(1, "Tipo di iscrizione", '<div class="choices">' + choice("tipo", "privato", "Persona", True) + choice("tipo", "impresa", "Impresa") + choice("tipo", "associazione", "Associazione") + '</div><div class="choices">' + choice("categoria", "ordinario", "Socio ordinario", True) + choice("categoria", "sostenitore", "Socio sostenitore (quota libera in più)") + '</div>', "Quota annuale: " + t(S.get("quote_dettaglio")))}
{step(2, "I tuoi dati", field("nome", "Nome", ac="given-name") + field("cognome", "Cognome", ac="family-name") + field("nascita_luogo", "Luogo di nascita") + field("nascita_data", "Data di nascita", "date") + field("cf", "Codice fiscale", size="full"))}
{step(3, "Residenza e contatti", field("indirizzo", "Via e numero civico", size="full", ac="street-address") + field("cap", "CAP", size="small", ac="postal-code") + field("comune", "Comune", ac="address-level2") + field("provincia", "Provincia", size="third", ac="address-level1") + field("telefono", "Telefono", "tel", ac="tel") + field("email", "Email", "email", ac="email"))}
{step(4, "Solo per i minorenni", field("genitore", "Nome e cognome del genitore o tutore", size="full", req=False) + field("genitore_cf", "Codice fiscale del genitore", size="full", req=False), "I soci minorenni si iscrivono con il consenso di un genitore, che vota in assemblea al loro posto.")}
{step(5, "Pagamento", '<div class="choices">' + choice("pagamento", "contanti", "In contanti alla consegna della tessera", True) + choice("pagamento", "bonifico", "Bonifico: IBAN " + t(S.get("iban"))) + '</div>')}
{step(6, "Consensi", '<div class="checks">' + check("statuto", 'Ho letto lo <a href="#trasparenza">statuto</a> e ne condivido le finalità', True) + check("privacy", 'Ho letto l’<a href="privacy.html">informativa privacy</a> e acconsento al trattamento dei miei dati', True) + check("foto", "Acconsento alla pubblicazione di foto e video degli eventi in cui compaio") + check("newsletter", "Voglio ricevere via email le novità della Pro Loco e de La Piazza") + check("volontario", "Mi piacerebbe dare una mano come volontario agli eventi") + '</div>')}
<div class="submit-row">
<button class="btn btn-sky" type="submit">Invia la richiesta {I["arrow"]}</button>
<span>La domanda viene approvata dal Consiglio Direttivo.</span>
</div>
<p class="form-notice" id="avviso-modulo" role="status" tabindex="-1" hidden>Le iscrizioni online apriranno a breve. Nel frattempo scrivi a <a href="mailto:{a(S.get("email"))}?subject=Tesseramento">{t(S.get("email"))}</a>.</p>
</form>'''

    main = f'''<main id="contenuto">
<section class="hero">
<div class="wrap hero-grid">
<div class="hero-text">
<span class="eyebrow light reveal">Dal {t(ASS.get("anno_fondazione"))} per il nostro paese</span>
<h1 class="reveal d1">{t(S.get("hero_titolo"))} <span class="accent">{t(S.get("hero_titolo_colorato"))}</span></h1>
<p class="lead reveal d2">{t(S.get("hero_testo"))}</p>
<div class="actions reveal d3">
{hero_btn}
<a class="btn btn-ghost" href="#tesseramento">Diventa socio</a>
</div>
<div class="hero-social reveal d3"><span>Seguici</span>{social_icons("social-pills")}</div>
</div>
<div class="hero-art reveal d2">
<div class="arch"><img src="{LOGO}" alt="Logo della Pro Loco Fabbrico" width="440" height="340"></div>
{sticker}
</div>
</div>
</section>

<div class="marquee" aria-hidden="true"><div class="marquee-track">{marquee}{marquee}</div></div>

{next_section()}

<section class="section" id="eventi">
<div class="wrap">
<div class="stats">
<div class="stat reveal"><strong>{len(events)}</strong><span>eventi nel calendario {t(EV.get("anno"))}</span></div>
<div class="stat reveal d1"><strong>{len(LOT.get("premi", []))}</strong><span>premi nella lotteria {t(LOT.get("premi_anno"))}</span></div>
<div class="stat reveal d2"><strong>{members}</strong><span>volontari nel direttivo</span></div>
<div class="stat reveal d3"><strong>{t(ASS.get("anno_fondazione"))}</strong><span>l’anno in cui siamo nati</span></div>
</div>
<div class="section-head">
<div class="reveal"><span class="eyebrow">Calendario {t(EV.get("anno"))}</span><h2>Un anno di feste.</h2></div>
<p class="reveal d1">{t(EV.get("sottotitolo"))}</p>
</div>
<div class="events">
{ev_html}
</div>
</div>
</section>

<section class="section tight" id="lotteria">
<div class="wrap">
{ticket(home=True)}
</div>
</section>

<section class="section tight" id="notizie">
<div class="wrap">
<div class="section-head">
<div class="reveal"><span class="eyebrow">Bacheca</span><h2>Ultimi articoli</h2></div>
<a class="btn btn-outline reveal d1" href="archivio.html">Tutti gli articoli {I["arrow"]}</a>
</div>
<div class="posts">
{posts}
</div>
</div>
</section>

<section class="section tight" id="lapiazza">
<div class="wrap">
<div class="piazza reveal">
<div class="paper-mock" aria-hidden="true">
<div class="mast">La Piazza</div>
<div class="sub">Il giornale di Fabbrico</div>
<div class="img"></div>
<div class="lines"><i></i><i></i><i></i></div>
</div>
<div class="copy">
<span class="eyebrow">Il giornale del paese</span>
<div class="masthead">La Piazza</div>
<p>{t(PZ.get("testo"))}</p>
<div class="tags">{tags}</div>
<div class="row">
<a class="btn btn-navy" href="{a(PZ.get("link"))}">Leggi La Piazza online {I["arrow"]}</a>
<span><strong>Prossima uscita:</strong> {t(PZ.get("prossima_uscita"))}</span>
</div>
</div>
</div>
</div>
</section>

<section class="section tight" id="associazione">
<div class="wrap about">
<div class="text">
<span class="eyebrow reveal">Chi siamo</span>
<h2 class="reveal d1">Un gruppo di volontari, aperto a tutti.</h2>
<p class="reveal">{t(ASS.get("testo"))}</p>
<p class="small reveal">{t(ASS.get("nota"))}</p>
<h3 class="board-title reveal">Il consiglio direttivo</h3>
<div class="board reveal">
{board}
</div>
<p class="council reveal"><strong>Consiglieri:</strong> {t(", ".join(DIR.get("consiglieri", [])))}.</p>
</div>
<aside class="join reveal d2" id="socio">
<h3>Diventa socio o volontario</h3>
<ol><li>Scrivici o passa a un nostro evento</li><li>Compila il modulo online</li><li>Versa la quota annuale di {q}</li></ol>
<p>Possono iscriversi anche i non residenti, come soci ordinari o sostenitori. Vuoi solo dare una mano? Puoi entrare come volontario anche senza essere socio.</p>
<a class="btn btn-navy" href="#tesseramento">Compila il modulo {I["arrow"]}</a>
</aside>
</div>
</section>

<section class="section signup on-dark" id="tesseramento">
<div class="wrap">
<span class="eyebrow reveal">Tesseramento</span>
<h2 class="reveal d1">Iscriviti alla Pro Loco.</h2>
<p class="intro reveal d2">Bastano 3 minuti. Compila il modulo e ti contatteremo per consegnarti la tessera. I campi con <span class="req">*</span> sono obbligatori.</p>
{form}
</div>
</section>

<section class="section" id="trasparenza">
<div class="wrap docs">
<div class="reveal">
<span class="eyebrow">Trasparenza</span>
<h2>Documenti dell’associazione.</h2>
<p class="lead">Bilanci, rendiconti e contributi pubblici ricevuti, come previsto per gli enti del Terzo settore.</p>
</div>
<div class="doc-list reveal d1">
{docs}
</div>
</div>
</section>
</main>'''
    page("index.html", "Pro Loco Fabbrico – Eventi, lotteria e tesseramento",
         "Pro Loco Fabbrico APS: il prossimo evento, il calendario, la Lotteria di Idea Verde, La Piazza, il tesseramento e i contatti.",
         "home", main)


def doc_row(d):
    url = safe_url(d.get("file")) or safe_url(d.get("link"))
    kind = "PDF" if url else "Da caricare"
    href = url or "#trasparenza"
    return f'<a class="doc" href="{a(href)}"><span class="ico-box">{I["doc"]}</span><span>{t(d.get("titolo"))}</span><span class="kind">{kind}</span></a>'


def ticket(home):
    actions = f'''<div class="actions">
<a class="btn btn-sky" href="lotteria.html#estrazione">Numeri estratti {I["arrow"]}</a>
<a class="btn btn-ghost" href="lotteria.html#premi">Tutti i premi</a>
</div>''' if home else ""
    title = "Lotteria di Idea Verde" if home else f"Edizione {t(LOT.get('anno'))}"
    text = ("L’intero incasso viene ripartito tra le associazioni di volontariato di Fabbrico. I premi li offrono artisti, negozi e artigiani del paese."
            if home else f"I biglietti si trovano nei negozi e nelle attività di Fabbrico. L’elenco dei premi {t(LOT.get('anno'))} sarà pubblicato qui prima dell’inizio della vendita.")
    big = f'<div><div class="big-num">{len(LOT.get("premi", []))}</div><div class="big-cap">premi nel {t(LOT.get("premi_anno"))}</div></div>' if home else ""
    return f'''<div class="ticket reveal">
<div class="ticket-main">
<span class="eyebrow light">{"Solidarietà" if home else "Prossima edizione"}</span>
<h2>{title}</h2>
<p>{text}</p>
{actions}
</div>
<div class="ticket-stub">
{big}
<dl>
<div><dt>Biglietti</dt><dd>Da {t(LOT.get("inizio_vendita"))} nei negozi di Fabbrico</dd></div>
<div><dt>Prezzo</dt><dd>{t(LOT.get("prezzo"))}</dd></div>
<div><dt>Estrazione</dt><dd>{t(LOT.get("estrazione"))}</dd></div>
</dl>
</div>
</div>'''


# ------------------------------------------------------------------ archivio
def archivio():
    keys = [("tutti", "Tutti", len(ART))] + [(k, l, sum(1 for p in ART if CAT.get(p.get("categoria")) == k)) for l, k in CAT.items()]
    filters = "\n".join(f'<button class="filter" type="button" data-cat="{k}" aria-pressed="{"true" if k == "tutti" else "false"}">{l} <span>{n}</span></button>' for k, l, n in keys if n)
    years = []
    for p in ART:
        y = str(p["data"])[:4]
        if not years or years[-1][0] != y:
            years.append((y, []))
        years[-1][1].append(p)
    yh = "\n".join(f'<section class="year"><h2>{y}</h2><div class="timeline">' + "\n".join(post_card(p) for p in ps) + '</div></section>' for y, ps in years)
    main = f'''<main id="contenuto">
<section class="page-hero">
<div class="wrap">
<span class="eyebrow light">Archivio</span>
<h1>Tutti gli articoli.</h1>
<p>Notizie, avvisi ai soci, eventi e documenti pubblicati dalla Pro Loco, dal più recente al più vecchio.</p>
</div>
</section>
<div class="content">
<div class="filters" role="group" aria-label="Filtra per categoria">
{filters}
</div>
{yh}
</div>
</main>'''
    page("archivio.html", "Archivio articoli – Pro Loco Fabbrico", "Tutti gli articoli della Pro Loco Fabbrico: avvisi ai soci, trasparenza, eventi e notizie.", "inner", main)


# ------------------------------------------------------------------ lotteria
def lotteria():
    nums = [str(n).strip() for n in LOT.get("numeri_estratti", []) if str(n).strip()]
    if nums:
        estr = '<ol class="numbers">' + "".join(f'<li><small>{i}° premio</small><b>{t(n)}</b></li>' for i, n in enumerate(nums, 1)) + "</ol>"
    else:
        estr = f'<p class="box reveal">I numeri vincenti verranno pubblicati qui subito dopo l’estrazione. Per informazioni sul ritiro dei premi scrivi a <a href="mailto:{a(S.get("email"))}?subject=Lotteria%20Idea%20Verde">{t(S.get("email"))}</a>.</p>'
    prizes = "\n".join(f'<li class="prize"><b>{i}</b><span>{t(p.get("premio"))}<small>Offerto da {t(p.get("offerto_da"))}</small></span></li>' for i, p in enumerate(LOT.get("premi", []), 1))
    main = f'''<main id="contenuto">
<section class="page-hero">
<div class="wrap">
<span class="eyebrow light">Solidarietà</span>
<h1>Lotteria di Idea Verde.</h1>
<p>L’intero incasso viene ripartito tra le associazioni di volontariato di Fabbrico. I premi sono offerti da artisti, negozi e artigiani del paese: grazie a tutti!</p>
</div>
</section>
<div class="content">
{ticket(home=False)}
<section id="estrazione">
<span class="eyebrow reveal">Estrazione</span>
<h2 class="title reveal">Numeri estratti</h2>
{estr}
</section>
<section id="premi">
<span class="eyebrow reveal">Edizione {t(LOT.get("premi_anno"))}</span>
<h2 class="title reveal">I {len(LOT.get("premi", []))} premi dell’ultima edizione</h2>
<ol class="prizes">
{prizes}
</ol>
</section>
</div>
</main>'''
    page("lotteria.html", "Lotteria di Idea Verde – Pro Loco Fabbrico",
         "Lotteria di Idea Verde della Pro Loco Fabbrico: biglietti, estrazione, numeri vincenti e premi. Il ricavato va alle associazioni di volontariato del paese.", "inner", main)


# ------------------------------------------------------------------ privacy
def privacy():
    def sec(title, body):
        return f"<h2>{title}</h2>{body}"

    def ul(items):
        return "<ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>"
    mail = f'<a href="mailto:{a(S.get("email"))}">{t(S.get("email"))}</a>'
    stats = ("Per contare le visite usiamo GoatCounter, un servizio di statistiche che non usa cookie e non raccoglie dati che permettano di identificarti: vediamo solo numeri complessivi (pagine viste, provenienza, tipo di dispositivo)."
             if S.get("goatcounter") else "Il sito non usa strumenti di statistica.")
    body = "".join([
        sec("Chi tratta i tuoi dati", f'<p>Titolare del trattamento è la <strong>Pro Loco Fabbrico APS</strong>, {t(S.get("sede"))}, C.F. {t(S.get("codice_fiscale"))}. Per qualsiasi richiesta: {mail}.</p>'),
        sec("Quali dati raccogliamo", ul([
            "<strong>Tesseramento:</strong> nome e cognome, luogo e data di nascita, codice fiscale, indirizzo, telefono, email; per i minorenni anche nome e codice fiscale di un genitore o tutore.",
            "<strong>Contatti:</strong> i dati che ci scrivi quando ci mandi una email.",
            f"<strong>Navigazione:</strong> il sito non usa cookie di profilazione. {stats} Il servizio che ospita il sito (GitHub Pages) può registrare l’indirizzo IP del tuo dispositivo per motivi tecnici e di sicurezza. I caratteri tipografici sono caricati dal sito stesso."])),
        sec("Perché li usiamo e su quale base", ul([
            "Gestire la tua iscrizione e il rapporto associativo (convocazioni, quote, tessera): è necessario per l’adesione all’associazione (art. 6.1.b GDPR).",
            "Tenere il libro soci e rispettare gli obblighi di legge e dello statuto, anche contabili e fiscali (art. 6.1.c GDPR).",
            "Pubblicare foto e video degli eventi in cui compari, inviarti le novità via email, contattarti come volontario: solo se ci dai il consenso, che puoi ritirare quando vuoi (art. 6.1.a GDPR)."])),
        sec("Chi può vederli", "<p>I dati sono trattati dai componenti del Consiglio Direttivo e dai volontari incaricati, solo per le finalità indicate. Non li vendiamo e non li cediamo ad altri, salvo quando lo richiede la legge. [INDICARE EVENTUALI ALTRI DESTINATARI, AD ESEMPIO UNPLI PER LA TESSERA O IL SERVIZIO USATO PER RACCOGLIERE I MODULI]</p>"),
        sec("Per quanto tempo li conserviamo", "<p>Per tutta la durata dell’iscrizione e, dopo, per il tempo richiesto dagli obblighi di legge. I dati legati a un consenso facoltativo vengono cancellati quando lo ritiri. [DA CONFERMARE CON IL DIRETTIVO]</p>"),
        sec("I tuoi diritti", f"<p>Puoi chiedere in ogni momento di vedere, correggere o cancellare i tuoi dati, limitarne l’uso, opporti al trattamento o riceverne una copia (artt. 15-22 GDPR), scrivendo a {mail}. Se ritieni che i tuoi dati siano trattati in modo non corretto puoi presentare reclamo al Garante per la protezione dei dati personali.</p>"),
    ])
    main = f'''<main id="contenuto">
<section class="page-hero">
<div class="wrap">
<span class="eyebrow light">Privacy e cookie</span>
<h1>Informativa sui dati.</h1>
<p>Come la Pro Loco Fabbrico usa i dati personali di chi visita il sito, ci scrive o si iscrive all’associazione. Ultimo aggiornamento: [DATA DI APPROVAZIONE]</p>
</div>
</section>
<div class="content prose">
{body}
</div>
</main>'''
    page("privacy.html", "Privacy e cookie – Pro Loco Fabbrico", "Informativa sul trattamento dei dati personali della Pro Loco Fabbrico APS.", "inner", main)


def notfound():
    main = f'''<main id="contenuto">
<section class="page-hero" style="padding-bottom:120px">
<div class="wrap">
<span class="eyebrow light">Errore 404</span>
<h1>Questa pagina non c’è.</h1>
<p>Forse il link è vecchio o l’indirizzo è cambiato. Riparti dalla home o guarda l’archivio degli articoli.</p>
<div class="actions" style="margin-top:32px">
<a class="btn btn-sky" href="index.html">Vai alla home {I["arrow"]}</a>
<a class="btn btn-ghost" href="archivio.html">Archivio articoli</a>
</div>
</div>
</section>
</main>'''
    page("404.html", "Pagina non trovata – Pro Loco Fabbrico", "La pagina cercata non esiste.", "inner", main,
         extra_head='<base href="/prolocofabbrico/">\n<meta name="robots" content="noindex">\n')


# ------------------------------------------------------------------ area admin
def placeholders():
    """trova i testi ancora da completare, scritti tra [PARENTESI QUADRE]"""
    found = []
    for name in sorted(os.listdir(os.path.join(ROOT, "content"))):
        if not name.endswith(".json"):
            continue
        txt = open(os.path.join(ROOT, "content", name), encoding="utf-8").read()
        for m in sorted(set(re.findall(r"\[[A-ZÀ-Ü€ ][^\]\n]{1,80}\]", txt))):
            found.append((name[:-5], m))
    return found


def admin():
    repo = "https://github.com/torneodelpretefavreg/prolocofabbrico"
    code = re.sub(r"[^a-z0-9-]", "", str(S.get("goatcounter", "")).lower())
    stats_card = (f'<a class="tool" href="https://{code}.goatcounter.com"><span class="tool-ico">{I["sun"]}</span><span><strong>Statistiche visite</strong><small>Visite, pagine più viste, da dove arrivano, telefono o computer. Si apre il pannello di GoatCounter.</small></span><b>Apri</b></a>'
                  if code else
                  f'<div class="tool off"><span class="tool-ico">{I["sun"]}</span><span><strong>Statistiche visite: da attivare</strong><small>Crea un account gratuito su goatcounter.com, poi scrivi il codice scelto nel pannello contenuti, alla voce Impostazioni del sito › Codice GoatCounter.</small></span></div>')
    todo = placeholders()
    todo_html = "".join(f'<li><span class="pill">{t(f)}</span> {t(m)}</li>' for f, m in todo) or "<li>Tutto completato.</li>"
    days = ""
    if SHOW_NEXT and START:
        days = f'<div class="stat"><strong data-days="{START.isoformat()}">–</strong><span>giorni a {t(NEXT.get("titolo"))}</span></div>'
    main = f'''<main id="contenuto">
<section class="page-hero">
<div class="wrap">
<span class="eyebrow light">Area admin</span>
<h1>Pannello della Pro Loco.</h1>
<p>Da qui si modifica il sito, si guardano le statistiche e si controlla cosa manca. Le modifiche salvate vanno online da sole in un paio di minuti.</p>
</div>
</section>
<div class="content admin">
<div class="stats admin-stats">
{days}
<div class="stat"><strong>{len(EV.get("eventi", []))}</strong><span>eventi in calendario</span></div>
<div class="stat"><strong>{len(ART)}</strong><span>articoli pubblicati</span></div>
<div class="stat"><strong>{len(todo)}</strong><span>dati ancora da completare</span></div>
</div>

<h2 class="title">Strumenti</h2>
<div class="tools">
<a class="tool" href="https://app.pagescms.org"><span class="tool-ico">{I["doc"]}</span><span><strong>Modifica i contenuti</strong><small>Prossimo evento, calendario, articoli, lotteria, direttivo, documenti, contatti e testi della home. Si entra con l’account GitHub.</small></span><b>Apri</b></a>
{stats_card}
<a class="tool" href="{repo}/actions"><span class="tool-ico">{I["clock"]}</span><span><strong>Stato della pubblicazione</strong><small>Ogni modifica ricostruisce il sito: qui vedi se è andata a buon fine (spunta verde) o se c’è un errore.</small></span><b>Apri</b></a>
<a class="tool" href="{repo}/commits/main"><span class="tool-ico">{I["news"]}</span><span><strong>Storico delle modifiche</strong><small>Chi ha cambiato cosa e quando. Ogni versione si può recuperare.</small></span><b>Apri</b></a>
<a class="tool" href="mailto:{a(S.get("email"))}"><span class="tool-ico">{I["mail"]}</span><span><strong>Posta della Pro Loco</strong><small>{t(S.get("email"))}</small></span><b>Scrivi</b></a>
</div>

<h2 class="title">Da completare</h2>
<p class="muted">Questi testi sono ancora tra parentesi quadre: compaiono così sul sito finché non vengono sostituiti.</p>
<ul class="todo">{todo_html}</ul>

<h2 class="title">Come si fa</h2>
<div class="prose">
<ul>
<li><strong>Cambiare il prossimo evento:</strong> Modifica i contenuti › Prossimo evento. Carica la locandina, scrivi data e ora d’inizio (servono al conto alla rovescia) e salva. Per nascondere la sezione togli la spunta “Mostra sul sito”.</li>
<li><strong>Pubblicare un articolo:</strong> Modifica i contenuti › Articoli › aggiungi una voce con data, titolo, categoria, riassunto e link (o un PDF caricato).</li>
<li><strong>Numeri estratti della lotteria:</strong> Modifica i contenuti › Lotteria › Numeri estratti, uno per riga nell’ordine dei premi.</li>
<li><strong>Se qualcosa va storto:</strong> nello Storico delle modifiche si può tornare alla versione precedente.</li>
</ul>
</div>
</div>
</main>'''
    page("admin.html", "Area admin – Pro Loco Fabbrico", "Pannello di gestione del sito della Pro Loco Fabbrico.", "inner admin-page", main,
         extra_head='<meta name="robots" content="noindex, nofollow">\n')


def sitemap():
    pages = ["", "archivio.html", "lotteria.html", "privacy.html"]
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{BASE}{p}</loc></url>\n" for p in pages) + "</urlset>\n")
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\nDisallow: /admin.html\n\nSitemap: {BASE}sitemap.xml\n")


if __name__ == "__main__":
    home()
    archivio()
    lotteria()
    privacy()
    notfound()
    admin()
    sitemap()
