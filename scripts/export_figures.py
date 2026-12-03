"""Draws every lesson figure with the desktop app's own matplotlib code and writes
public/figures/<key>.png plus src/figures.json ({"<lesson>/<block index>": {file, w, h}}).

Run from this folder with the desktop app's Python:  python scripts/export_figures.py
(DESKTOP=path overrides ../free_coding_project). Re-run after figures change.
"""
import hashlib
import json
import os
import struct
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
DESKTOP = Path(os.environ.get("DESKTOP", WEB.parent / "free_coding_project")).resolve()
sys.path.insert(0, str(DESKTOP))
os.chdir(DESKTOP)

from app.content import store                      # noqa: E402
from app.styles import PALETTE                     # noqa: E402
from app.widgets.figures import render_png_bytes   # noqa: E402

DPI = 200            # sharp on high-DPI screens; shown at 100-dpi size (w, h below)
BASE_DPI = 100
OUT = WEB / "public" / "figures"


def png_size(data):
    w, h = struct.unpack(">II", data[16:24])
    return w, h


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest, written = {}, set()
    for lesson_id, data in store().lessons.items():
        for i, b in enumerate(data.get("blocks", [])):
            spec = b.get("figure")
            if not spec:
                continue
            bg = PALETTE["paper"] if b.get("type") == "figure" else None
            png = render_png_bytes(spec, dpi=DPI, bg=bg)
            name = hashlib.md5(png).hexdigest()[:16] + ".png"
            if name not in written:
                (OUT / name).write_bytes(png)
                written.add(name)
            w, h = png_size(png)
            manifest[f"{lesson_id}/{i}"] = {"file": name, "w": round(w * BASE_DPI / DPI),
                                            "h": round(h * BASE_DPI / DPI)}
    for old in OUT.glob("*.png"):
        if old.name not in written:
            old.unlink()
    (WEB / "src" / "figures.json").write_text(json.dumps(manifest, indent=1))
    print(f"{len(manifest)} figures, {len(written)} files")


if __name__ == "__main__":
    main()
