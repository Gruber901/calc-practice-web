# Makes the installed-app icons from public/icon.png (512x512, rounded square on a clear background).
# Run from the repo root (needs Pillow):  python scripts/app-icons.py .
#   pwa-192.png, pwa-512.png    the icon as is, for the manifest
#   pwa-maskable-512.png        full-bleed square, drawing shrunk into the safe circle (Android crops it)
#   apple-touch-icon.png        180x180 full-bleed square: iOS rounds the corners itself
import sys
from PIL import Image

root = sys.argv[1]
icon = Image.open(f"{root}/public/icon.png").convert("RGBA")
# The rounded square's own fill, taken from just inside its left edge.
fill = icon.getpixel((icon.width // 16, icon.height // 2))[:3]


def full_bleed(size: int, scale: float) -> Image.Image:
    """The icon over a square of its own colour, so no clear corners show."""
    out = Image.new("RGB", (size, size), fill)
    inner = round(size * scale)
    small = icon.resize((inner, inner), Image.LANCZOS)
    off = (size - inner) // 2
    out.paste(small, (off, off), small)
    # The rounded square's anti-aliased edge leaves a faint outline: paint near-fill pixels solid.
    px = out.load()
    for y in range(size):
        for x in range(size):
            if sum(abs(a - b) for a, b in zip(px[x, y], fill)) < 220:  # the drawing (white, green, yellow) is far brighter
                px[x, y] = fill
    return out


icon.resize((192, 192), Image.LANCZOS).save(f"{root}/public/pwa-192.png", optimize=True)
icon.save(f"{root}/public/pwa-512.png", optimize=True)
full_bleed(512, 0.78).save(f"{root}/public/pwa-maskable-512.png", optimize=True)
full_bleed(180, 1.08).save(f"{root}/public/apple-touch-icon.png", optimize=True)
print("fill", fill)
