# SkiTrack

SkiTrack is a resort explorer for tracking where you have skied. The first release covers **Tignes and Val d’Isère, France**, ahead of the **23–29 January 2027** trip.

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

- Pan, zoom and rotate the real resort map. Focus on the whole area, Tignes or Val d’Isère.
- Filter by European piste difficulty and synthetic completion status, or search for a piste by name. Select a line or an entry in the directory to inspect it.
- Toggle terrain, lifts and the separate synthetic route overlay. Switch the app between light and dark modes.
- Review three synthetic ski days, demo exploration metrics and the upcoming trip dates. The demo toggle and theme are saved in the current browser.

The demo matches are explicit fixtures at an 80% coverage threshold. Their route shapes are derived from public piste lines and contain zero recorded coordinates or health measurements. Counts are based on mapped OpenStreetMap segments, so a signed piste can appear more than once. Lengths are calculated from mapped geometry. Live opening and closure information is unavailable.

Uploads, automatic GPS matching, accounts, shared trips and Garmin synchronization are tracked in the [roadmap](ROADMAP.md).

## Architecture

- **React and TypeScript** provide the client. Tailwind supplies the baseline styles and the app theme lives in `src/styles.css`.
- **MapLibre GL JS** renders vector overlays and the locally bundled terrain image. The map chunk loads when the explorer opens.
- **Resort model** in `src/resort.ts` converts source features to the UI model. Each segment retains its upstream OSM way ID. Demo activities and their fixtures are defined in `src/demo.ts`.
- **Build-time data refresh** in `scripts/refresh-resort.mjs` downloads the bounded resort snapshot, produces relief from elevation tiles and writes runtime assets to `public/data/`.
- **Planned backend** uses Supabase Authentication, PostgreSQL/PostGIS and private storage. Real activity ingestion, ownership and sharing will be enforced server-side. The initial static build holds no private user records.

## Map data and credits

- **Pistes, lifts, roads, water and places** are derived from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The adapted database is available under the same license as [the bundled JSON snapshot](public/data/tignes-val-disere.json). The extract excludes ways marked as freeride or retired. The snapshot reports its upstream timestamp in `osmTimestamp`.
- **Terrain** comes from Mapzen Terrain Tiles on the [AWS Open Data Registry](https://registry.opendata.aws/terrain-tiles/). Produced using Copernicus data and information funded by the European Union, EU-DEM layers. See the [underlying elevation credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md#digital-terrain-model-over-europe-eu-dem).
- **Trip photo** is [Tignes.JPG by Nopple](https://commons.wikimedia.org/wiki/File:Tignes.JPG), CC0 1.0, converted to WebP and cropped to fit the trip card.

Run `pnpm data:refresh --fresh` to fetch current OpenStreetMap geometry and rebuild the assets. Without `--fresh`, the script reuses the downloaded geometry when available. Set `SKITRACK_OVERPASS` in the shell to use a different approved Overpass endpoint. Raw downloads stay in the ignored `.data-cache/` directory. Run the tests after a refresh, since a source way may have been split or retired and require updating the corresponding demo fixture.
