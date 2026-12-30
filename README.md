# LIDOM

ESPN-style native iOS app and Cloudflare Worker backend for the **Liga de Béisbol Profesional de la República Dominicana** (LIDOM).

The Worker normalizes the public MLB Stats API (`sportId=17`, `leagueId=131`) into a cached REST API, stores push / Live Activity registrations in D1, and polls live games every minute to send APNs alerts.

## Monorepo

| Path | What it is |
| --- | --- |
| `worker/` | Cloudflare Worker (TypeScript, D1, Cron Trigger, Vitest) |
| `ios/` | SwiftUI iOS 17+ app + WidgetKit Live Activities extension (XcodeGen) |
| `web/` | Pelota Invernal Vite + React web app |
| `docs/` | GitHub Pages redirect pages that forward old `/lidom-live/` links to the custom domain |
| `web-worker/` | `pelota-web` Cloudflare Worker that serves the built site (`web-dist/`) on `pelotadominicanainvernal.com` |
| `.github/workflows/ci.yml` | Worker tests + iOS simulator build |

The web app is published at [https://pelotadominicanainvernal.com/](https://pelotadominicanainvernal.com/). The old address https://ourhootshouse.github.io/lidom-live/ redirects there.

## Data source

Live LIDOM data comes from the keyless MLB Stats API:

- Teams: `GET /api/v1/teams?sportId=17&leagueIds=131&season=2026`
- Scores: `GET /api/v1/schedule?sportId=17&leagueId=131&date=YYYY-MM-DD&hydrate=linescore,probablePitcher,flags,team`
- Standings: `GET /api/v1/standings?leagueId=131&season=YYYY&standingsTypes=regularSeason,postseason`
- Game detail: `/game/{gamePk}/boxscore`, `/linescore`, `/playByPlay`
- Roster: `/teams/{teamId}/roster?season=YYYY&rosterType=active`

Round Robin games use `gameType: "L"`. Finals use `"W"` or `"F"`. Regular season uses `"R"`. If MLB does not return postseason standings, the Worker derives Round Robin W-L, PCT, GB, L10, STRK, and DIFF from completed `gameType=L` results.

Team IDs: Licey `672`, Águilas `667`, Toros `668`, Estrellas `669`, Gigantes `670`, Escogido `671`.

## Worker API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness |
| `GET` | `/api/teams` | Brand colors, short names, stadiums, MLB team IDs |
| `GET` | `/api/scores?date=YYYY-MM-DD` | Slate with linescore, outs, runners, probable pitchers |
| `GET` | `/api/games/:gamePk` | Linescore, boxscore, play-by-play |
| `GET` | `/api/standings?season=YYYY` | Regular season + Round Robin |
| `GET` | `/api/schedule?teamId=&startDate=&endDate=` | Schedule |
| `GET` | `/api/teams/:teamId/roster?season=YYYY` | Roster grouped by position |
| `POST` | `/api/devices/register` | APNs device + favorite team + alert prefs |
| `DELETE` | `/api/devices` | Unregister device (`token` in JSON body or `X-Device-Token`) |
| `POST` | `/api/live-activities/register` | Live Activity push token |
| `DELETE` | `/api/live-activities` | Unregister Live Activity (`token` in JSON body or `X-Device-Token`) |

A Cron Trigger (`* * * * *`) no-ops outside the AST evening window unless a game is already live. During the window it diffs `game_states` in D1 and sends:

- APNs `alert` pushes for game start, score changes, and finals
- APNs `liveactivity` updates (`apns-topic: <bundleId>.push-type.liveactivity`), including `event: "end"` when a game goes Final

APNs JWTs are signed with ES256 via Web Crypto. No Node-only crypto libraries.

## Local Worker development

```bash
cd worker
npm install
npx wrangler d1 migrations apply lidom-db --local
npm test
npx wrangler dev
```

Create the remote D1 database and put its id in `worker/wrangler.toml`:

```bash
cd worker
npx wrangler d1 create lidom-db
npx wrangler d1 migrations apply lidom-db --remote
```

Set APNs secrets (token-based .p8 key):

```bash
npx wrangler secret put APNS_KEY          # contents of AuthKey_XXXX.p8
npx wrangler secret put APNS_KEY_ID
npx wrangler secret put APNS_TEAM_ID
npx wrangler secret put APNS_BUNDLE_ID    # com.ourhootshouse.lidom
npx wrangler deploy
```

`APNS_BUNDLE_ID` is also set as a non-secret var in `wrangler.toml`. Copy `worker/.dev.vars.example` to `worker/.dev.vars` for local push testing.

## iOS app

Requirements: macOS, Xcode 16+, [XcodeGen](https://github.com/yonaskolb/XcodeGen).

```bash
brew install xcodegen
cd ios
xcodegen generate
open Lidom.xcodeproj
```

Targets:

- `LidomApp` — Scores, Schedule, Standings, Rosters, Settings
- `LidomLiveActivityExtension` — Lock Screen + Dynamic Island Live Activities

Shared App Group: `group.com.lidom.app`. Bundle ID: `com.lidom.app`.

First launch asks for a favorite team (stored in the App Group). In **Settings**, set the Cloudflare Worker URL after deploy. The default placeholder is `https://lidom-api.workers.dev`. Enable **Use mock preview data** to browse without a backend.

### AdMob ads

The iOS app ships with Google's official **test** AdMob IDs so TestFlight builds can show banners and interstitial pop-ups immediately. Before an App Store release, replace these three keys in `ios/project.yml` (XcodeGen regenerates `ios/LidomApp/Info.plist` from that file):

1. `GADApplicationIdentifier` — AdMob App ID (`ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy`)
2. `AdMobBannerUnitID` — banner ad unit ID
3. `AdMobInterstitialUnitID` — interstitial ad unit ID

Keep `ios/LidomApp/Info.plist` in sync with those values. Google Mobile Ads is linked only to `LidomApp`, not the Live Activity extension.

On a device:

1. Enable Push Notifications and Live Activities for the App ID.
2. Set your Development Team in Xcode.
3. Run `LidomApp` on a physical iPhone for APNs / Live Activities (simulator push is limited).
4. Pin a Live Activity from Game Detail. The app registers `activity.pushTokenUpdates` with the Worker.

### TestFlight

1. Archive `LidomApp` in Xcode with a Distribution certificate.
2. Upload to App Store Connect.
3. Point the production build at the deployed Worker URL.
4. Use production APNs (`sandbox: false`) for TestFlight / App Store devices.

## Web app

```bash
cd web
npm install
npm run dev
npm run build
```

`npm run build` builds the production site into `web-dist/` for the `pelota-web` Worker and writes redirect pages to `docs/` for GitHub Pages. Deploy the site with `cd web-worker && npx wrangler deploy` after building. The client reads live data from `https://lidom-api.ourhootshouse.workers.dev`.

## CI

GitHub Actions runs `npm test` for the Worker on Ubuntu and generates the Xcode project with XcodeGen, then builds `LidomApp` for the iPhone 16 simulator on `macos-15` with signing disabled.
