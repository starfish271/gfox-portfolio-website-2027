# Gwyn's World

A one-page portfolio in three sections:

1. **Hero**: big name, a short intro, a time-of-day slider (sunrise → day → sunset → night) next to the lights switch, and an interactive photo: a round cluster of tiles around the hole that dissolves into the page colour, hovering the dome leaves a trail of ASCII letters in the page colour, getting close to you makes your outline glow (hover right on you and you jump; click you for About), and the hole glows as you get closer (click it to enter the site at the zine; scrolling works too)
2. **Zine**: projects as spreads in a flip book; scrolling turns the pages
3. **My World**: keep scrolling past the zine and the camera pulls back from the zine on my table out to a two-story loft. Everything in it is clickable.

Plus three extra pages: `about.html`, a secret `blog/` (only linked from the BLOG stair) and `admin.html` (your private inbox for fridge notes and emails).

Plain HTML/CSS/JS with no build step. Three.js and the fonts are included in the repo, so nothing loads from a CDN.

## Run it locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173. (Opening `index.html` directly from Finder won't work, because browsers block JS modules on `file://`.)

## What's in the loft

| Thing | Hover | Click |
|---|---|---|
| Clothing rack: tote, Safety Wings jacket, blank "next design" | garment swings | project card |
| Bed sheet (thermochromic e-textiles) | woven grey; warms up to pink and reveals a hidden "Hi" | lift the open side · click for the card |
| Tapestry above the bed | LEDs light up, it sways | zooms in to a woven carousel: Pixel Clip, Mini Digital Typewriter |
| Scoby star lamp | lights up | Scoby Purse card |
| Bedside table · aspen tree on it | wiggle / leaves rustle | Wooden Table card · Cut from the Same Cloth card |
| Loft carpet | | wall-to-wall tabby + twill weave of a screen-pixel picture (`assets/img/room/carpet-pixels.jpg`), also on the stair treads · hover shows its inverse colours · click to weave in your own picture (never saved or uploaded) |
| Stairs (bottom → top): EMAIL, LINKEDIN, GITHUB, INSTA, BLOG, ABOUT | label glows | email window · links · secret blog · about page |
| Gallery wall on the stairs | frames shimmy | zooms in; each frame opens its card |
| Mochi on the couch | squish | Mochi card (supports embedded demos) |
| TV | | TV guide of channels → full-size TV |
| The zine on the table | cover lifts | scrolls back up to the zine |
| "Want to connect?" rug | | drag it around · click to fly to the fridge |
| Fridge (under the loft) | | magnet keyboard; your note appears on the freezer door; SEND delivers it to `admin.html` |

## Design + 3D files

| Folder | What's in it |
|---|---|
| `design/` | Every screen as an editable **SVG for Figma** (desktop + mobile) and a starter **design guide**. See `design/README.md`. |
| `blender/` | The loft as **`room.blend`** and **`room.glb`**, plus each furniture piece as its own `.glb`. See `blender/README.md`. |
| `tools/dom2svg.js` | Makes new Figma SVGs from any screen of the running site. |

## Make it yours

Almost everything lives in two files:

| What | Where |
|---|---|
| Name, intro, tagline, email, socials | `js/projects.js` → `SITE` |
| Zine spreads | `js/projects.js` → `PROJECTS` |
| **Everything in the room** (project cards, stair links, TV channels, gallery frames, tapestry, rack, wall words, positions, 3D scans) | `js/content.js` |
| Your hero photo | `assets/img/hero/hero-plate.webp` (background, hole see-through) + `hero-me.webp` (just you). How they were made: `tools/hero-photo/`. Effects + hole position: top of `js/hero.js` |
| Pictures in a card | `images: ['assets/img/wings-1.jpg', ...]` on that project |
| A video in a card | `video: 'https://youtu.be/…'` (YouTube, Vimeo or an `.mp4`) |
| Interactive demos (e.g. Mochi) | `demos: [{ label: 'Play', url: 'https://…' }]` |
| TV videos | `TV_CHANNELS` → `src: 'assets/video/connection.mp4'` plays on the 3D TV *and* full screen; `embed:` (YouTube / Vimeo) plays full screen only |
| Gallery art | `GALLERY` → `image: 'assets/img/symphony.jpg'` |
| Colours and fonts | variables at the top of `css/style.css` (`--accent` is your signature colour) |
| About page / blog posts | `about.html`, `blog/index.html` (copy an `<article>` block for each post) |

