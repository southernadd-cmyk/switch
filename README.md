# Switch Game Hub

Independent browser-based switch-accessible game catalogue, inspired by [Benny's Accessibility Hub 2.0](https://github.com/NARBEHOUSE/Benny-s-Accessibility-Hub-2.0). Not affiliated with NarbeHouse. Upstream is MIT licensed; retain its copyright and license in any reused code.

## HUB01 — initial architecture audit

The upstream Electron hub loads a remote games manifest and embeds live games. Its protocol includes `narbe-scan-settings-request`, `narbe-scan-settings-changed`, `narbe-voice-settings-request`, and `focusBackButton` / `closeApp` actions. This project targets GitHub Pages rather than Electron.

| Game | Repository | Candidate deployment | Audit evidence |
|---|---|---|---|
| The Office Switch Edition | wrestler | https://southernadd-cmyk.github.io/wrestler/switch/ | switch/app.js and switch/vendor/narbe-choice-voice.js; focusBackButton exit |
| Switch Cab | taxi | https://southernadd-cmyk.github.io/taxi/ | js/hub-scan.js and browser-hub tests |
| Dead Signal | deadsignal | https://southernadd-cmyk.github.io/deadsignal/ | hub-scanner.ts and hub preference tests |
| Oh No, Pipes! | pipes | https://southernadd-cmyk.github.io/pipes/ | hub/scan-manager.js and communication-channel.js |
| Merlin | merlin | https://southernadd-cmyk.github.io/merlin/ | shared/scan-manager.js and communication-channel.js |

Deployment URLs are candidates pending live verification. Source inspection is not end-to-end certification. Office and Dead Signal vendor code checks same-origin peers; this may permit the new hub on the same GitHub Pages origin but cannot establish cross-origin Benny compatibility. Audit full request/response paths, including trusted origins and source validation, before modifying games. GitHub Pages project paths share an origin; avoid localStorage collisions and do not treat path boundaries as security isolation.

## Planned contract

Each game's deployed `hub.config.json` will declare schema version, stable ID, title, description, launch path, artwork, release version, and opt-in hub IDs (`switch`, `benny`), with standalone support. The hub will fetch only registered manifest URLs; validate schemas, paths and origins, fail gracefully, and launch the deployed game directly. Benny's listing remains under Benny's control; a manifest flag cannot change his catalogue without his cooperation. Do not duplicate game code or require hub redeployment for game releases.

Use existing Narbe message names where verified. Validate message source against the active iframe and expected origin; no arbitrary return URLs or Electron IPC. Central preferences must be inherited without losing standalone defaults. Test blank stops, parking, Space Brake, speech wait, focus restoration, both switch modes, and physical switch input. Suspend parent scanning while game owns focus. No scrolling in normal game selection.

## Stages

- HUB01: complete protocol and live deployment audit; this initial source inventory is recorded.
- HUB02: browser shell, independent branding, catalogue, scan and speech settings, CI.
- HUB03: versioned manifest schema and runtime registry.
- HUB04: protocol bridge and integration tests.
- HUB05: Switch Cab pilot.
- HUB06: remaining four games.
- HUB07–10: live update tests, visual polish, accessibility regressions, public deployment and documentation.

No game repositories changed during this initial audit.

## Arcade presentation

Silkscreen and Yanone Kaffeesatz are SIL Open Font License fonts, downloaded from Google Fonts at build time with their license texts. The Pages build captures all five deployed games at 1280×720 using Chromium and stores real title-screen previews locally in the hub. The catalogue still fetches each game's manifest and launches the current deployment. The daily or manually requested full build refreshes previews; ordinary hub changes reuse the last complete snapshot. Game updates do not require a hub build to play.

## Adding a game (HUB13I)
Publish a public, non-archived repository owned by southernadd-cmyk on GitHub Pages at /repository-name/, with a valid hub.config.json at that root and hubs.switch set to true. Use a unique stable ID and same-root launch/art paths. The hub discovers new games on its daily Pages build or manual workflow dispatch, then fetches each registered live manifest at runtime. Existing five entries retain their established paths, including The Office's nested path. Opting out removes a game on the next catalogue load; existing personal progress is retained. New titles use manifest artwork until a dedicated preview is supplied. Larger catalogues show three games per page, with a wrapping More games control plus recent/settings tiles. Benny's catalogue is independent.

## HUB14 — Teachers and carers
Accessibility settings → Teachers and carers contains paged switch setup, session planning, troubleshooting and shared-device privacy guidance. Read-only local player summaries show current scan and speech preferences, recent launches and optional milestone counts. Hidden milestones stay hidden. The area does not collect names, send reports, separate game saves, or assess learner ability. All controls use the hub scanner and repeat speech.

## HUB14B — Comic arcade
Comic-book visual treatment, live screenshot gallery, featured game quick launch, direct teacher/carer navigation and About panel. The scan order remains gallery first, followed by featured play and navigation; Space scans and Enter selects. The existing high-contrast setting removes the decorative background. Future game placeholder is noninteractive. The current concept is interpreted using actual game previews, not a flattened screenshot of the mockup.

HUB14C: corrected vertically clipped launcher cards, horizontal navigation icons, height-aware comic typography, actual Relaxed shift preview, and stricter ancestor clipping audit at 1753 × 772 alongside existing sizes. Full game descriptions remain spoken and available in game information rather than squeezed into small cards.

Comic typography uses Chewy (Apache 2.0) and Sniglet (SIL OFL), obtained from their corresponding Google Fonts repository directories at build time; license texts ship alongside the local font assets. Chewy is used for display titles and Sniglet for readable supporting text.

## HUB14D — Fast deployment
The Publish hub workflow has two paths:
- Push to main: restore a complete asset snapshot and publish current hub source without scanning repositories, downloading fonts, launching Chromium, or taking screenshots. Unit/syntax checks and asset validation still run. The separate Hub checks workflow continues the browser and integration tests.
- Daily 04:17 UTC or manual dispatch with Refresh catalogue, game screenshots and branding checked: run the original discovery, branding, live screenshots, browser audit and Pages publish pipeline. Untick the manual option for fast deployment.
- No valid snapshot (first build, eviction, new asset recipe, or missing/invalid file): automatically run the full path. Only a complete, validated and browser-audited full build saves a new snapshot. Cache keys include the asset recipes and unique build identity; hub code/CSS edits do not change the asset key. Scheduled refreshes replace the latest compatible snapshot. Game manifests and launched games remain live at runtime; only the discovery index and screenshots are reused.
- PR checks reuse the snapshot when available but still run browser and live integration audits. Cache misses rebuild preview assets for CI without publishing or writing the main deployment cache. All five preview files and font/license files are required.
- One Pages workflow and concurrency group prevent simultaneous publishes. An active full refresh is not cancelled by a routine push. No secrets or game saves are cached.

HUB14E: the owner-supplied blue circular universal accessibility emblem is recreated as a scalable vector for the header, favicon, Apple touch icon and social preview. The masthead no longer uses a star placeholder.

### Independent fast publishing (v2)
Routine HTML/CSS/branding changes run only syntax and unit checks on PRs; main pushes run those checks and publish independently. Branding cache keys are based only on the branding inputs. Preview/catalogue cache keys are based only on capture/discovery inputs and their validator; ordinary hub and logo edits reuse them. A scheduled or manually requested full refresh, preview source change, or missing/invalid preview cache triggers live capture. The existing validated v1 snapshot can seed both caches during migration. Logic-changing PRs and scheduled/manual CI retain full browser and live integration audits. CI uses a fixed built-in catalogue fixture for repeatable integration tests. A cold cache may still need one full refresh.
