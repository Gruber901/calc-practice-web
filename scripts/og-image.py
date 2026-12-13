# Redraws public/og-image.png, the 1200x630 picture shown in link previews.
# Run from the repo root (needs Pillow):  python scripts/og-image.py .
"""Draw the 1200x630 link-preview image: icon, name and tagline on the left, two graph thumbnails on the right."""
import sys
from PIL import Image, ImageDraw, ImageFont

root = sys.argv[1]
W, H = 1200, 630
BG, TEXT, MUTED, ACCENT, PROGRESS = "#1c1c1c", "#f3f3f3", "#a3a3a3", "#6aabff", "#fddc5c"

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
semi = lambda s: ImageFont.truetype(f"{root}/src/assets/fonts/OpenSans-SemiBold.ttf", s)
reg = lambda s: ImageFont.truetype(f"{root}/src/assets/fonts/OpenSans-Regular.ttf", s)

def rounded(im, r):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.size[0] - 1, im.size[1] - 1), r, fill=255)
    return mask

# Left column
x = 72
icon = Image.open(f"{root}/public/icon-300.png").convert("RGBA").resize((128, 128), Image.LANCZOS)
img.paste(icon, (x, 84), icon)
d.text((x, 240), "Calculus", font=semi(76), fill=TEXT)
d.text((x, 326), "Practice", font=semi(76), fill=TEXT)
d.text((x, 438), "Free lessons, flashcards, quizzes", font=reg(30), fill=MUTED)
d.text((x, 478), "and interactive graphs for Calc 1 & 2", font=reg(30), fill=MUTED)
d.rectangle((x, 546, x + 64, 552), fill=PROGRESS)

# Right column: two thumbnails as cards, the back one offset up and right.
def card(name, box_w, box_h):
    t = Image.open(f"{root}/public/thumbnails/{name}.png").convert("RGB")
    s = max(box_w / t.width, box_h / t.height)
    t = t.resize((round(t.width * s), round(t.height * s)), Image.LANCZOS)
    l, u = (t.width - box_w) // 2, (t.height - box_h) // 2
    return t.crop((l, u, l + box_w, u + box_h))

for name, (cx, cy) in [("unit-circle", (680, 64)), ("taylor-builder", (640, 254))]:
    c = card(name, 480, 316)
    shadow = Image.new("RGBA", (c.width, c.height), (0, 0, 0, 150))
    img.paste(shadow, (cx + 10, cy + 14), rounded(c, 18))
    framed = Image.new("RGB", (c.width + 8, c.height + 8), ACCENT if name == "taylor-builder" else "#383838")
    img.paste(framed, (cx - 4, cy - 4), rounded(framed, 22))
    img.paste(c, (cx, cy), rounded(c, 18))

img.save(f"{root}/public/og-image.png", optimize=True)
print("saved", img.size)
