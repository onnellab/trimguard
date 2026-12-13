# TrimGuard

Browser side print spec and preflight for KDP paperbacks. Part of ONNELLAB's paid utility work, kept apart from `onnellab.github.io` on purpose.

Live: https://onnellab.github.io/trimguard/

## What it does

- KDP spine, full cover size, interior page size with and without bleed, gutter and outside margin minimums, from trim size, page count and paper caliper. Calipers follow KDP's published figures: white 0.002252 in, cream 0.0025 in, standard color 0.002252 in, premium color 0.002347 in.
- Draws the cover spread or interior page as a proof sheet with bleed, trim, fold, safe and barcode guides.
- Reads a print ready PDF in the tab with pdf.js, measures every page box, and overlays the guides. No upload, no server.
- Reports the ink bounds of the visible page and the effective DPI of the largest image on it.
- Pro (Gumroad license key, $9 launch price, one time): guides on every page, fix all pages into a 0.5 in safe area as a new PDF, and 300 DPI cover templates as PDF and PNG.

## Stack

Static: `index.html`, `assets/styles.css`, `assets/app.js`. pdf.js 3.11.174 and pdf-lib 1.17.1 from cdnjs, both deferred. License check calls `https://api.gumroad.com/v2/licenses/verify` and stores the key in `localStorage`.

## Search

`index.html` carries the title, description, keywords, canonical, OpenGraph and Twitter card tags, plus two JSON-LD blocks: `SoftwareApplication` (free check and the $9 Pro offer) and `FAQPage` for the five questions in the on-page `#guide` section. When a question is added or its answer changes, change both the visible copy and the matching `acceptedAnswer` text, or the structured data stops describing the page.

Bump the `?v=` on `assets/styles.css` and `assets/app.js` when either file changes, so returning visitors do not keep the old copy.

## Local check

Open `index.html` over HTTP (GitHub Pages, or any static server). `file://` will not load the PDF worker.

## Rules used

- Paperback Submission Guidelines: https://kdp.amazon.com/en_US/help/topic/G201857950
- Create a Paperback Cover: https://kdp.amazon.com/en_US/help/topic/G201953020
- Barcodes: https://kdp.amazon.com/en_US/help/topic/G5HDYGP4BXLX4RUW

Text safe zones are TrimGuard's own recommendation (0.625 in inside the cover trim, 0.5 in inside the page trim) and are wider than KDP's 0.25 in minimum. The tool says so on screen.
