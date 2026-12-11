# Hero photo prep

These scripts made `assets/img/hero/hero-plate.webp` (the dome with the hole cut out and you filled in)
and `hero-me.webp` (just you) from `hero-photo-animation/IMG_7467.jpeg`.
The numbers inside (`split.py` rim ellipse, `plate.py` centre) are tuned to that photo.

```bash
sips -s format jpeg -Z 2000 ../../hero-photo-animation/IMG_7467.jpeg --out src.jpg
swift mask.swift src.jpg mask.png                 # macOS subject cut-out (Vision)
pip install pillow numpy opencv-python-headless   # once, in a venv
python split.py                                   # separates you from the hole's tube
python plate.py                                   # fills behind you, makes the hole transparent
cwebp -q 82 -alpha_q 100 -resize 1200 1600 plate.png  -o ../../assets/img/hero/hero-plate.webp
cwebp -q 86 -alpha_q 100 -resize 1200 1600 person.png -o ../../assets/img/hero/hero-me.webp
```

`plate.py` prints the hole's centre and radii; copy them into `HOLE` at the top of `js/hero.js`.
