# Corsa – note tecniche
- `fb.js` è generato da `fb-src.js` con: `npm i firebase@13.4.0 esbuild && npx esbuild fb-src.js --bundle --minify --format=iife --target=es2019 --outfile=../fb.js`
- Stesso progetto Firebase e stesso account dell'app Menu; dati in `users/{uid}/corsa/stato` (o nel campo `corsa` di `users/{uid}` se le regole non permettono la sottoraccolta).
- `calc.js` contiene ritmi, km, descrizioni e tapis roulant: si prova con node (`require('./calc.js')`).
