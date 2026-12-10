# Pro Loco Fabbrico · sito pubblico

Sito statico della Pro Loco Fabbrico APS: HTML e CSS, senza WordPress e senza database.

## File

| File | A cosa serve |
|---|---|
| `index.html` | home: eventi 2027, Lotteria di Idea Verde, ultimi articoli, La Piazza, chi siamo, tesseramento, trasparenza, contatti |
| `archivio.html` | archivio di tutti gli articoli, con filtri per categoria |
| `lotteria.html` | Lotteria di Idea Verde: edizione 2027, numeri estratti, premi dell'ultima edizione |
| `privacy.html` | informativa privacy (bozza da far approvare al direttivo) |
| `404.html` | pagina mostrata quando un indirizzo non esiste |
| `css/style.css` | tutta la grafica del sito (colori, caratteri, impaginazione) |
| `js/main.js` | menu sul telefono, animazioni, filtri dell'archivio, avviso del modulo |
| `fonts/` | caratteri Montserrat, DM Sans e Gelasio (licenza OFL, caricati dal sito stesso) |
| `img/logo-proloco-fabbrico.png` | logo ufficiale (sfondo trasparente) |
| `sitemap.xml`, `robots.txt` | aiutano Google a trovare le pagine |
| `.nojekyll` | dice a GitHub Pages di pubblicare i file così come sono |

## Pubblicazione con GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → branch `main`, cartella `/ (root)` → Save.
Dopo un paio di minuti il sito è online su `https://torneodelpretefavreg.github.io/<nome-repository>/`.
Per usare `prolocofabbrico.it` aggiungi il dominio in Settings → Pages → Custom domain e aggiorna il DNS dal provider del dominio.
Quando si passa al dominio, cambiare anche l'indirizzo `https://torneodelpretefavreg.github.io/prolocofabbrico/` in `sitemap.xml`, `robots.txt` e nei tag `og:` e `canonical` delle pagine, e mettere `<base href="/">` in `404.html`.
**Prima di spegnere il vecchio WordPress** scaricare i PDF e le immagini degli articoli e del Rendiconto (oggi i link puntano ancora a `prolocofabbrico.it/wp-content/...`), metterli in una cartella `documenti/` e aggiornare i link.

## Aggiungere un articolo

In `archivio.html` copia un blocco `<a class="post" …>…</a>` in cima alla sezione dell'anno giusto, così resta in ordine dal più recente, e cambia data, categoria, titolo, testo e link.
L'attributo `data-cat` decide il filtro: `soci`, `trasparenza`, `eventi` oppure `notizie`. Aggiorna anche il numero tra parentesi sul pulsante del filtro.
In `index.html` aggiorna la sezione "Ultimi articoli" (id `notizie`), che mostra solo i 3 più recenti.

## Ancora da completare

Cerca nei file le parentesi quadre `[` `]`:

- codice fiscale, telefono, orari della sede
- quote associative, IBAN
- data di inizio vendita, prezzo dei biglietti e data dell'estrazione della lotteria 2027
- date di Idea Verde 2027
- statuto e modulo di adesione in PDF (sezione Trasparenza)
- nella privacy: data di approvazione, eventuali altri destinatari dei dati, tempi di conservazione

## Modulo di tesseramento

Il modulo è pronto nella grafica ma **non è ancora collegato** a un servizio che raccoglie le risposte: per ora, se lo si invia, compare un avviso con l'email della Pro Loco.
Quando arriva il modulo ufficiale, le domande vanno allineate e il form va collegato (ad esempio a un Google Form, che salva le risposte in un foglio Google) togliendo lo script in fondo a `index.html`.
