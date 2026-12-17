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
| three.js (`assets/three.module.min.js`) | r160 | MIT | https://github.com/mrdoob/three.js |
| GLTFLoader, BufferGeometryUtils (`assets/jsm/`) | r160 | MIT | https://github.com/mrdoob/three.js/tree/dev/examples/jsm |
| meshopt_decoder.module.js (`assets/jsm/libs/`) | as shipped with three r160 | MIT | https://github.com/zeux/meshoptimizer |
| Site CSS / JS / 3D scene code | — | written for this demo | — |
| Inline SVG icons, favicon, `og.png` | — | written for this demo | — |

Fonts: system font stack only (no web fonts downloaded).

## Photographs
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

## Speech
The characters speak with the browser's built-in speech synthesis (Web Speech API). No audio file, voice
recording or third-party service is used, and nothing is sent anywhere. If the browser has no speech
synthesis or no matching voice, the same words appear on screen as a caption and the walkthrough keeps working.

## People in the walkthrough
`assets/people/*.webp` - four photographs of people standing full length, from **Pexels** under the
[Pexels License](https://www.pexels.com/license/): free to use, including commercially; modification allowed;
attribution not required (credited here anyway). Each photo was cut out from its background with `rembg`
(U-2-Net), trimmed, resized to 640 px tall, graded warm and slightly softened to sit in the flat 3D scene, then
saved as a transparent WebP (13-22 KB each). In the walkthrough each one stands on the floor behind or beside
its desk at human scale (1.68 m), with a soft contact shadow and a slow idle sway.

They are stock models, **not** HD Company staff, and the walkthrough says so in each person's card and labels
them by role only (Receptionist, Trainer, Consultant, Recruiter) - no invented names, and no claim that these
people work for or endorse the company.

| File | Pexels photo | Source |
|---|---|---|
| `p_rec.webp` | Businesswoman Wearing a Suit | https://www.pexels.com/photo/businesswoman-wearing-a-suit-26728093/ |
| `p_trainer.webp` | Confident Man in White Shirt Standing on White Background | https://www.pexels.com/photo/confident-man-in-white-shirt-standing-on-white-background-33971227/ |
| `p_consult.webp` | Walking Man in Black Suit | https://www.pexels.com/photo/walking-man-in-black-suit-15227412/ |
| `p_hire.webp` | Professional Woman in Black Suit on Studio Background | https://www.pexels.com/photo/professional-woman-in-black-suit-on-studio-background-37039701/ |

No 3D character rig is used. The earlier rigged low-poly models were dropped (see below), and the free
realistic rigs we could check either carry an unclear commercial licence or still read as game characters.
The cut-out photographs keep a real human face and stay replaceable: swapping a WebP swaps the person.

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
