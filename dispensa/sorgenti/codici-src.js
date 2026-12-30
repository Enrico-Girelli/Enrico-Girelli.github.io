// Lettore di codici a barre per i telefoni che non ne hanno uno proprio (iPhone). Si carica solo quando serve.
import { readBarcodes, prepareZXingModule } from "zxing-wasm/reader";
const base = new URL("./", document.currentScript.src).href;
prepareZXingModule({ overrides: { locateFile: f => base + f } });
window.CODICI = { read: async img => (await readBarcodes(img, { formats: ["EAN13", "EAN8", "UPCA"], tryHarder: true, maxNumberOfSymbols: 1 })).filter(r => r.isValid).map(r => r.text)[0] || null };
