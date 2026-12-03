"""Gallery thumbnails for the web app, drawn by the desktop app's own graph widgets.

Run from the desktop project root with its Python:
    python ../calc-practice-web/scripts/export_thumbnails.py
Hand-made overrides (assets/thumbnails/<id>.png) are copied as they are; every other
visible graph is laid out at the desktop's THUMB_SIZE off-screen and its canvas grabbed,
the same way app/screens/graphs.py makes them.
"""
import os
import shutil
import sys
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
sys.path.insert(0, os.getcwd())

from PySide6.QtCore import Qt  # noqa: E402
from PySide6.QtWidgets import QApplication  # noqa: E402

from app.graph_registry import GRAPHS  # noqa: E402
from app.screens.graphs import THUMB_DIR, THUMB_SIZE  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "public" / "thumbnails"


def grab_plot(w):
    """The widget's `canvas`, or the box around all its matplotlib canvases."""
    if hasattr(w, "canvas"):
        return w.canvas.grab()
    from matplotlib.backends.backend_qtagg import FigureCanvasQTAgg
    rect = None
    for c in w.findChildren(FigureCanvasQTAgg):
        r = c.geometry().translated(c.parentWidget().mapTo(w, c.parentWidget().rect().topLeft()))
        rect = r if rect is None else rect.united(r)
    return w.grab(rect) if rect is not None else w.grab()


def main():
    app = QApplication.instance() or QApplication(sys.argv)  # noqa: F841
    OUT.mkdir(parents=True, exist_ok=True)
    for entry in GRAPHS:
        if entry.factory is None:
            continue
        target = OUT / f"{entry.id}.png"
        override = THUMB_DIR / f"{entry.id}.png"
        if override.exists():
            shutil.copyfile(override, target)
            print("copied", target.name)
            continue
        w = entry.factory()
        w.setAttribute(Qt.WA_DontShowOnScreen, True)
        w.resize(*THUMB_SIZE)
        w.show()
        QApplication.processEvents()
        pix = grab_plot(w)
        w.close()
        w.deleteLater()
        if not pix.save(str(target)):
            sys.exit(f"couldn't save {target}")
        print("drew", target.name, pix.width(), "x", pix.height())


if __name__ == "__main__":
    main()
