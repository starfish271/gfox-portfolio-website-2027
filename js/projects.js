/* =====================================================================
   SITE + ZINE: your hero text, socials, and the projects in the zine.
   (Everything inside the 3D room lives in js/content.js.)

   Everything below is PLACEHOLDER copy. Swap in your real projects.
   inRoom → optional: the key of a thing in the room (e.g. 'aspen' or 'sheet')
            to show a "FIND IT IN MY ROOM" button on that spread.
   ===================================================================== */

export const SITE = {
  name: 'Gwyn',
  line1: "Gwyn's",          // big hero line 1
  line2: 'World',           // big hero line 2
  year: '2026',
  location: 'YOUR CITY',
  headline: 'GWYN IS A DESIGNER & MAKER BUILDING<br>SMALL WORLDS FOR BIG IDEAS',
  subline: 'BRANDING, ZINES, INTERFACES, 3D TOYS & WHATEVER ELSE<br>CATCHES MY EYE THIS WEEK.',
  taglineA: 'I make small worlds',
  taglineB: "You're welcome to visit",
  email: 'hello@yourdomain.com',
  socials: [
    { label: 'Instagram', url: '#' },
    { label: 'LinkedIn', url: '#' },
    { label: 'GitHub', url: '#' },
    { label: 'Résumé', url: '#' },
  ],
};

export const PROJECTS = [
  {
    id: 'crumb',
    title: 'Crumb & Co.',
    kind: 'Brand identity',
    year: '2025',
    role: 'Lead designer',
    tools: ['Figma', 'Illustrator', 'Procreate'],
    color: '#fb8fb0',
    paper: '#fff1e4',
    blurb: 'A warm, hand-drawn identity for a neighbourhood bakery: logo, packaging, menus and a very smug croissant mascot.',
    notes: ['hand-lettered wordmark', '12 pastry icons', 'packaging system'],
    quote: 'make it feel like the smell of fresh bread',
    details: {
      overview: 'Crumb & Co. wanted a brand that felt handmade but still worked on everything from coffee cups to Instagram. I built a flexible identity around a hand-lettered wordmark and a family of pastry illustrations.',
      process: ['Moodboarding with the owners (lots of flour on the table)', 'Lettering sketches → vectorised wordmark', 'Illustration system + packaging mockups', 'Launch kit for social'],
      outcome: 'Rolled out across signage, packaging and menus. Pre-orders up 30% in the first month (placeholder stat).',
      links: [{ label: 'Case study', url: '#' }],
    },
  },
  {
    id: 'zine',
    title: 'Small Hours Zine',
    kind: 'Editorial / print',
    year: '2025',
    role: 'Editor + designer',
    tools: ['InDesign', 'Risograph', 'Scanner'],
    color: '#7aa7ff',
    paper: '#eef3ff',
    blurb: 'A risograph zine about the things people make after midnight. 24 pages, 2 colours, 150 copies.',
    notes: ['riso: blue + fluoro pink', '9 contributors', 'sold out in 2 weeks'],
    quote: 'nothing good happens after 2am, except this',
    details: {
      overview: 'Small Hours collects late-night projects from friends and strangers. I edited, designed and printed it on a two-colour risograph.',
      process: ['Open call for submissions', 'Grid + type system built around Instrument Serif', 'Riso colour separation tests', 'Hand-stapled binding party'],
      outcome: '150 copies, sold out at two local zine fairs (placeholder).',
      links: [{ label: 'Flip through it', url: '#' }],
    },
  },
  {
    id: 'pocket',
    title: 'Pocket Garden',
    kind: 'App / UI design',
    year: '2026',
    role: 'Product designer',
    tools: ['Figma', 'Protopie', 'Swift (a little)'],
    color: '#5cc98a',
    paper: '#ecfbf1',
    blurb: 'A tiny plant-care app that turns watering reminders into a little garden that grows on your home screen.',
    notes: ['widget-first design', 'usability tested w/ 8 people', 'cute but not childish'],
    quote: 'reminders that feel like a gift',
    details: {
      overview: 'Most plant apps nag. Pocket Garden rewards: every watered plant adds to a pixel garden in your widget.',
      process: ['Interviews with 8 forgetful plant owners', 'Widget-first wireframes', 'Hi-fi UI + motion prototype', 'Two rounds of usability testing'],
      outcome: 'Concept project. Prototype available to try (placeholder).',
      links: [{ label: 'Prototype', url: '#' }],
    },
  },
  {
    id: 'kit',
    title: 'Kit the Fox',
    kind: '3D character / toy',
    year: '2026',
    role: 'Character designer',
    tools: ['Blender', 'Nomad Sculpt', '3D printing'],
    color: '#ff6b3d',
    paper: '#fff0ea',
    blurb: 'An original fox character, sculpted, printed and hand-painted, and the unofficial mascot of this website.',
    notes: ['sculpted on iPad', 'resin print + acrylic paint', 'lives on my shelf'],
    quote: 'every world needs a guide',
    details: {
      overview: 'Kit started as a doodle and turned into a full 3D character: sculpted, retopologised, printed and painted.',
      process: ['Character sheets + expressions', 'Sculpt in Nomad, clean up in Blender', 'Resin print, sand, prime, paint', '3D scan back into this site'],
      outcome: 'A one-off figure and a reusable character for future projects.',
      links: [{ label: 'Turnaround', url: '#' }],
    },
  },
  {
    id: 'film',
    title: 'Half-Light',
    kind: 'Photo series',
    year: '2024',
    role: 'Photographer',
    tools: ['35mm film', 'Lightroom'],
    color: '#c79bff',
    paper: '#f6efff',
    blurb: 'A 35mm photo series of windows at golden hour, about how light makes ordinary rooms feel like somewhere else.',
    notes: ['36 frames, 12 kept', 'Portra 400', 'exhibited at a café'],
    quote: 'every window is a little screen',
    details: {
      overview: 'Half-Light is a year of shooting windows at the same hour. It became a small café exhibition and a print set.',
      process: ['Shot weekly over 12 months', 'Developed + scanned at home', 'Edit down to 12', 'Printed + framed for a pop-up show'],
      outcome: 'Exhibited for a month, 6 prints sold (placeholder).',
      links: [{ label: 'Gallery', url: '#' }],
    },
  },
  {
    id: 'poster',
    title: 'Loud Type Posters',
    kind: 'Typography',
    year: '2024',
    role: 'Designer',
    tools: ['Illustrator', 'After Effects'],
    color: '#ffd23f',
    paper: '#fffbe6',
    blurb: 'A weekly poster challenge: one word, one typeface, as loud as possible. 52 weeks, some of them animated.',
    notes: ['52 posters', '8 animated', 'favourite: "HONK"'],
    quote: 'if it whispers, try again',
    details: {
      overview: 'A year-long habit project to get faster and braver with type. Every Monday: one word, one face, no excuses.',
      process: ['Pick a word on Sunday night', 'Two-hour time box', 'Post it, no matter what', 'Animate the best ones'],
      outcome: 'Built a type portfolio and a following of poster nerds (placeholder).',
      links: [{ label: 'All 52', url: '#' }],
    },
  },
];
