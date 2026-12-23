<p align="center"><img src="public/logo.svg" alt="Gridfinity Generator logo" width="120" height="120"></p>

# Gridfinity Generator

**[Open the generator](https://stefanriese.github.io/gridfinity-generator/)**

Base plates, boxes with separators and holders for round objects and batteries, for the
[Gridfinity](https://gridfinity.xyz/) storage system by Zack Freedman. It runs in your browser: set the size, see a 3D
preview, download 3MF or STL. Plan a whole drawer and check it before you print. Nothing is uploaded.

| | Light mode | Dark mode |
|---|---|---|
| **Whole drawer** | ![Plan of a drawer on the left, 3D preview of all its boxes on the right](docs/screenshot.png) | ![The drawer in dark mode](docs/screenshot-dark.png) |
| **Box** | ![Box with eight labelled compartments](docs/screenshot-box.png) | ![Print layout of a drawer on several print beds in dark mode](docs/screenshot-print-dark.png) |
| **Holders** | ![Battery holder with AA, AAA, 9V and CR2032](docs/screenshot-cells.png) | ![Holder for round bottles in steps in dark mode](docs/screenshot-round-dark.png) |

## What you can make

The page has two areas: **Single part** makes a box, a holder or a base plate, **Drawer planner** puts them together.
The most important settings are always visible, the others are folded into groups below the summary.

**Whole drawer** – enter the inside size of the drawer, then put boxes on the plan: drag over free cells to add one,
drag it to move it, its corner to resize it. Choose its content from the samples (a picture shows the one under the pointer), or press *Edit…* to open it with all
its settings; *Update it in the drawer* brings it back. A design made on its own gets there with *Add to the drawer*.
*Fill* puts boxes on all free cells. A click on a box in the 3D view selects it too. The page tells you what is too high for the
drawer, which objects do not fit, how much filament it takes and how many print beds.
Keys on the plan: arrows move a box, Shift + arrows resize it, Delete removes it.

**Box** – with separators as an even grid, as columns that each have their own number of compartments, or loose ones that
slide into slots. Extras: a scoop to get small parts out, label shelves with engraved text, a flat or a
stackable lid, honeycomb walls, hollow feet, magnets.

**Round objects** – bottles, sockets, router bits, jars: standing in pockets or lying in troughs (pens, glue sticks, rolls of coins).
All the same or a list of different ones. The box gets as big as needed, or you give the size and it is filled. Rows can rise like steps,
and high walls let you stack a box on top.

**Batteries & co** – AA, AAA, C, D, 9V, CR123A, 18650, 21700 and more, button cells, SD, microSD and CF cards, USB sticks
and hex bits. Choose a kind and a number, or mix them; the names are engraved on the front.

**Base plate** – by number of cells or by the size of the drawer, with a solid edge that fills the rest. As a light frame, with
a floor, for magnets, or to screw down. Plates bigger than the print bed are split; small keys hold the
pieces together from below.

All settings that differ from the defaults are in the link of the page, so a design can be shared or bookmarked.

## Printing

Everything prints without supports. The 3MF has all parts lying the right way round, on as many beds as they need. The weight is
a rough estimate for PLA with two walls and 15 % infill. Print one small box and a piece of the plate first to check how they fit.

## Dimensions

After the [unofficial specification](https://gridfinity.xyz/specification/): 42 mm grid, 7 mm height units, boxes 0.5 mm smaller
than their cells, holes for 6 × 2 mm magnets at ±13 mm. The stacking lip is flat at the top, 3.8 mm high.
They are all in `src/spec.js`.

## Development

```sh
npm install
npm run dev      # local page
npm test         # builds all samples; checks fit, stacking and the drawer
npm run build    # static site in dist/
```

The geometry is made with [Manifold](https://github.com/elalish/manifold) in a web worker. The page, form and 3D view come from
[3d-generator](https://github.com/StefanRiese/3d-generator).

| File | Content |
|---|---|
| `src/spec.js` | Gridfinity dimensions |
| `src/solids.js`, `src/text.js` | feet, lip, sockets, engraved text |
| `src/box.js`, `src/holder.js`, `src/base.js` | the parts and their settings |
| `src/layout.js`, `src/plan.js` | the drawer: model and editor |
| `src/presets.js` | the samples |
| `src/print.js`, `src/threemf.js` | print beds and 3MF |

A tag `vx.y.z` builds a release with the site as a zip, `index.html` at the top, ready for any web server
(`.github/workflows/release.yml`); `package.json` and `CHANGELOG.md` must have that version.

## Licenses

The code is under the [MIT License](LICENSE). The built site contains Manifold (Apache 2.0) and the font Roboto (SIL Open Font
License), see `public/licenses/`, and three.js, fflate and opentype.js (MIT). Gridfinity is by
[Zack Freedman](https://www.youtube.com/watch?v=ra_9zU-mnl8), published under the MIT license. This project is not affiliated with him.
