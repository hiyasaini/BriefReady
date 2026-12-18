// Copies the OCR engine (tesseract.js), its English language data and the PDF renderer worker
// into public/ocr, so scanned documents are read in the browser from this site itself:
// no CDN, and the file never leaves the user's device. Runs automatically after npm install.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "public", "ocr");
const nm = (...p) => path.join(root, "node_modules", ...p);
const copies = [
  [nm("tesseract.js", "dist", "worker.min.js"), "worker.min.js"],
  [nm("pdfjs-dist", "build", "pdf.worker.min.mjs"), "pdf.worker.min.mjs"],
  [nm("@tesseract.js-data", "eng", "4.0.0_best_int", "eng.traineddata.gz"), "lang/eng.traineddata.gz"],
  ...["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"].map((f) => [nm("tesseract.js-core", f), `core/${f}`]),
];
let n = 0;
for (const [from, to] of copies) {
  if (!fs.existsSync(from)) continue; // optional variants differ between versions
  const dest = path.join(out, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(from, dest);
  n++;
}
if (n < 4) {
  console.error("copy-ocr-assets: OCR files are missing from node_modules. Run npm install again.");
  process.exit(1);
}
console.log(`copy-ocr-assets: ${n} files copied to public/ocr`);
