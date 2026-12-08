#!/usr/bin/env python3
"""Build the Gumroad cover (1280x720) and thumbnail (600x600) for TrimGuard.

Art direction follows the app: ink slate bench, IBM Plex Sans for interface
text, IBM Plex Mono for every measurement, cyan/amber only as measurement
accents. The panel image is a real capture of the live app with a cover
spread loaded (assets/proof_canvas.png).
"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "..", "..", "fonts", "plex")
CANVAS = Image.open(os.path.join(HERE, "assets", "proof_canvas.png")).convert("RGB")
REPORT = Image.open(os.path.join(HERE, "assets", "proof_report.png")).convert("RGB")

SANS = lambda w, s: ImageFont.truetype(os.path.join(FONTS, f"IBMPlexSans-{w}.ttf"), s)
MONO = lambda w, s: ImageFont.truetype(os.path.join(FONTS, f"IBMPlexMono-{w}.ttf"), s)

INK = (15, 20, 24)
TEXT = (232, 236, 233)
DIM = (166, 176, 173)
FAINT = (140, 152, 149)
CYAN = (47, 191, 205)
MAGENTA = (226, 51, 127)
AMBER = (224, 164, 28)
LINE = (60, 74, 80)


def tracked(draw, xy, text, font, fill, tracking=0.0):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + tracking
    return x


def tracked_width(draw, text, font, tracking=0.0):
    return sum(draw.textlength(c, font=font) for c in text) + tracking * max(len(text) - 1, 0)


def grid(draw, box, step, color):
    x0, y0, x1, y1 = box
    x = x0
    while x <= x1:
        draw.line([(x, y0), (x, y1)], fill=color, width=1)
        x += step
    y = y0
    while y <= y1:
        draw.line([(x0, y), (x1, y)], fill=color, width=1)
        y += step


def mark(d, x, y, r, scale=1):
    d.ellipse([x - r, y - r, x + r, y + r], outline=CYAN, width=2 * scale)
    d.line([(x, y - r - 5 * scale), (x, y + r + 5 * scale)], fill=CYAN, width=2 * scale)
    d.line([(x - r - 5 * scale, y), (x + r + 5 * scale, y)], fill=CYAN, width=2 * scale)


def panel(c, xy, size, img, outline=LINE, pad=2):
    x, y = xy
    w, h = size
    d = ImageDraw.Draw(c)
    d.rectangle([x - pad, y - pad, x + w + pad, y + h + pad], fill=(28, 36, 41))
    c.paste(img.resize((w, h), Image.LANCZOS), (x, y))
    d.rectangle([x, y, x + w, y + h], outline=outline, width=2)
    return img


def build_cover(scale=2):
    W, H = 1280 * scale, 720 * scale
    c = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(c)

    grid(d, (0, 0, W, H), 40 * scale, (19, 26, 31))
    grid(d, (0, 0, W, H), 200 * scale, (23, 31, 36))

    M = 64 * scale
    mark(d, M + 13 * scale, 66 * scale, 13 * scale, scale)
    d.text((M + 38 * scale, 50 * scale), "TrimGuard", font=SANS("SemiBold", 27 * scale), fill=TEXT)

    f_top = MONO("Medium", 12 * scale)
    label = "KDP PAPERBACK PREFLIGHT"
    lw = tracked_width(d, label, f_top, 3.0 * scale)
    tracked(d, (W - M - lw, 56 * scale), label, f_top, DIM, 3.0 * scale)
    d.line([(M, 108 * scale), (W - M, 108 * scale)], fill=(38, 49, 55), width=1 * scale)

    # Headline
    f_h = SANS("SemiBold", 52 * scale)
    d.text((M, 136 * scale), "Catch the cover", font=f_h, fill=TEXT)
    d.text((M, 194 * scale), "before KDP does.", font=f_h, fill=TEXT)

    f_lead = SANS("Regular", 17 * scale)
    y = 274 * scale
    for ln in ("Spine width, cover size and margin minimums",
               "from KDP's own rules, then the guides drawn",
               "over your PDF, page by page."):
        d.text((M, y), ln, font=f_lead, fill=DIM)
        y += 25 * scale

    # Measurement rows
    f_m = MONO("Regular", 12 * scale)
    rows = [
        ("SPINE", "page count \u00d7 caliper \u00b7 0.002252 in"),
        ("COVER", "2 \u00d7 trim + spine + 0.25 in bleed"),
        ("GUIDES", "trim \u00b7 bleed \u00b7 margin \u00b7 safe \u00b7 spine"),
        ("EXPORT", "margins fixed to 0.5 in, print ready PDF"),
    ]
    y = 368 * scale
    for k, v in rows:
        d.rectangle([M, y + 7 * scale, M + 8 * scale, y + 9 * scale], fill=CYAN)
        tracked(d, (M + 20 * scale, y), k, f_m, CYAN, 1.2 * scale)
        d.text((M + 92 * scale, y - 1 * scale), v, font=f_m, fill=(198, 207, 203))
        y += 26 * scale

    # Price
    py = 498 * scale
    d.line([(M, py - 10 * scale), (M + 232 * scale, py - 10 * scale)], fill=(44, 56, 62), width=1 * scale)
    d.text((M - 3 * scale, py + 4 * scale), "$9", font=MONO("Medium", 62 * scale), fill=TEXT)
    d.text((M + 104 * scale, py + 16 * scale), "launch price,", font=SANS("Medium", 16 * scale), fill=TEXT)
    d.text((M + 104 * scale, py + 38 * scale), "one-time license", font=SANS("Medium", 16 * scale), fill=DIM)

    # Footer
    f_ft = MONO("Regular", 12 * scale)
    d.text((M, 650 * scale), "onnellab.com/trimguard", font=f_ft, fill=FAINT)
    note = "nothing is uploaded"
    nw = tracked_width(d, note, f_ft, 1.0 * scale)
    tracked(d, (W - M - nw, 650 * scale), note, f_ft, FAINT, 1.0 * scale)

    # Panel: the proof canvas from the live app
    pw = 540 * scale
    ph = round(pw / (CANVAS.width / CANVAS.height))
    px, py2 = 668 * scale, 130 * scale
    panel(c, (px, py2), (pw, ph), CANVAS)

    f_c = MONO("Regular", 12 * scale)
    d.text((px, py2 + ph + 14 * scale), "Cover spread 17.367 \u00d7 11.250 in \u00b7 matches the spec",
           font=f_c, fill=(158, 169, 166))

    lx = px
    ly = py2 + ph + 40 * scale
    for name, col in (("trim", MAGENTA), ("bleed", CYAN), ("safe text", AMBER)):
        d.rectangle([lx, ly + 5 * scale, lx + 16 * scale, ly + 8 * scale], fill=col)
        d.text((lx + 24 * scale, ly - 2 * scale), name, font=f_c, fill=(130, 141, 138))
        lx += 104 * scale

    # Page report strip: the measured row behind the caption.
    rw = 540 * scale
    rh = round(rw / (REPORT.width / REPORT.height))
    ry = ly + 32 * scale
    panel(c, (px, ry), (rw, rh), REPORT)

    return c.resize((1280, 720), Image.LANCZOS)


def build_thumb(scale=2):
    W = H = 600 * scale
    c = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(c)
    grid(d, (0, 0, W, H), 40 * scale, (19, 26, 31))
    grid(d, (0, 0, W, H), 200 * scale, (23, 31, 36))

    M = 46 * scale
    mark(d, M + 12 * scale, 52 * scale, 11 * scale, scale)
    d.text((M, 76 * scale), "TrimGuard", font=SANS("SemiBold", 60 * scale), fill=TEXT)

    f_s = MONO("Medium", 13 * scale)
    tracked(d, (M + 2 * scale, 154 * scale), "KDP COVER & MARGIN PREFLIGHT", f_s, CYAN, 2.0 * scale)

    pw = 508 * scale
    ph = round(pw / (CANVAS.width / CANVAS.height))
    py = 190 * scale
    panel(c, (M, py), (pw, ph), CANVAS)

    f_p = MONO("Medium", 40 * scale)
    d.text((M - 2 * scale, 536 * scale), "$9", font=f_p, fill=TEXT)
    d.text((M + 72 * scale, 546 * scale), "launch price", font=SANS("Medium", 15 * scale), fill=DIM)

    f_u = MONO("Regular", 11 * scale)
    uw = tracked_width(d, "onnellab.com/trimguard", f_u, 0.6 * scale)
    tracked(d, (W - M - uw, 550 * scale), "onnellab.com/trimguard", f_u, FAINT, 0.6 * scale)

    return c.resize((600, 600), Image.LANCZOS)


if __name__ == "__main__":
    build_cover().save(os.path.join(HERE, "gumroad_cover_1280x720.png"))
    build_thumb().save(os.path.join(HERE, "gumroad_thumb_600x600.png"))
    print("ok")
