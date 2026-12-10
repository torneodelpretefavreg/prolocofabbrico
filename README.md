# Pro Loco Fabbrico · sito pubblico

Sito della Pro Loco Fabbrico APS: <https://torneodelpretefavreg.github.io/prolocofabbrico/>
Area admin: <https://torneodelpretefavreg.github.io/prolocofabbrico/admin.html>

## Come si modifica

I testi **non** si cambiano negli `.html`: stanno nei file della cartella `content/`.
Il modo comodo è il pannello **Pages CMS** (<https://app.pagescms.org>): si entra con l’account GitHub, si sceglie questo repository e si modificano i contenuti con dei moduli (prossimo evento, calendario, articoli, lotteria, direttivo, documenti, La Piazza, Chi siamo, contatti).

Ogni salvataggio fa partire da solo il lavoro **“Costruisci e pubblica il sito”** (scheda *Actions*): ricostruisce le pagine e le mette online in un paio di minuti.

## Prima configurazione (una volta sola)

1. **Pubblicazione automatica:** Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
2. **Pannello di modifica:** apri <https://app.pagescms.org>, entra con GitHub e autorizza l’accesso al repository `prolocofabbrico`. Per far entrare altri volontari usa la funzione di invito di Pages CMS.
3. **Statistiche (facoltative):** crea un account gratuito su <https://www.goatcounter.com>, scegli un codice (es. `prolocofabbrico`) e scrivilo nel pannello in *Impostazioni e contatti → Codice GoatCounter*. Le statistiche si vedono su `https://<codice>.goatcounter.com`. GoatCounter non usa cookie.

## File

| Cartella / file | A cosa serve |
|---|---|
| `content/*.json` | tutti i contenuti del sito (modificabili dal pannello) |
| `img/`, `documenti/` | immagini e PDF caricati dal pannello |
| `build/build.py` | costruisce le pagine HTML dai contenuti |
| `css/style.css`, `js/main.js`, `fonts/` | grafica, piccole interazioni e caratteri (licenza OFL) |
| `.pages.yml` | configurazione del pannello Pages CMS |
| `.github/workflows/costruisci-sito.yml` | ricostruzione e pubblicazione automatica |
| `index.html`, `archivio.html`, `lotteria.html`, `privacy.html`, `404.html`, `admin.html` | pagine generate: non modificarle a mano |

Per provare in locale: `pip install pillow` e poi `python3 build/build.py`.

## Ancora da fare

- I dati tra parentesi quadre (l’elenco aggiornato è nell’area admin).
- Copiare in `documenti/` i PDF che oggi sono ancora sul vecchio WordPress e aggiornare i link dal pannello.
- Collegare il modulo di tesseramento a un servizio che raccolga le risposte, poi togliere l’avviso in `js/main.js`.
- Passaggio al dominio `prolocofabbrico.it`: Settings → Pages → Custom domain, aggiornare il DNS e la variabile `BASE` in `build/build.py`, e il `<base href>` della pagina 404.
