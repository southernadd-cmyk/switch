# Switch Game Hub

A browser-based collection of switch-accessible games designed for meaningful play through simple, consistent choice-making. Players can choose a game, adjust access preferences, practise using switches and explore personal achievements.

## Accessibility design

These games are designed around accessible choice-making, so players who use switches or find conventional game controls difficult can enjoy meaningful play with greater independence.

- One or two switches: automatic scanning or manual stepping, with clear selection feedback.
- Adjustable scan speed, input filtering, speech and options to pause or repeat information.
- Large, readable controls and clear focus indicators; important information is not intended to rely on colour alone.
- Choice-based play reduces demands for precise aiming, rapid presses and complex button combinations.
- Practice, relaxed play or turn-based decisions where appropriate; optional achievements without competitive pressure.

The five original games share a design approach and a preference bridge. Individual games have different mechanics and may expose different display or pacing options. This is an accessibility design commitment, not a claim of independent WCAG certification or universal device compatibility. See [Accessibility design and verification](docs/ACCESSIBILITY.md) for the shared requirements, game-specific considerations, verification checklist and limitations.

## Games

| Game | Deployment path | Play style |
|---|---|---|
| The Office | /wrestler/switch/ | Wrestling management and match decisions |
| Switch Cab | /taxi/ | Route choices and passenger journeys |
| Dead Signal | /deadsignal/ | Story, exploration and tactical decisions |
| Oh No, Pipes! | /pipes/ | Turn-based spatial puzzles |
| MERLIN - The Battle of Camlann | /merlin/ | Turn-based wizard strategy |

The launcher uses real game previews and a featured game, with a monitor-style interface. Atkinson Hyperlegible is used for functional text and Kablammo for display headings; both are SIL Open Font License fonts. High-contrast and large-text modes prioritise readability.

## Player tools

Front-page navigation includes Achievements, Accessibility settings and About, with Recently played appearing after a launch. Teachers and carers is available within Accessibility settings. New installations default to automatic scanning at two-second intervals with speech enabled. Saved manual-scanning preferences remain unchanged. Navigation and Tab order start with the left menu, then featured play and the game gallery. Settings include switch calibration, a practice tutorial, profiles and advanced scan, speech and display preferences. Four local profile slots store preferences, recent games and optional milestones; they are not private accounts. Game saves are not separated by profile. Achievements are optional, private on the browser, and never assessment scores.

## Architecture and integration

The hub loads validated live game manifests and launches the deployed games in a same-origin iframe. It passes scan and speech preferences and accepts validated messages only from the active frame at the expected origin. Same-origin games are trusted code, not isolated security principals. Parent scanning stops while a game owns focus. The game can request a return to the launcher. Existing compatibility identifiers in the protocol are retained to avoid breaking game integrations.

- [Manifest format](docs/MANIFEST.md)
- [Preference bridge](docs/PROTOCOL.md)
- [Game achievements](docs/game-achievements.md)
- [Accessibility design](docs/ACCESSIBILITY.md)

For a new game, publish a valid hub.config.json at the root of its deployed repository, set hubs.switch to true, and use stable IDs and paths confined to that game. The daily or manually requested catalogue discovery identifies eligible public repositories owned by the project owner; the five original entries retain their registered paths. New games can use their manifest artwork until a dedicated preview is available. Larger catalogues paginate. Preserve required copyright and licence notices in reused code.

## Deployment and verification

Routine pushes publish using independent cached branding and game-preview assets. HTML/CSS changes reuse both; branding changes regenerate only branding, and capture/discovery recipe changes or missing preview caches require a full refresh. The scheduled or manually requested full Pages build refreshes discovery and live screenshots, validates assets and runs the hub browser audit. Main pushes run syntax and unit checks; significant PRs and scheduled/manual CI run full browser and live integration checks. A cold cache may require a full rebuild.

Run npm run check and npm test for local syntax and unit checks. Browser audits exercise navigation, scan preferences, profiles, achievements, support pages and live protocol integration. Physical device testing and manual visual/accessibility checks remain necessary; synthetic integration events do not establish that every game milestone or accessibility scenario has been played through.

### Managing local profiles
Accessibility settings → Teachers and carers → Manage profiles lets a parent, teacher or carer clear a single saved player slot. The confirmation screen describes permanent loss of that player's hub preferences, history, milestones, game awards and cumulative progress. Cancel preserves all data. Clearing an inactive slot makes it available again; clearing the active slot resets it to default accessibility preferences and retains the active slot. Other player profiles and shared game saves remain untouched. This is a local management tool, not authenticated administrator access.

Profile-aware game saves are being introduced through explicit manifest opt-in. Integrated games store separate progress for each local player; unintegrated games retain shared saves. Game information identifies which behaviour applies. Clearing a profile removes its namespaced game records and replaces its save identity. Original standalone saves remain separate and untouched.
