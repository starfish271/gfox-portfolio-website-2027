/* =====================================================================
   SITE + ZINE: your hero text, socials, and the projects in the zine.
   (Everything inside the 3D room lives in js/content.js.)

   Everything below is PLACEHOLDER copy. Swap in your real projects.
   inRoom → optional: the key of a thing in the room (e.g. 'aspen' or 'sheet')
            to show a "FIND IT IN MY ROOM" button on that spread.
   ===================================================================== */

export const SITE = {
  name: 'Gwyn',
  line1: "Gwyn",          // big hero line 1
  line2: 'Fox',           // big hero line 2
  year: '2026',
  location: 'BOULDER, CO',
  headline: 'GWYN IS AN EXPERIENCE DESIGNER <br> & CREATIVE TECHNOLOGIST',
  subline: 'MAKING IDEAS COME TO LIFE THROUGH<br>IMMERSIVE DIGITAL AND PHYSICAL WORLDS',
  taglineA: 'Scroll and click your way through my design world',
  taglineB: "Make yourself at home.",
  email: 'gwynfox55@gmail.com',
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
    title: 'Mochi',
    kind: 'End-to-End Product Design',
    year: '2026',
    role: 'Technical Lead + Founder',
    tools: ['Figma', 'Blender', 'Fusion360', 'Arduino', 'ESP32'],
    color: '#fb8fb0',
    paper: '#fff1e4',
    blurb: 'An interactive digital pet that evolves as you earn rewards by completing your real-life tasks and goals.',
    notes: ['branding + character design', 'UX/UI design', 'Product design'],
    quote: 'Grow with Mochi',
    details: {
      overview: 'Mochi began as a capstone project at school with my co-founder, Liza Raykina. We are currently developing a habit tracking system for kids that will be scaled up to older audiences in the future.',
      process: ['Moodboarding and Ideation', 'Prototyping with Figma and ESP-IDF', 'Illustration system + UX/UI mockups', 'Launch kit for socials'],
      outcome: 'Project still in progress. Most recently, this project has been approved by a panel of faculty to move on from planning into building.',
      links: [{ label: 'Case study', url: '#' }],
    },
  },
  {
    id: 'zine',
    title: 'Smart Fabric',
    kind: 'Textile + Circuit Design',
    year: '2026',
    role: 'Designer + Tester',
    tools: ['Arduino', 'ESP32', 'Loom', 'Thermochromic Yarn', 'Transistors', 'Conductive Thread'],
    color: '#7aa7ff',
    paper: '#eef3ff',
    blurb: 'A class project that explores dynamic textile design. A current is sent through a conductive thread embedded in color-changing yarn. The thread resists current, creating enough heat to activate a new color state.',
    notes: ['programming a textile with heat', 'texture + weaving techniques', 'resistance + ohms law'],
    quote: 'How can I weave a programmable visual display?',
    details: {
      overview: 'Small Hours collects late-night projects from friends and strangers. I edited, designed and printed it on a two-colour risograph.',
      process: ['Open call for submissions', 'Grid + type system built around Instrument Serif', 'Riso colour separation tests', 'Hand-stapled binding party'],
      outcome: '150 copies, sold out at two local zine fairs (placeholder).',
      links: [{ label: 'Flip through it', url: '#' }],
    },
  },
  {
    id: 'pocket',
    title: 'Scobibag',
    kind: 'Sustainable Wearable',
    year: '2026',
    role: 'Materials + Product Designer',
    tools: ['Lab Techniques', 'Kombucha SCOBY', 'Time', 'Sewing Machine'],
    color: '#5cc98a',
    paper: '#ecfbf1',
    blurb: 'A glowing handbag made from biomaterials.',
    notes: ['growing organic material', 'curing biomaterials into fabric', 'fabric that feels alive'],
    quote: 'What does it feel like to make clothing out of something that you grew yourself?',
    details: {
      overview: 'Most plant apps nag. Pocket Garden rewards: every watered plant adds to a pixel garden in your widget.',
      process: ['Interviews with 8 forgetful plant owners', 'Widget-first wireframes', 'Hi-fi UI + motion prototype', 'Two rounds of usability testing'],
      outcome: 'Concept project. Prototype available to try (placeholder).',
      links: [{ label: 'Prototype', url: '#' }],
    },
  },
  {
    id: 'kit',
    title: 'Pocket Notes',
    kind: 'Productivity Device',
    year: '2026',
    role: 'Product Designer',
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
    title: 'Velvet Brew',
    kind: 'Branding + Packaging Design',
    year: '2025',
    role: 'Graphic Designer',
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
  
];
