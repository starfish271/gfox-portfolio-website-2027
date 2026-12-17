/* =====================================================================
   MY WORLD: everything inside the 3D loft lives in this one file.

   ▸ Project cards      → ROOM_PROJECTS  (what opens when you click things)
   ▸ Stair links        → STAIRS
   ▸ TV channels        → TV_CHANNELS
   ▸ Gallery frames     → GALLERY
   ▸ Tapestry carousel  → TAPESTRY
   ▸ Clothing rack      → RACK
   ▸ Furniture + scans  → OBJECTS  (where things sit, and your .glb files)
   ▸ Wall words         → WALL_TEXT

   HOW TO ADD A 3D SCAN
   1. Export it as .glb (Polycam, Luma, Scaniverse, KIRI, SketchUp → glTF, Blender).
   2. Drop it in assets/models/
   3. Set `model: 'assets/models/your-file.glb'` on the matching OBJECTS entry.
      It is scaled to fit the placeholder's size automatically.
   4. Open the site with ?edit on the end (e.g. localhost:5173/?edit) to drag
      it into place, then copy the numbers it gives you back into here.

   HOW TO ADD PICTURES / VIDEOS
   Put files in assets/img/ or assets/video/ and use the path, e.g.
   images: ['assets/img/wings-1.jpg', 'assets/img/wings-2.jpg']
   ===================================================================== */

/* ---------- PROJECT CARDS ----------
   Fields (all optional except id + title):
   kind, year, role, tools[], color, paper, blurb, images[],
   video    → YouTube / Vimeo link or an .mp4 path, shown at the top
   embed    → any web page to show inside the card (a demo, a p5 sketch…)
   details: { overview, process[], outcome, links[{label,url}] }
   demos[]  → [{ label, url }] interactive demos, shown as an embedded tab
   status   → e.g. 'coming soon' */
