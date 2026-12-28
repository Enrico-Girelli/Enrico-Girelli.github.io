# Freezer – note tecniche
- `fb.js` è generato da `fb-src.js` con: `npm i firebase@13.4.0 esbuild && npx esbuild fb-src.js --bundle --minify --format=iife --target=es2019 --outfile=../fb.js`. Tenere la stessa versione di Firebase di Menu di casa: condividono la memoria offline.
- Accesso e famiglia sono quelli di Menu di casa (`users/{uid}.hid`). Non servono regole nuove: i dati stanno in `households/{hid}/tabs/freezer`.
- Documento: `file:"freezer"`, `fr.{id}` = `{n nome, c numero cassetti, o ordine}`, `items.{id}` = `{d "idfreezer-cassetto", n nome, q quantità o null, t "AAAA-MM-GG" o ""}`, `names` = nomi già usati.
- Finiti: `done.{"k "+nome normalizzato}` = `{n nome, d ultimo cassetto, t data in cui è finito}`. Fuori da `items`, così Menu di casa non li conta come presenti. "Elimina" toglie la voce senza metterla nei finiti.
- Le modifiche toccano solo la voce interessata, così due persone possono lavorare insieme.
- A ogni pubblicazione aumentare la versione in `sw.js` (nome della cache e `?v=`) e in `index.html` (`?v=`).
