# Launch checklist

## Done

- Static app: `index.html`, `assets/styles.css`, `assets/app.js`. pdf.js 3.11.174 and pdf-lib 1.17.1 from cdnjs, both deferred. No server, no build step.
- KDP figures follow the Paperback Submission Guidelines: calipers 0.002252 white and standard color, 0.0025 cream, 0.002347 premium color; cover = 2 x trim + spine + 0.25 in bleed; interior bleed page = trim + 0.125 in wide, + 0.25 in tall; gutter and outside margin table by page count; barcode zone 2 x 1.2 in.
- Preflight measured against real KDP files: 52 page interior at 8.500 x 11.000 in, cover at 17.367 x 11.250 in detected as a cover spread. Fixed export: 52 pages at 8.625 x 11.25 in with the page content moved 9 pt onto the trim. Cover template: 1250.43 x 810 pt PDF and 5210 x 3375 PNG.
- Gumroad product published on 2026-12-08 at `akinstun.gumroad.com/l/trimguard-pro` (product `eryscy`), **$9 launch price**, refund policy No refunds allowed, product_id `sxgzFjgAHvcxcwRrGkIBOQ==`, License key block in the content so every sale issues a key. The app verifies with `/v2/licenses/verify` using `product_id`. Cover `gumroad_cover_1280x720.png` and thumbnail `gumroad_thumb_600x600.png` are built by `make_cover.py` from a live capture of the app (`assets/proof_canvas.png`, `assets/proof_report.png`).
- Memory record: `onnellab-memory` project `trimguard`, key `mvp-live-status-and-gumroad-licensing`.

## Live

- `https://onnellab.com/trimguard/` (Pages on branch `main`, `/ (root)`). `onnellab.github.io/trimguard/` 301s here because the account has a custom domain on the user site.
- Checked on the live address: cover PDF detected as a cover spread with the guides drawn, report row and header aligned, no console errors, license verify against Gumroad answers a wrong key with "That key was not recognised".

## Waiting on the account owner

1. After the first real sale, confirm the positive license path with the buyer key. Wrong keys and demo mode were tested; a valid key needs one purchase.

## Gumroad note

`/v2/licenses/verify` answers a licence that does not exist with HTTP 404 and a JSON body `{"success":false,...}`, so the client must read the body before treating a non 200 as a transport failure.

## Next

- The receipt content still links `https://onnellab.github.io/trimguard/`, which 301s to the live address. Replace it with `https://onnellab.com/trimguard/` when the receipt is next edited.
