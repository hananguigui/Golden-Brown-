# Golden-Brown-
3d Architecture

An interactive 3D visualization of the Golden Brown project (two residential towers in Kiryat HaHagana, Rehovot) and its surroundings, built with [three.js](https://threejs.org/).

Live version: https://claude.ai/artifact/8omvWq6LpxLbvkdpYiAiWT

## Features

- Real surroundings: terrain, named roads, buildings, trees, the zoning plan overlay, settlement labels, a compass and a mini-map
- Both towers floor by floor, with a dollhouse view, walk-through and furnished apartments
- A furniture editor: sofa types and colours, dining and coffee tables in several shapes and materials, and drag and rotate with collision checks
- An underground car park reachable by car and on foot, a drivable car and street traffic
- Time of day, season and cloud cover
- An admin profile, view-only users with encrypted personal links, viewing and furniture locks, asking prices, and share and marketing links

## Running locally

The site is static, but it uses ES modules and fetches its data, so serve the folder over HTTP:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. three.js loads from the jsDelivr CDN, so you need an internet connection.

Outside the Claude artifact runtime there is no `window.claude`, so the shared settings database and the admin profile are not available. The page then runs as a guest with default settings. Share links point to the live version (`BASE` in `js/access.js`).

## Layout

| Path | Contents |
|---|---|
| `index.html` | Page, UI, scene setup, apartments, car park, driving and walking |
| `js/world.js` | Surroundings: terrain, roads, buildings, trees and traffic |
| `js/cars.js` | Car model loader, levels of detail, parked cars and the licence-plate texture |
| `js/access.js` | Admin profile, users, locks, prices and share links |
| `js/furn.js`, `js/layouts.js` | Furniture models and apartment layouts |
| `js/atmo.js`, `js/hud.js` | Sky and clouds, compass and mini-map |
| `data/` | Terrain, roads, world features, plan data and the car model (glTF) |
| `tex/` | Satellite imagery and ground and plan textures |

## Credits and licences

- Map data © OpenStreetMap contributors (ODbL)
- Overture Maps Foundation data
- Contains modified Copernicus Sentinel data 2026
- ESA WorldCover 2021 (CC BY 4.0)
- Copernicus DEM GLO-30
- Car model "Car Concept" by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0, based on a CC0 model by Unity Fan, from [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept). Modified: re-scaled, simplified into levels of detail, and interior and textures removed.
- [three.js](https://github.com/mrdoob/three.js) (MIT)

The visualization is for illustration only. It is based on the sales plans and the price list.
