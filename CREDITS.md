# Credits and licences

This demo is a design proposal for **HD Company** (h-development.net). It is **not** the official site.

## Company content
All company text, service descriptions, address, phone numbers and email are taken from the
public pages of **https://h-development.net** (`/en/` and `/ar/`, 2026-12-17). No company logo,
photograph or other image from that site is used anywhere in this build. Obvious typos in the
Arabic copy were corrected; nothing about clients, numbers or credentials was invented.

## Code and libraries
| Asset | Version | Licence | Source |
|---|---|---|---|
| three.js r160 (bundled inside `assets/js/visit.bundle.js`) | r160 | MIT | https://github.com/mrdoob/three.js |
| Site CSS / JS / 3D scene code | — | written for this demo | — |
| Inline SVG icons, favicon, `og.png` | — | written for this demo | — |

Fonts: system font stack only (no web fonts downloaded).

## Site photographs
`assets/img/*.webp` — six photographs, all **CC0 1.0 / public domain**, found through the Openverse API
(filtered to `cc0,pdm`), resized to 960–1024 px wide and converted to WebP for this build. They are generic
stock photographs used as decoration; they are **not** photographs of HD Company staff, premises or clients,
and no caption implies they are.

| File | Title | Creator | Source |
|---|---|---|---|
| `office.webp` | Modern office interior | RawPixel (public domain) | https://www.rawpixel.com/image/6034746/photo-image-public-domain-computer-table |
| `consult.webp` | Business Meeting | Christina Morillo | https://stocksnap.io/photo/business-meeting-SKBXLJOILI |
| `meeting.webp` | Business Meeting | Direct Media | https://stocksnap.io/photo/business-meeting-Z1ZIMB54UM |
| `discuss.webp` | Business Meeting | Direct Media | https://stocksnap.io/photo/business-meeting-SSKSJIBMMP |
| `desk.webp` | Macbook Laptop | Lia Leslie | https://stocksnap.io/photo/macbook-laptop-DWLWL9USBG |
| `team.webp` | Business Team | Startup Stock Photos | https://stocksnap.io/photo/business-team-Q1OSKR7D42 |

StockSnap.io photographs are published under CC0 (https://stocksnap.io/license); RawPixel public-domain
images are CC0. CC0 requires no attribution — the credits above are given for transparency.

## 360° panoramas (photo tour)
`assets/pano/*.webp` — three equirectangular photographs, resized to 4096 × 2048 and compressed to WebP
(1.8 MB in total), and also inlined into `assets/js/visit.bundle.js` as data URIs so the tour works when the
folder is opened straight from disk (Chrome will not use image files as WebGL textures over `file://`).
The hiring room reuses the reception photograph, opened on its glass-walled corner, so only three image files
exist.

They are **stock interiors of other buildings**, not HD Company premises, staff or clients, and the caption on
every panorama says so ("360° stock photo · ambientCG (CC0)").

| File | ambientCG HDRI | Used for | Source |
|---|---|---|---|
| `p_reception.webp` | Indoor Environment HDRI 013 | reception lounge, and the hiring room on its glass corner | https://ambientcg.com/a/IndoorEnvironmentHDRI013 |
| `p_training.webp` | Indoor Environment HDRI 017 | training hall | https://ambientcg.com/a/IndoorEnvironmentHDRI017 |
| `p_consulting.webp` | Indoor Environment HDRI 003 | consulting office | https://ambientcg.com/a/IndoorEnvironmentHDRI003 |

All three are **CC0 1.0** (https://ambientcg.com/license): commercial use, modification and redistribution are
allowed and attribution is not required. The credits above are given for transparency. Modifications: tonemapped
source JPEG resized from 8192 × 4096 to 4096 × 2048, slight contrast and sharpening, converted to WebP. In the
training panorama the projection screen carried a conference logo; that screen area was painted out to plain
white and the frame left intact. No other element of the photographs was altered.

## Speech
The characters speak with the browser's built-in speech synthesis (Web Speech API). No audio file, voice
recording or third-party service is used, and nothing is sent anywhere. If the browser has no speech
synthesis or no matching voice, the same words appear on screen as a caption and the walkthrough keeps working.

## People in the walkthrough
The walkthrough no longer ships figures of people. The photographic 360° tour replaced the modelled
room, so the Pexels cut-outs (`assets/people/*.webp`) and the earlier low-poly rigs were removed from
the build; the files are gone and nothing on the site refers to them.
## Dropped: rigged 3D characters
An earlier build used four rigged low-poly characters from Quaternius ("Animated Men/Women", CC0). They were
removed from the walkthrough because the client rejected the cartoon look. The licence below is kept for the record.
`assets/models/*.glb` — **Quaternius, "Animated Men Pack" and "Animated Women Pack", CC0 1.0 (public domain)**.

- Original author: Quaternius — https://quaternius.com (pack pages: https://quaternius.com/packs/animatedmen.html , https://quaternius.com/packs/animatedwomen.html)
- Mirror used for the download: https://3dvalley.com/3d-models?asset=qt%3Aanimatedmen.Male_Suit (and the matching pages for the other three files)
- Licence as stated by the author: *"free to use in personal and commercial projects"*, CC0 / public domain — https://poly.pizza/bundle/Animated-Men-Pack-DAC9SDgMQT ("Licence: Public Domain (CC0)")

CC0 allows commercial use, hosting and redistribution without attribution; the credit above is given anyway.

Files were processed with `@gltf-transform/cli` (prune → resample → dedup → keep Idle/Walk/Standing clips → meshopt compression).
Final sizes: Female_Casual 406 KB · Male_Suit 452 KB · Male_Shirt 441 KB · Male_Casual 388 KB.

**Status:** these files are no longer shipped. `assets/models/` was deleted and the walkthrough now uses the
cut-out photographs above. readyplayer.me was tried first as the realistic option and its domain no longer
resolves (no DNS record), so it is not used. Nothing in the current build loads a 3D character model.