Text marked `PLACEHOLDER` or `EDIT ME` still needs your real words.

### Adding your 3D scans and SketchUp models

1. Export as **GLB**: Polycam / Luma / Scaniverse / KIRI for scans, or SketchUp → *Export → glTF* (or via Blender) for the tables.
2. Keep each under ~5 MB. [gltf.report](https://gltf.report) can compress them.
3. Put it in `assets/models/` and set `model: 'assets/models/aspen.glb'` on the matching entry in `content.js` → `OBJECTS` (garments are in `RACK`).
4. It's automatically scaled to the placeholder's size and set on the same spot.
5. To fine-tune, open **http://localhost:5173/?edit**, click an object and drag the arrows (`W` move, `E` rotate, `R` scale). Copy the line it prints back into `OBJECTS`.
6. The same edit mode has an **EXPORT FOR BLENDER** button that downloads the current room as `.glb` files.

## Fridge messages + email (one-time setup, ~10 minutes)

GitHub Pages can't store anything, so notes go to a free [Supabase](https://supabase.com) database. Until you set this up the site runs in **demo mode**: notes only stay in the visitor's own browser.

1. Create a Supabase project. In **SQL Editor**, run this (put your email in both places):

   ```sql
   create table public.messages (
     id bigint generated always as identity primary key,
     created_at timestamptz default now(),
     kind text not null check (kind in ('fridge', 'email')),
     body text not null check (char_length(body) between 1 and 4000),
     sender text default '' check (char_length(sender) <= 200),
     subject text default '' check (char_length(subject) <= 200)
   );
   alter table public.messages enable row level security;
   create policy "anyone can leave a note" on public.messages for insert to anon with check (true);
   create policy "only I can read"   on public.messages for select to authenticated using ((auth.jwt() ->> 'email') = 'YOUR_EMAIL');
   create policy "only I can delete" on public.messages for delete to authenticated using ((auth.jwt() ->> 'email') = 'YOUR_EMAIL');
   ```

2. **Authentication → Users → Add user** with your email. Under **Authentication → Sign In / Providers**, turn off "Allow new users to sign up".
3. **Authentication → URL Configuration**: add `https://YOUR-DOMAIN/admin.html` (and `http://localhost:5173/admin.html`) to the redirect URLs.
4. **Project Settings → API**: copy the Project URL and the `anon` public key into `js/backend.js`, along with your email.
5. Visit `/admin.html`, ask for a sign-in link, and you'll see every note and email. Only your signed-in email can read them; the public key can only *add* messages.

The admin and blog pages are hidden from search engines, but anyone with the URL can load them. The blog isn't password-protected (it's just unlisted), and the inbox data is protected by the database rules above.

## Publish on GitHub Pages with your domain

1. Push this folder to a GitHub repo (this one is `gfox-portfolio-website-2027`).
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → `main` / `root`.
3. Add a file called `CNAME` containing just your domain (e.g. `gwyndow.com`).
4. At your domain registrar, add:
   - four `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - a `CNAME` record for `www` → `YOUR-USERNAME.github.io`
5. Back in Settings → Pages, enter the domain and tick **Enforce HTTPS** (this can take up to a day to become available).

## Code map

```
index.html            page structure
css/style.css         all styles (+ css/pages.css for about/blog/admin)
js/main.js            hero parallax, cursor, time of day, zine hookup, loads the room
js/hero.js            the interactive hero photo (tiles, ASCII hover, jump, hole light)
js/zine.js            the flip book
js/window.js          the project card window
js/content.js         ← everything in the room
js/backend.js         where messages are sent (Supabase settings)
js/room/index.js      camera, scroll-in, clicking, zooming
js/room/build.js      the loft: furniture, placeholders, hover animations
js/room/cloth.js      rug / sheet / tapestry cloth physics
js/room/textures.js   wall words, rugs, sky, posters (drawn in the site fonts)
js/room/panels.js     TV guide, tapestry carousel, fridge keyboard, email, rug tools
tools/dom2svg.js      screen → editable SVG (for Figma)
design/               Figma SVGs + design guide
blender/              .blend + .glb files of the room
```
