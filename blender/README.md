# 3D files (for Blender)

```
blender/
  room.blend          the whole loft, with every texture packed in and a camera matching the site's view
  room.glb            the same loft as glTF (opens in Blender, Spline, Sketchfab, etc.)
  objects/*.glb       each furniture piece on its own, centred at the origin:
                      bed, bedTable, aspen, starLamp, window, rack, rack-tote, rack-jacket, rack-blank,
                      couch, mochi, sideTableL, sideTableR, zineTable, zine, tv, plant, kitchen, fridge, island
```

Made with Blender 4.2. In `room.blend` everything sits under one `room` empty, grouped the way the site builds it, with a named empty for each piece (`bed`, `couch`, `tv`…). (Up is Z in Blender and Y on the site; the importer/exporter converts that for you.)

## Swapping in your own model

1. Model or remodel a piece (start from `objects/bed.glb` or the same piece in `room.blend` so the size is right).
2. Select it and use **File → Export → glTF 2.0**: Format *glTF Binary (.glb)*, Include *Selected Objects*, and tick *Apply Modifiers*. Keep it under ~5 MB.
3. Save it in `assets/models/`, e.g. `assets/models/bed.glb`.
4. In `js/content.js` → `OBJECTS`, add `model: 'assets/models/bed.glb'` to that piece. (Garments are in `RACK`.)
5. The site scales it to the old piece's size and puts it in the same spot. To nudge it, open the site with `?edit` on the end of the address.

Scans (Polycam, Luma, Scaniverse, KIRI) and SketchUp models work the same way once they're saved as .glb.

**Things that are live on the site, not baked models:** the bed sheet, tapestry and both rugs are cloth physics, the TV screen and fridge door are drawn on the fly, and the wall words are textures. You can restyle them in Blender for renders, but on the site they're changed in `js/room/build.js` and `js/room/textures.js`.

## Re-exporting the room after you change the site

Open the site with `?edit` on the end (for example `http://localhost:5173/?edit`), scroll to the room, and click **EXPORT FOR BLENDER**. It downloads `room.glb` plus one file per object.
