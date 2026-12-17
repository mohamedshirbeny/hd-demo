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

## 3D characters
`assets/models/*.glb` — **Quaternius, "Animated Men Pack" and "Animated Women Pack", CC0 1.0 (public domain)**.

- Original author: Quaternius — https://quaternius.com (pack pages: https://quaternius.com/packs/animatedmen.html , https://quaternius.com/packs/animatedwomen.html)
- Mirror used for the download: https://3dvalley.com/3d-models?asset=qt%3Aanimatedmen.Male_Suit (and the matching pages for the other three files)
- Licence as stated by the author: *"free to use in personal and commercial projects"*, CC0 / public domain — https://poly.pizza/bundle/Animated-Men-Pack-DAC9SDgMQT ("Licence: Public Domain (CC0)")

CC0 allows commercial use, hosting and redistribution without attribution; the credit above is given anyway.

Files were processed with `@gltf-transform/cli` (prune → resample → dedup → keep Idle/Walk/Standing clips → meshopt compression).
Final sizes: Female_Casual 406 KB · Male_Suit 452 KB · Male_Shirt 441 KB · Male_Casual 388 KB.

**Status:** the four rigged characters are live in the walkthrough, each loaded once from its own file (no
cloning), with Idle on all four and a Walk clip crossfaded in for the trainer. If the browser has no WebGL, or a
software rasteriser is detected, the scene falls back to simple code-built stand-ins instead of failing;
`visit.html?gfx=high` forces the GLB characters on such a device.
