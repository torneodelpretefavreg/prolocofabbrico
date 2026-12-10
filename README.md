# Pro Loco Fabbrico · sito pubblico

- Sito: <https://torneodelpretefavreg.github.io/prolocofabbrico/>
- Area riservata: <https://torneodelpretefavreg.github.io/prolocofabbrico/admin.html> (si entra con l’utente del gestionale del direttivo)

## Come funziona

I contenuti del sito (prossimo evento, calendario, articoli, lotteria, direttivo, documenti, La Piazza, Chi siamo, contatti) stanno nel **Firebase della Pro Loco** (progetto `proloco-fabbrico`, lo stesso del gestionale), nella collezione `sito_contenuti`.

- Dall’**area riservata** il direttivo li modifica: appena salvati, il sito li mostra (le pagine li leggono da Firebase).
- Ogni 30 minuti GitHub ricostruisce le pagine con i contenuti nuovi (`build/build.mjs`), così Google le legge e il sito funziona anche se Firebase non risponde. La copia di riserva dei contenuti è in `content/*.json`.
- **Statistiche**: il sito conta le visite in `sito_stats` (un documento al giorno, solo contatori, senza cookie né dati personali). I grafici sono nell’area riservata.
- **Tesseramento**: il modulo salva le richieste in `sito_iscrizioni`; nell’area riservata si vedono, si cambia lo stato, si stampano e si esportano in CSV.
- **Newsletter**: le iscrizioni (dal piè di pagina o dal modulo di tesseramento) vanno in `sito_newsletter`; nell’area riservata si esportano o si copiano per la Ccn.
- **Locandine e PDF** caricati dall’area riservata stanno in `sito_media` (le immagini vengono ridotte nel browser; PDF fino a 700 KB). Alla ricostruzione vengono salvati in `img/media/`.

## Regole di Firebase (da fare una volta)

Le regole di sicurezza per il sito sono in `firebase/regole-sito.rules`. Vanno **aggiunte** (non sostituite) a quelle già pubblicate per il gestionale:
Console Firebase → progetto *proloco-fabbrico* → Firestore Database → Regole → incolla il blocco prima delle ultime due `}` → Pubblica.
Senza queste regole il sito mostra la copia di riserva, ma statistiche, modulo di tesseramento e newsletter non salvano nulla.

## File

| Cartella / file | A cosa serve |
|---|---|
| `js/render.js` | disegna le pagine; lo usano sia la ricostruzione su GitHub sia il browser |
| `js/main.js` | menu, animazioni, conto alla rovescia, contenuti da Firebase, statistiche, moduli |
| `js/admin.js` | area riservata |
| `build/build.mjs` | legge i contenuti da Firebase e scrive le pagine HTML (`node build/build.mjs`, oppure `--offline`) |
| `content/*.json` | copia di riserva dei contenuti |
| `firebase/regole-sito.rules` | regole di sicurezza da aggiungere in Firebase |
| `css/style.css`, `fonts/`, `img/` | grafica, caratteri (licenza OFL), immagini |
| `.github/workflows/costruisci-sito.yml` | ricostruzione e pubblicazione automatica |
| `*.html` | pagine generate: non modificarle a mano |

## Ancora da fare

- I dati tra parentesi quadre (l’elenco aggiornato è nella Panoramica dell’area riservata).
- Modulo ufficiale di tesseramento: quando arriva, la scheda stampabile delle richieste diventerà il PDF del modulo compilato.
- Copiare dal vecchio WordPress i PDF ancora collegati lì (si caricano dall’area riservata, sezione Documenti o Articoli).
- Dominio `prolocofabbrico.it`: Settings → Pages → Custom domain, aggiornare il DNS, la costante `BASE` in `js/render.js` e il `<base href>` della pagina 404.
