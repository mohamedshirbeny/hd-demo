# HD Company — demo redesign

**Demo redesign — not the official site.** / **نموذج تجريبي — ليس الموقع الرسمي.**

A static, bilingual (English + Arabic, full RTL) rebuild of h-development.net, plus a 3D walkthrough of the
office. Built as a design proposal; it is deliberately `noindex` and nothing on it sends data anywhere.

## Pages
- `/index.html` (EN) and `/ar/index.html` (AR): home, about, services, the four service pages, team, contact, 3D office
- `/visit.html` and `/ar/visit.html`: the 3D office walkthrough
- `404.html`

## The 3D walkthrough
- four stations (reception, training hall, consulting office, hiring desk), each with a short card and a "Talk to us" button
- four colleagues in the scene: receptionist, trainer (paces the training hall), consultant, recruiter.
  Click a colleague for their card. Roles only, no invented names.
- controls: arrows/WASD to walk, Shift to run, mouse to look, Esc to leave; on a phone a stick to walk and drag to look
- three.js is bundled locally (no CDN), every mesh and texture is generated in code except the CC0 characters
- no WebGL: the page falls back to a plain list of the four stations instead of a blank screen

## The contact form
It is a **visual mock only**. It is not connected to anything: there is no endpoint, no storage, no email and no
WhatsApp hand-off. The line under it says so in both languages.

## Running locally
```
python3 -m http.server 8000     # then open http://localhost:8000/
```

## Build
The HTML is generated from `build/content.py` + `build/build.py`:
```
python3 build/build.py          # writes site/
```

## Licences
See `CREDITS.md`. Company text belongs to HD Company; the people in the walkthrough are Pexels stock photographs (Pexels License), the type is Manrope + Noto Sans Arabic (SIL OFL); three.js is MIT.
