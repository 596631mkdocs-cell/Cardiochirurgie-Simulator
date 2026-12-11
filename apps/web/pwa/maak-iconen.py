# Regenerate: python3 apps/web/pwa/maak-iconen.py apps/web/pwa  (needs Pillow). UI round U6a.
# Draw the app icon: a dark monitor square with one green ECG complex (original design).
from PIL import Image, ImageDraw
import sys
out = sys.argv[1]
BG = (12, 16, 21); LINE = (61, 220, 132); RIM = (40, 48, 58)
def trace(x0, x1, ymid, amp):
    w = x1 - x0
    pts = [(0, 0), (0.18, 0), (0.22, -0.10), (0.26, 0), (0.36, 0), (0.39, 0.12), (0.44, -1.0), (0.49, 0.32), (0.52, 0), (0.62, 0), (0.70, -0.22), (0.78, 0), (1, 0)]
    return [(x0 + px * w, ymid + py * amp) for px, py in pts]
def icon(size, maskable=False, rounded=True):
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable or not rounded:
        d.rectangle([0, 0, S, S], fill=BG)
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=BG, outline=RIM, width=int(S * 0.012))
    m = 0.24 if maskable else 0.14
    d.line(trace(S * m, S * (1 - m), S * 0.56, S * (0.30 if maskable else 0.38)), fill=LINE, width=int(S * 0.045), joint='curve')
    return im.resize((size, size), Image.LANCZOS)
icon(192).save(f'{out}/icon-192.png')
icon(512).save(f'{out}/icon-512.png')
icon(512, maskable=True).save(f'{out}/icon-maskable-512.png')
icon(180, rounded=False).convert('RGB').save(f'{out}/apple-touch-icon.png')