export const ROOM_PROJECTS = [
  /* --- bed sheet --- */
  {
    id: 'thermo-textiles',
    title: 'Color-Changing Textiles',
    kind: 'E-textiles final project',
    year: '2026',
    role: 'Weaver + engineer',
    tools: ['Thermochromic yarn', 'Resistive thread', 'ESP32', 'MOSFET'],
    color: '#ff9e7a', paper: '#ffe9e0',
    blurb: 'Woven swatches with heating thread hidden inside thermochromic yarn, so a plain cloth reveals a hidden design when it warms up.',
    images: [],
    details: {
      overview: 'For my e-textiles final I wove thermochromic yarn around resistive copper and stainless-steel thread. When current runs through a section it heats, and the yarn shifts colour, revealing a colour block or a hidden word ("Hi") woven into a plain swatch. An ESP32 interface with buttons and power levels controls each heated section. (Try it: hover the sheet on my bed to warm it up.)',
      process: [
        'Warp tests: five alternating heated / unheated sections on an embroidery-hoop loom',
        'Comparing copper vs stainless steel resistive thread (steel did not heat over long lengths)',
        'Remote-controlled ESP32 + IRLZ44N MOSFET heating circuit',
        'Hidden-image swatches: orange→yellow and gray→pink yarn',
        'Duplication: twill / tabby arrow swatch with copper accents',
      ],
      outcome: 'Two working hidden-image swatches and a duplicated arrow swatch, plus a plan for a grid of separately heated thermochromic "pixels".',
      links: [
        { label: 'Final swatches #1', url: 'https://starfish271.github.io/extx-site/posts/final-swatches-1' },
        { label: 'Final swatches #2', url: 'https://starfish271.github.io/extx-site/posts/final-swatches-2' },
        { label: 'Duplication report', url: 'https://starfish271.github.io/extx-site/posts/duplication-report' },
      ],
    },
  },

  /* --- tapestry carousel (textile + electronics) --- */
  {
    id: 'pixel-clip',
    title: 'Pixel Clip',
    kind: 'Textile + electronics',
    year: '2026', role: 'Designer + maker', tools: ['PLACEHOLDER'],
    color: '#9bd3ff', paper: '#eaf6ff',
    blurb: 'PLACEHOLDER: one or two sentences about the pixel clip.',
    details: { overview: 'PLACEHOLDER overview.', process: ['Step one', 'Step two'], outcome: 'PLACEHOLDER outcome.', links: [] },
  },
  {
    id: 'mini-typewriter',
    title: 'Mini Digital Typewriter',
    kind: 'Textile + electronics',
    year: '2026', role: 'Designer + maker', tools: ['PLACEHOLDER'],
    color: '#ffd84d', paper: '#fff8d9',
    blurb: 'PLACEHOLDER: one or two sentences about the mini digital typewriter.',
    details: { overview: 'PLACEHOLDER overview.', process: ['Step one', 'Step two'], outcome: 'PLACEHOLDER outcome.', links: [] },
  },

  /* --- star lamp --- */
  {
    id: 'scoby-purse',
    title: 'Scoby Purse',
    kind: 'Biodesign',
    year: '2026', role: 'Designer + grower', tools: ['SCOBY leather', 'PLACEHOLDER'],
    color: '#e8b35a', paper: '#fbf0d9',
    blurb: 'PLACEHOLDER: a purse made from grown SCOBY (kombucha) bio-leather.',
    details: { overview: 'PLACEHOLDER overview.', process: ['Growing the SCOBY', 'Drying + treating', 'Pattern + construction'], outcome: 'PLACEHOLDER outcome.', links: [] },
  },

  /* --- bedside table + aspen tree --- */
  {
    id: 'form-table',
    title: 'Wooden Table Collection',
    kind: 'Furniture / form project',
    year: '2026', role: 'Designer + woodworker', tools: ['SketchUp', 'Wood', 'PLACEHOLDER'],
    color: '#c98b55', paper: '#f6e8da',
    blurb: 'PLACEHOLDER: a collection of wooden tables designed in SketchUp for my form project. (Every table in this room is from it.)',
    details: { overview: 'PLACEHOLDER overview + documentation.', process: ['Sketches', 'SketchUp model', 'Build'], outcome: 'PLACEHOLDER outcome.', links: [] },
  },
  {
    id: 'aspen-tree',
    title: 'Cut from the Same Cloth',
    kind: 'Textile sculpture · aspen tree',
    year: '2026', role: 'Artist', tools: ['Textiles', 'PLACEHOLDER'],
    color: '#f2c94c', paper: '#fdf6dc',
    blurb: 'A textile sculpture of an aspen tree.',
    details: {
      overview: 'PLACEHOLDER: add your artist statement summary here.',
      process: ['PLACEHOLDER'],
      outcome: 'PLACEHOLDER outcome.',
      links: [{ label: 'Artist statement (PDF)', url: 'https://gwynfox.weebly.com/uploads/1/5/2/1/152137819/final_project_artist_statement.pdf' }],
    },
  },

  /* --- clothing rack --- */
  {
    id: 'tote-bags',
    title: 'Community Outreach Totes',
    kind: 'Textile / community project',
    year: '2026', role: 'Designer', tools: ['PLACEHOLDER'],
    color: '#8fd19e', paper: '#eaf8ee',
    blurb: 'PLACEHOLDER: tote bags made for a community outreach project.',
    details: { overview: 'PLACEHOLDER overview.', process: ['PLACEHOLDER'], outcome: 'PLACEHOLDER outcome.', links: [] },
  },
  {
    id: 'safety-wings',
    title: 'Safety Wings',
    kind: 'Clothing embellishment',
    year: '2026', role: 'Designer + maker', tools: ['Denim jacket', 'Safety pins'],
    color: '#a9c7ff', paper: '#eef3ff',
    blurb: 'A denim jacket from a local boutique, embellished with hundreds of safety pins in an angel-wing design. Made as a gift.',
    details: { overview: 'PLACEHOLDER: the story behind the jacket.', process: ['Wing sketch', 'Pin layout', 'Pinning'], outcome: 'PLACEHOLDER outcome.', links: [] },
  },
  {
    id: 'next-design',
    title: 'Next Design',
    kind: 'Coming soon',
    status: 'coming soon',
    color: '#eeeeee', paper: '#f7f7f7',
    blurb: 'Something is on the sewing table. Check back soon.',
  },

  /* --- couch --- */
  {
    id: 'mochi',
    title: 'Mochi',
    kind: 'Interactive project',
    year: '2026', role: 'PLACEHOLDER', tools: ['PLACEHOLDER'],
    color: '#ffc9de', paper: '#fff0f6',
    blurb: 'PLACEHOLDER: what Mochi is.',
    demos: [], // e.g. [{ label: 'Play with Mochi', url: 'https://…' }]
    details: { overview: 'PLACEHOLDER overview.', process: ['PLACEHOLDER'], outcome: 'PLACEHOLDER outcome.', links: [] },
  },

  /* --- gallery wall (visual art + digital design) --- */
  {
    id: 'symphony-zine', title: 'Symphony Zine', kind: 'Zine / visual art', year: '2026', color: '#fb8fb0', paper: '#fff1e4',
    blurb: 'PLACEHOLDER', details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
  {
    id: 'lyric-zine', title: 'Expressive Type Booklet', kind: 'Lyric zine / typography', year: '2026', tools: ['Illustrator'],
    color: '#F85D8E', paper: '#fff1e4',
    blurb: 'An accordion booklet built from the lyrics of "Everybody Wants to Rule the World", using one or two typefaces and a single spot colour.',
    details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
  {
    id: 'social-templates', title: 'Social Media Templates', kind: 'Digital design', year: '2026', color: '#7aa7ff', paper: '#eef3ff',
    blurb: 'PLACEHOLDER', details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
  {
    id: 'packaging', title: 'Packaging Design', kind: 'Graphic design', year: '2026', tools: ['Illustrator', 'Blender'],
    color: '#6b4a3a', paper: '#f3e9e2',
    blurb: 'Packaging for an espresso martini drink: die-cut in Illustrator, animated 3D mockup in Blender.',
    details: { overview: 'PLACEHOLDER overview.', process: ['Die-cut planning', '3D mockup'], outcome: '', links: [] },
  },
  {
    id: 'digital-bloom', title: 'Digital Bloom', kind: 'Monument design', year: '2025', tools: ['SketchUp'],
    color: '#5fd3b4', paper: '#e6f8f2',
    blurb: 'A campus courtyard redesigned as a gathering space: sunken seating, LED-lit stairs, solar flowers from recycled plastic and a concrete flower centrepiece.',
    details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
  {
    id: 'gallery-6', title: 'PLACEHOLDER piece 6', kind: 'Visual art', year: '2026', color: '#b38cff', paper: '#f3edff',
    blurb: 'PLACEHOLDER: an empty frame on the long gallery wall. Rename it and add an image in GALLERY below.', details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
  {
    id: 'gallery-7', title: 'PLACEHOLDER piece 7', kind: 'Visual art', year: '2026', color: '#f2c94c', paper: '#fff8df',
    blurb: 'PLACEHOLDER: an empty frame on the long gallery wall. Rename it and add an image in GALLERY below.', details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
  {
    id: 'gallery-8', title: 'PLACEHOLDER piece 8', kind: 'Visual art', year: '2026', color: '#ff8fb1', paper: '#fff0f6',
    blurb: 'PLACEHOLDER: an empty frame on the long gallery wall. Rename it and add an image in GALLERY below.', details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
  {
    id: 'gallery-9', title: 'PLACEHOLDER piece 9', kind: 'Visual art', year: '2026', color: '#151515', paper: '#f4efe6',
    blurb: 'PLACEHOLDER: an empty frame on the long gallery wall. Rename it and add an image in GALLERY below.', details: { overview: 'PLACEHOLDER overview.', process: [], outcome: '', links: [] },
  },
];

/* ---------- STAIRS (bottom step first) ----------
   action: 'email' opens the in-site email window.
   url: opens a link. Pages on this site open in the same tab, others in a new tab. */
export const STAIRS = [
  { label: 'EMAIL', action: 'email' },
  { label: 'LINKEDIN', url: '#' /* TODO: your LinkedIn URL */ },
  { label: 'GITHUB', url: 'https://github.com/starfish271' },
  { label: 'INSTA', url: 'https://www.instagram.com/gwyngwyngwyngwyngwyn/' },
  { label: 'BLOG', url: 'blog/' },      // the secret blog: only linked from this stair
  { label: 'ABOUT', url: 'about.html' },
  // the top steps stay blank (add more here if you want)
];

/* ---------- TV ----------
   src   → an .mp4 in assets/video/ (plays on the TV in the room AND full screen)
   embed → a YouTube / Vimeo link (plays full screen only; the room TV shows the title card) */
/* ---------- TV CHANNELS ----------
   src → the video shown in the TV guide (with sound), tv → a small silent copy that plays on the
   3D screen (it moves to the next channel when a clip ends). Originals stay out of git; the web
   copies in assets/video/web + assets/video/tv were made with ffmpeg (720p / 512×288). */
export const TV_CHANNELS = [
  { title: 'Earth Simulator', sub: 'compositing project', color: '#5fd3b4', src: 'assets/video/web/project3-cut.mp4', tv: 'assets/video/tv/project3-cut.mp4', embed: '' },
  { title: 'Summer Road Trip', sub: 'footage edit', color: '#f2c94c', src: 'assets/video/web/u-dont-survive-edit.mp4', tv: 'assets/video/tv/u-dont-survive-edit.mp4', embed: '' },
  { title: 'Connection', sub: 'hand-drawn animated short', color: '#fb8fb0', src: 'assets/video/web/moving-image.mp4', tv: 'assets/video/tv/moving-image.mp4', embed: '' },
  { title: 'Into the Void', sub: 'video project', color: '#9f8cff', src: 'assets/video/web/finalproject.mp4', tv: 'assets/video/tv/finalproject.mp4', embed: '' },
];

/* ---------- GALLERY WALL (side of the stairs + the wall under the stair top) ----------
   image → a picture for the frame (otherwise a title card is drawn)
   x, y  → where the frame hangs on the wall (metres), w/h → frame size */
export const GALLERY = [
  // on the side of the stairs
  { project: 'symphony-zine', image: '', x: -2.45, y: 2.05, w: 0.5, h: 0.66 },
  { project: 'lyric-zine', image: '', x: -1.9, y: 1.95, w: 0.44, h: 0.44 },
  { project: 'social-templates', image: '', x: -2.5, y: 1.36, w: 0.42, h: 0.42 },
  { project: 'packaging', image: '', x: -1.95, y: 1.32, w: 0.42, h: 0.34 },
  { project: 'digital-bloom', image: '', x: -1.42, y: 1.38, w: 0.4, h: 0.44 },
  // along the wall under the stair top, out to the left wall
  { project: 'gallery-6', image: '', x: -3.3, y: 1.85, w: 0.6, h: 0.8 },
  { project: 'gallery-7', image: '', x: -4.2, y: 2.2, w: 0.56, h: 0.42 },
  { project: 'gallery-8', image: '', x: -4.25, y: 1.48, w: 0.44, h: 0.56 },
  { project: 'gallery-9', image: '', x: -3.35, y: 1.12, w: 0.42, h: 0.3 },
];

/* ---------- TAPESTRY (above the bed) ---------- */
export const TAPESTRY = ['pixel-clip', 'mini-typewriter'];

/* ---------- CLOTHING RACK ----------
   garment: tote | jacket | blank (placeholder shapes until you add a scan) */
export const RACK = [
  { project: 'tote-bags', garment: 'tote', model: null },
  { project: 'safety-wings', garment: 'jacket', model: null },
  { project: 'next-design', garment: 'blank', model: null },
];

/* ---------- WORDS ON THE WALLS (drawn in the site's fonts) ---------- */
export const WALL_TEXT = {
  welcome: ['WELCOME TO', 'MY WORLD'],
  welcomeSub: 'Explore my projects with your mouse',
  projects: 'PROJECTS',
  more: 'MORE PROJECTS',
  rug: ['MAKE IT', 'YOURS'],
  fridgeHint: 'LEAVE ME A NOTE',
};

/* ---------- OBJECTS: placement + optional 3D scans ----------
   pos [x, y, z] in metres · rot [x, y, z] in degrees · scale
   The room is 10 × 10: the left wall is at x = -5, the back wall at z = -5,
   the loft floor is 2.9 high. Use ?edit to place things by dragging. */
export const OBJECTS = {
  bed:        { pos: [-4.15, 2.9, -3.9], rot: [0, 0, 0], model: null },
  bedTable:   { pos: [-2.55, 2.9, -4.35], rot: [0, 0, 0], model: null, project: 'form-table' },
  aspen:      { pos: [-2.55, 3.48, -4.35], rot: [0, 20, 0], model: null, project: 'aspen-tree' },
  starLamp:   { pos: [-4.93, 4.75, -3.2], rot: [0, 90, 0], model: null, project: 'scoby-purse' },
  tapestry:   { pos: [-3.95, 5.55, -4.94] },
  rack:       { pos: [2.9, 2.9, -4.15], rot: [0, 0, 0] },
  window:     { pos: [0.4, 4.7, -4.95] },
  couch:      { pos: [-1.85, 0, 0.12], rot: [0, 0, 0], model: null },
  mochi:      { pos: [-1.5, 0.52, 0.05], rot: [0, -15, 0], model: null, project: 'mochi' },
  sideTableL: { pos: [-3.22, 0, 0.05], rot: [0, 0, 0], model: null },
  sideTableR: { pos: [-0.45, 0, 0.1], rot: [0, 0, 0], model: null },
  zineTable:  { pos: [-1.85, 0, 1.6], rot: [0, 0, 0], model: null },
  zine:       { pos: [-1.42, 0.664, 1.6], rot: [0, 0, 0], model: null },
  tv:         { pos: [-4.98, 0, 2.45], rot: [0, 90, 0], model: null },
  fridge:     { pos: [4.35, 0, -4.55], rot: [0, 0, 0], model: null },
  kitchen:    { pos: [2.7, 0, -4.6] },
  island:     { pos: [3.25, 0, -1.25] },
  floorRug:   { pos: [2.45, 0, 2.35], rot: [0, 0, 0] },
  zebraRug:   { pos: [-1.85, 0, 2.3], rot: [0, 90, 0] },   // living room, under the coffee table
};
