"""Straighten the photo of each framed manuscript.

For every manuscripts/<id>/manuscript.json this reads the "photo" block:

    "photo": {
      "original": "original.jpg",
      "inner": [[x, y], [x, y], [x, y], [x, y]],   # where the wood meets the mount
      "outer": [[x, y], [x, y], [x, y], [x, y]]    # outside edge of the wooden frame
    }

Corners are pixel positions in the original photo, in the order top-left,
top-right, bottom-right, bottom-left. If the frame runs off the edge of the
photo, give the outer corner at the photo's edge.

It maps the inner corners to a true rectangle (removing the skew and
perspective of a hand-held phone photo), keeps a band of the wooden frame
around it, and writes manuscripts/<id>/image.jpg.

Needs OpenCV:  pip install -r tools/requirements.txt
Usage:         python tools/deskew.py            (all manuscripts)
               python tools/deskew.py ms-3       (just one)
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent / "manuscripts"
OUTPUT = "image.jpg"


def side_lengths(q):
    tl, tr, br, bl = q
    return (np.linalg.norm(tr - tl), np.linalg.norm(br - bl),
            np.linalg.norm(bl - tl), np.linalg.norm(br - tr))


def deskew(folder: Path) -> None:
    meta = json.loads((folder / "manuscript.json").read_text(encoding="utf-8"))
    photo = meta["photo"]
    src = cv2.imread(str(folder / photo["original"]))
    if src is None:
        raise SystemExit(f"{folder.name}: cannot read {photo['original']}")
    inner = np.array(photo["inner"], dtype=np.float32)
    outer = np.array(photo["outer"], dtype=np.float32)

    top, bottom, left, right = side_lengths(inner)
    w, h = (top + bottom) / 2, (left + right) / 2
    rect = np.array([[0, 0], [w, 0], [w, h], [0, h]], dtype=np.float32)
    H = cv2.getPerspectiveTransform(inner, rect)

    # How much frame survives on each side once straightened; keep the
    # thinnest of them all round so the border is even and never runs off
    # the photo.
    o = cv2.perspectiveTransform(outer[None], H)[0]
    margin = min(-o[0][1], -o[1][1],          # top
                 o[2][1] - h, o[3][1] - h,    # bottom
                 -o[0][0], -o[3][0],          # left
                 o[1][0] - w, o[2][0] - w)    # right
    margin = max(0.0, margin - 1)

    shift = np.array([[1, 0, margin], [0, 1, margin], [0, 0, 1]], dtype=np.float64)
    size = (int(round(w + 2 * margin)), int(round(h + 2 * margin)))
    out = cv2.warpPerspective(src, shift @ H, size, flags=cv2.INTER_LANCZOS4,
                              borderMode=cv2.BORDER_REPLICATE)
    cv2.imwrite(str(folder / OUTPUT), out, [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(f"{folder.name}: {size[0]}x{size[1]} (frame band {margin:.0f}px)")


def main(ids):
    folders = [ROOT / i for i in ids] if ids else sorted(p for p in ROOT.iterdir() if (p / "manuscript.json").exists())
    for f in folders:
        deskew(f)


if __name__ == "__main__":
    main(sys.argv[1:])
