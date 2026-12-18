# BORI Conference Room – Manuscript Gallery

A small static site about the framed manuscripts in the main conference room of the Bhandarkar Oriental Research Institute. Guests scan the QR code below a frame to see the manuscript, its details, and its text and translation.

**Live site:** https://bhandarkar-oriental-research-insititute.github.io/bori-conference-room/

Each manuscript has its own page. Point each frame's QR code at it: `…/bori-conference-room/#ms-1` through `#ms-5`. The root URL lists them all.

## Layout

```
manuscripts/ms-1/
  original.jpg       the photo as taken
  image.jpg          the straightened photo shown on the site
  manuscript.json    title, details, description, transcription, translation
build.py             turns the JSON files into data.js (run after every edit)
tools/deskew.py      straightens the photos, using the frame corners in each JSON
```

## Updating a manuscript

1. Edit `manuscripts/ms-N/manuscript.json`. In the transcription and translation, a line that is only `[Label]` shows as a small heading, and a blank line starts a new paragraph.
2. Run `python build.py`. It needs no extra packages.
3. Commit and push. GitHub Pages serves the files from `main` as they are.

To add a manuscript, make a new folder `ms-6` with an `original.jpg` and a `manuscript.json`; its `id` must match the folder name. Never change an id after its QR code is printed.

## Re-straightening a photo

The `photo` block in each JSON gives the frame's corners in `original.jpg`, in pixels: `inner` is where the wood meets the mount, and `outer` is the outside of the frame. Corners go top-left, top-right, bottom-right, bottom-left. Adjust them, then run:

```
pip install -r tools/requirements.txt
python tools/deskew.py ms-3
python build.py
```

## About the texts

The current transcriptions and translations are draft readings made from the photographs, for the Institute's scholars to review. Each page shows this in its `status` note. Update or remove the note once a text has been checked.
