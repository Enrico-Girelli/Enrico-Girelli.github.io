# Dispensa – note tecniche
- Gemella di `freezer`, ma con sportelli (senza ripiani) e senza date: niente scadenze, per scelta.
- `fb.js` è generato da `fb-src.js` con: `npm i firebase@13.4.0 esbuild && npx esbuild fb-src.js --bundle --minify --format=iife --target=es2019 --outfile=../fb.js`. Stessa versione di Firebase di Menu di casa: condividono la memoria offline.
- Accesso e famiglia sono quelli di Menu di casa. Nessuna regola nuova: i dati stanno in `households/{hid}/tabs/dispensa`.
- Documento: `file:"dispensa"`, `fr.{id}` = `{n nome sportello, o ordine, s {idsottosezione: {n, o}}}`, `items.{id}` = `{d id sportello, s id sottosezione o "" (assente nelle voci più vecchie), n nome, q quantità o null}`, `fin.{id}` = finiti da ricomprare `{d, s, n, c true se si contava, t millisecondi}`, `names` = nomi già usati. I finiti stanno fuori da `items`, così la Spesa non li dà per presenti. Mai salvare una mappa vuota con `merge`: azzera il campo.
- Legge (e non scrive mai) `tabs/app~Ingredienti~N` per suggerire gli stessi nomi usati dalla Spesa.
- `avviso-spesa.py`: aggiunge l'avviso «In dispensa» ai sorgenti di Menu di casa. Da lanciare solo dove stanno quei sorgenti.
- A ogni pubblicazione aumentare la versione in `sw.js` (nome della cache e `?v=`) e in `index.html` (`?v=`).
