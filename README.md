## Run locally

Use Node.js 22.18+ (or 24+) and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the localhost URL printed by Vite. WebGL is required for the interactive map. The searchable piste directory also works when WebGL is unavailable.

```sh
pnpm test
pnpm build
pnpm preview
```

The production build is a static site in `dist/`. It requires no API key or database. A Vite-compatible static host such as Vercel can serve it as built. Browser hash navigation works without custom hosting rewrites.


## Phase 1

- Pan, zoom and rotate the resort in 2D or use **3D** in the map controls to tilt the same terrain. Pistes, lift layers and filters work in both views.
- Hold **Shift** and drag the map with the primary mouse button to rotate. In 3D, dragging vertically adjusts pitch.
- Choose **Val d’Isère town** in the resort selector or click its marker. The close-up shows OpenStreetMap building footprints and local streets.
- Filter by European piste difficulty and synthetic completion status, or search for a piste by name. Select a line or an entry in the directory to inspect it.
- Toggle terrain, lifts and the separate synthetic route overlay. Switch the app between light and dark modes.
- Hover over a lift or tap it to see its name, type and latest available opening report. Tap or click a lift to open links to the resort's live bulletin and Val d’Isère's queue app.
- Review three synthetic ski days, demo exploration metrics and the upcoming trip dates. The demo toggle and theme are saved in the current browser.
- Open **Competition** below Activities to rank the entire demo trip or a single day by top speed, downhill distance, vertical descent, peak heart rate or best sleep score. Ties share a rank, and missing measurements are omitted.

The demo matches are explicit fixtures at an 80% coverage threshold. Their route shapes are derived from public piste lines and contain zero recorded coordinates or health measurements. Counts are based on mapped OpenStreetMap segments, so a signed piste can appear more than once. Lengths are calculated from mapped geometry.

Uploads, automatic GPS matching, accounts, shared trips and Garmin synchronization are tracked in the [roadmap](ROADMAP.md).

## Architecture

- **React and TypeScript** provide the client. Tailwind supplies the baseline styles and the app theme lives in `src/styles.css`.
- **MapLibre GL JS** renders vector overlays, shaded relief and an optional elevation mesh. The map chunk loads when the explorer opens. The mesh uses bundled Terrarium tiles requested on demand.
- **Resort model** in `src/resort.ts` converts source features to the UI model. Each segment retains its upstream OSM way ID. Demo activities and their fixtures are defined in `src/demo.ts`.
- **Build-time data refresh** in `scripts/refresh-resort.mjs` downloads the bounded resort snapshot, produces relief from elevation tiles and writes runtime assets to `public/data/`.
- **Planned backend** uses Supabase Authentication, PostgreSQL/PostGIS and private storage. Real activity ingestion, ownership and sharing will be enforced server-side. The initial static build holds no private user records.

## Map data and credits

- **Pistes, lifts, roads, water, places and town buildings** are derived from OpenStreetMap and shared under ODbL 1.0. Both extracts report their upstream timestamp in `osmTimestamp`. The piste extract excludes ways marked as freeride or retired. [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) · [Resort snapshot](public/data/tignes-val-disere.json) · [Town snapshot](public/data/val-disere-town.geojson)
- **Terrain** comes from Mapzen Terrain Tiles. Produced using Copernicus data and information funded by the European Union, EU-DEM layers. [AWS Open Data Registry](https://registry.opendata.aws/terrain-tiles/) · [Elevation credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md#digital-terrain-model-over-europe-eu-dem)
- **Lift opening reports** come from LiftRadar (CC BY 4.0), which reports data from Lumiplan. The map uses the source timestamp or the feed's check time, caches each request for one hour per browser, and suppresses status labels when a report is over eight hours old or a match is ambiguous. The feed covers opening reports. Val d’Isère's official app supplies queue times. [LiftRadar API](https://liftradar.eu/api) · [Lumiplan](https://www.lumiplan.com/) · [Official live openings](https://en.tignes.net/skiing/ski-area/lifts-and-pistes-live-opening) · [Val d’Isère app](https://www.valdisere.com/en/val-disere/val-disere-ski-app/)
- **Trip photo** is [Tignes.JPG by Nopple](https://commons.wikimedia.org/wiki/File:Tignes.JPG), CC0 1.0, converted to WebP and cropped to fit the trip card.

Run `pnpm data:refresh --fresh` to fetch current OpenStreetMap geometry and rebuild the assets. Without `--fresh`, the script reuses the downloaded geometry when available. Set `SKITRACK_OVERPASS` in the shell to use a different approved Overpass endpoint. Raw downloads stay in the ignored `.data-cache/` directory. Run the tests after a refresh, since a source way may have been split or retired and require updating the corresponding demo fixture.
