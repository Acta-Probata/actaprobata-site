Acta Probata — self-hosted OCR assets for /scan
================================================

This directory contains the OCR runtime used by https://actaprobata.org/scan/.
All files are served from the actaprobata.org origin; the tool makes no request
to a third-party CDN.

Files:
  worker.min.js                    tesseract.js 5.1.1 worker bundle
  tesseract-core*.js / *.wasm      tesseract.js-core 5.1.1 WebAssembly builds
  eng.traineddata.gz               English fast model, gzip-compressed

Sources and licences:
  tesseract.js 5.1.1
    Source: npm package tesseract.js (dist/worker.min.js)
    Licence: Apache License 2.0 — see LICENSE-tesseract.js.txt

  tesseract.js-core 5.1.1
    Source: npm package tesseract.js-core
    Licence: Apache License 2.0 — see LICENSE-tesseract-core.txt

  eng.traineddata (fast)
    Source: tesseract-ocr/tessdata_fast on GitHub (eng.traineddata), compressed
    with gzip -9 into eng.traineddata.gz
    Licence: Apache License 2.0 — see LICENSE-tessdata_fast.txt

Loading behaviour:
  The OCR module and these assets are loaded only after a visitor selects or
  drops an image in the photo tab. The path options workerPath, corePath and
  langPath are set to /ocr/ so every request stays on this origin.
