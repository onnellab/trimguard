# Launch checklist

## Done

- Static app: `index.html`, `assets/styles.css`, `assets/app.js`. pdf.js 3.11.174 and pdf-lib 1.17.1 from cdnjs, both deferred. No server, no build step.
- KDP figures follow the Paperback Submission Guidelines: calipers 0.002252 white and standard color, 0.0025 cream, 0.002347 premium color; cover = 2 x trim + spine + 0.25 in bleed; interior bleed page = trim + 0.125 in wide, + 0.25 in tall; gutter and outside margin table by page count; barcode zone 2 x 1.2 in.
- Preflight measured against real KDP files: 52 page interior at 8.500 x 11.000 in, cover at 17.367 x 11.250 in detected as a cover spread. Fixed export: 52 pages at 8.625 x 11.25 in with the page content moved 9 pt onto the trim. Cover template: 1250.43 x 810 pt PDF and 5210 x 3375 PNG.
- Gumroad product drafted: `akinstun.gumroad.com/l/trimguard-pro`, $14, product_id `sxgzFjgAHvcxcwRrGkIBOQ==`, License key block in the content so every sale issues a key. The app verifies with `/v2/licenses/verify` using `product_id`.
- Memory record: `onnellab-memory` project `trimguard`, key `mvp-live-status-and-gumroad-licensing`.

## Waiting on the account owner

1. Turn on Pages: `https://github.com/onnellab/trimguard/settings/pages` -> Source: Deploy from a branch -> Branch `main`, folder `/ (root)` -> Save.
   The account custom domain redirects every project site, so the address will be `https://onnellab.com/trimguard/` (`onnellab.github.io/trimguard/` 301s to it).
2. Decide whether to publish the Gumroad product. It stays a draft until then, and a draft shows "This product is not currently for sale".
3. After the first real sale, confirm the positive license path with the buyer key. Wrong keys and demo mode were tested; a valid key needs one purchase.

## Nice to have before publishing

- Product cover image (1280 x 720) and thumbnail (600 x 600). Best made from a real screenshot of the app with a cover PDF loaded.
- Product URL in the receipt content: set to the live address once Pages is on.
