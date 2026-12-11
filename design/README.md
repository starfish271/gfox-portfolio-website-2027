# Design files (for Figma)

Every screen of the site as an editable SVG. Each box is a rectangle, each line of text is a real text layer in the site fonts, and layers are named after the site's CSS classes (`hero__title`, `pill`, `pwin__bar`…), so you can find them in the code later.

```
design/
  design-guide.svg      starter design guide: colours, time-of-day palettes, type, buttons, panels, radius + shadow
  guide.html            the page that guide was made from (uses the real site CSS)
  screens/
    desktop-01…22       1440 × 900: hero (sunrise/day/night), zine, project window, room (scroll-in/day/sunset/night),
                        room project card, tapestry carousel, TV guide + channel, fridge, gallery, email, rug tools,
                        contact, about, secret blog, admin inbox
    mobile-01…10        390 × 844: hero, zine, room, project card, fridge, TV, contact, about, blog
  index.html            preview of all of them (open http://localhost:5173/design/ while the site is running)
```

## Into Figma

1. **Install the fonts first**, or Figma will swap them: [Inter Tight](https://fonts.google.com/specimen/Inter+Tight), [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif), [Space Mono](https://fonts.google.com/specimen/Space+Mono), [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker) (Download family, then double-click the .ttf files).
2. Drag the SVGs onto the Figma canvas (or File → Import). Each one comes in as a frame.
3. Select a frame and press **Shift + A** if you want auto-layout on parts of it, or just restyle the layers.

Things to know:
- **The 3D room is a flat picture** inside the room screens. Edit the room itself in Blender (see `../blender/`). The 2D buttons and panels on top of it are still editable.
- The words on the room walls, rugs and posters are drawn in code (`js/room/textures.js`); redesign them in Figma and send me (or rewrite) the new look.
- Text keeps its size, weight, letter spacing and colour, but wrapped paragraphs come in as one text layer **per line**.

## Making new SVGs after you change the site

With the site running locally, open any page, open the browser console and run:

```js
const m = await import('/tools/dom2svg.js');
m.downloadScreen('my-screen');
```

That saves whatever's on screen right now as `my-screen.svg`.

## Bringing a Figma design back to the site

Change the values in `css/style.css`: the colours and fonts are variables at the top (`--ink`, `--bg`, `--accent`, `--paper`, `--soft`, `--sans`…), and the time-of-day colours are `PAL` in `js/main.js`.
