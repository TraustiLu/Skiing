# SkiTrack roadmap

**Trip target:** Tignes and Val d’Isère, 23–29 January 2027. The trip release should support friends’ manual uploads, an interactive progress map, private accounts with opt-in group sharing, and owner-only Garmin synchronization if the Personal API terms permit this deployment and use.

## Phase 1 · Resort map

- [x] Establish the Git repository, React/TypeScript workspace, Tailwind theme and MapLibre explorer.
- [x] Bundle attributed OpenStreetMap pistes and lifts for Tignes and Val d’Isère with shaded terrain.
- [x] Support pan, zoom, rotation, sector views, filtering, search and interactive piste details.
- [x] Label demo activity, separate traces from piste geometry and distinguish completion from live opening status.
- [x] Add an exploration overview, demo activity history, trip preview and light/dark preferences.
- [x] Add a 3D terrain view alongside 2D and a dedicated Val d’Isère town focus.
- [x] Add named lift detail on hover and tap, timestamped opening reports, and Shift-drag rotation.
- [ ] Integrate queue times if the operator makes a public feed available.
- [x] Preview trip and day leaderboards with labelled synthetic performances.

## Phase 2 · Uploads and matching

- [ ] Parse FIT, GPX and TCX into a normalized activity schema. Preserve measurement provenance and optional fields. Add file limits, multi-file and drag-and-drop uploads, progress and duplicate handling.
- [ ] Segment stationary, lift and skiing intervals. Score candidate pistes by distance, bearing, elevation and continuity. Record coverage, repeats, confidence and algorithm version. Review ambiguous and off-piste observations.
- [ ] Build coherent piste identities above source segments. Provide correction, deletion and reprocessing. Test synthetic intersections and parallel pistes plus authorized real recordings.
- [ ] Calculate core activity, daily and trip statistics with explicit units and data availability.

## Phase 3 · Accounts and storage

- [ ] Configure Supabase Auth and migrations for resorts, pistes, activities, samples, matches and trips.
- [ ] Enforce ownership and least-privilege storage policies. Verify account isolation, cross-device persistence, data export and account deletion.
- [ ] Document environment variables and deployment configuration for each service. Keep secrets server-side and out of Git.

## Phase 4 · Shared trips

- [ ] Create and join dated trips by invitation. Make route, piste history and aggregate sharing independently opt-in.
- [ ] Add member overlays, group completion filters, date filters, day/trip comparisons and end-of-trip summaries.
- [ ] Connect competition rankings to explicitly shared metrics. Require separate opt-in for heart rate and sleep, and use comparable sleep scores for shared ranks.
- [ ] Test unauthorized access and sharing revocation. Keep health details private.

## Phase 5 · Garmin Connect Personal API

- [ ] Review the current key-issuance terms for private synchronization in this multi-user app. Confirm permitted retention and sharing before enabling Garmin data in trip views. Garmin describes the Personal API as access to a user's own data for personal applications. [Garmin Personal API FAQ](https://developer.garmin.com/gc-developer-program/personal/personal-faq/)
- [ ] Put the key in the deployment secret store, bind sync to the owner's account, and use Garmin's official key-to-token flow and permitted activity resources.
- [ ] Implement manual and scheduled incremental imports, historical backfill, deduplication through the shared import pipeline, expiry status and safe errors.

## Phase 6 · Trip release

- [ ] Verify on real phone hardware and real authorized activity exports. Check data isolation and backups, and deploy to a suitable host.
- [ ] Document deployment, supported devices and formats, and how to add resorts.
- [ ] Schedule optional achievements, ZIP imports, satellite views, replay, heatmaps and PWA support after the trip-critical workflow. Keep achievements centered on exploration.
