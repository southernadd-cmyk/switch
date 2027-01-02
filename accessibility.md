# Switch Game Hub — accessibility specification

This is the canonical hub accessibility reference for players, carers, developers and testers. It describes the implementation on the hub and the acceptance requirements for integrated games. Requirements are not automatically verified features of every game.

## 1. Purpose and scope

Provide meaningful, independent, enjoyable choice-based play for people who use one or two assistive switches or benefit from simplified controls. Avoid equating achievements with ability, educational attainment or clinical progress. Preserve player agency, including the option to pause, repeat information, change preferences and leave a game.

The hub is a browser launcher; individual games implement their own mechanics and access interfaces. The following distinguishes implemented hub behaviour from game requirements and test targets. No independent WCAG certification or universal assistive-device compatibility is claimed.

### First-run welcome
The normal Hub entry shows a modal introducing its purpose, crediting Benny’s Hub (SwitchedGames), and linking to the GitHub repository and the Hub’s Parents, teachers and carers information. It follows the same per-player switch mapping, scan interval, neutral stop, pause, speech and parking settings as the rest of the Hub. The first two choices enter the Hub, or enter and persistently dismiss the welcome on this browser. The next two choices are clearly labelled external links; selecting one opens a new tab, never merely highlighting it. The fifth choice opens the internal Parents, teachers and carers information; Back to welcome returns to the welcome without changing its saved dismissal preference. External sites have their own access behaviour and may require browser navigation to return. Native modal isolation prevents background input; keyboard focus stays inside, and small or magnified viewports reflow with scan-based reveal. About → Welcome screen reopens it, without clearing dismissal. Direct library bookmarks and game-preview URLs go directly to the requested view.

## 2. Input contract

| Input | Automatic (one switch or Select + Pause) | Manual (two switches) |
| --- | --- | --- |
| Enter | Select current highlighted button; resume parking or pausing | Select current highlighted button |
| Space | One switch: choose. Select + Pause: pause or resume, never choose. Both modes resume a parked scan. | Advance one scan stop |
| Pointer/touch | Activate button | Activate button |
| Tab | Native keyboard focus navigation | Native keyboard focus navigation |

In optional hub keyboard mode, Tab/Shift+Tab move focus, and Enter/Space activate the focused button; no automatic scanner runs outside practice panels.

For manual scanning, configure Next as Space and Select as Enter. Automatic scanning has a separate per-player choice in Accessibility settings → Auto input. In One switch mode either input selects; in Select + Pause mode button 1 (normally Space) pauses or resumes and button 2 (normally Enter) selects. The Hub maps the same roles to games: a single switch's Space becomes Enter, while a dedicated Pause remains Space. No input sequence changes the setting. The legacy pause preference did not describe the connected hardware, so profiles without a saved input choice use One switch. Set Select + Pause before handing over a two-switch automatic setup.

A switch press that turns on a mode needing another switch (Auto Scan: Off, or Select + Pause) opens **Keep this mode?** first. The new mode is tried but not saved. The player keeps it by using it to choose Keep this mode; otherwise the old mode returns after 30 seconds plus four scan intervals, or on Go back, a reload or a hidden page. A change made by mouse, touch or Tab and Enter applies at once, because the same input can undo it. When a switch press inside a game turns automatic scanning off, the change applies at once, but the old mode returns if only one switch has been used after 30 seconds and at least four presses. If the player leaves the game before using both, the hub asks there.

Choosing another player by switch asks **Change to Player 2?** in the same way when that player's settings need another switch, or ignore a key the current player uses. The change is not saved until the new settings are used to choose Keep; otherwise the first player comes back.

If the switch interface sends other keys, use Accessibility settings → Test and calibrate switches → Choose switch keys. The player presses the switch for each button; after 20 seconds without a press, or on Escape or Cancel, nothing changes. Choosing a key the other button already uses swaps them. The choice is saved per player. Space and Enter keep working unless they are given to the other button, so a supporter can always operate the hub. A left, middle or right mouse click can be chosen in the same way.

A chosen click counts anywhere in the hub or game, wherever the pointer is, and never also clicks what is under it. Hold Shift for a normal click. Because left click stops the mouse pointing and clicking, it is tried first and saved only if button 2 is pressed within 20 seconds; otherwise the old switches return. The pointer must be over the browser page, so full screen helps. Touch and side mouse buttons cannot be chosen, and touch keeps working normally.

Games keep listening for Space and Enter: the hub translates the chosen keys inside the game frame, so games need no changes and should not add their own remapping. Text fields still accept typing. Game instructions must use switch roles rather than key names. Translated presses are script-made, so games must not require `event.isTrusted`. Native keyboard mode in games that support it is not translated.

For keyboard or screen-reader navigation, open **Accessibility settings → Keyboard navigation** and switch it on. The same control is still available under Advanced accessibility → Scanning options. Tab and Shift+Tab move focus. Enter or Space activates a button. This stops Hub scanning except during switch practice and calibration. Simply pressing Tab never switches modes. Reload to restore scanning, or turn keyboard navigation off in settings.

Games that declare `keyboardNavigation: 1` receive their own keyboard mode on launch. For other same-origin games the Hub requests manual choices for this session only. Use Tab to reach menu buttons and Enter to choose. Where the game uses a highlight instead of buttons, Space advances and Enter chooses. Shift+Escape returns to the Hub. A manual highlight is not the same as native navigation or a verified screen reader experience; test each game's menus, gameplay and exit separately.

### Scan behaviour implemented in the hub

- Each screen starts at a neutral position, with no choice highlighted. Enter at a neutral stop does not activate a game action.
- Scan order follows the buttons in the current panel's DOM. The default Play Station has three main choices: the current player's most recently played game (or Choose a game for a new player), Choose a game (or Start here for a new player), and Surprise me. While a returning player's last game is unresolved, the main card reports loading as noninteractive text, not a scan or Tab stop; the available navigation remains usable. When the catalogue resolves, only the real game title is offered for continuation, and the current scan choice is preserved. If that game is unavailable, Recently played remains available instead. Surprise me opens an unplayed game's information and never launches it automatically. Player/profile, achievements, accessibility and About follow. The bookmarkable library (?view=library) uses the existing Start here, Select profile, Recently played (when available), Browse by genre, game titles/pagination, Achievements, Accessibility settings, About and Home scan order. Opening the library from home starts at the first available game. Roomy desktop screens show a title list of up to nine games, or eight plus paging, with a single preview that follows the highlight; it is not a switch stop. An overflowing preview is keyboard-scrollable, and its full contents are available on the game information screen. Larger text keeps the same title-list and preview layout on wide screens, with fewer choices per page and larger text. Wide desktop layouts retain the console down to 501 CSS px in height; shorter desktops arrange artwork beside the text and reduce page size below 551 CSS px. Narrow or very short layouts show the summaries in the cards instead. Phones show one to three games per page according to viewport height. The internal switch scanner speaks the short game title; the accessible button name includes the displayed summary. Enlarged text can reflow and scroll. Browse by genre offers optional filtered galleries, with All games restoring the full catalogue; choosing a genre, or All games, starts at the first card of the resulting gallery in every input mode, as paging does. Returning from a game restores its card and filtered page, or the original Play Station choice if launched from home. There is no separate featured game; each game card opens its information screen, which has Play, Read information, Back to games, Home and Accessibility settings choices (plus Another suggestion when opened through Surprise me), and Offline options for downloadable titles. Back from settings restores the same information screen and its settings choice without starting the game.
- On changing catalogue pages with More games, Back to first page or Previous games, every input mode starts at the first card on the new page: automatic scanning after the page announcement and the scan interval, manual scanning and keyboard navigation straight away. Later loops include all Hub navigation again. Chosen parking still waits for the player to resume.
- After the final choice, scanning passes through a neutral stop before the first choice. Manual mode advances only on Space; automatic mode uses the configured interval.
- A visible outline and text status communicate the current choice. Short spoken labels are optional. Decorative icons are hidden from assistive semantics.
- Keydown auto-repeat is ignored. Each key has its own minimum accepted-press interval. Holding a switch is not a required action.
- In Select + Pause mode, pressing Pause repeatedly only pauses or resumes. Either switch can resume without choosing. Pressing Select on a single-switch profile never changes the other switch's role.
- Off parking scans continuously; Chosen parking parks after a selection in the hub; Auto parking parks after the selected number of completed loops. A press of any switch resumes parked scanning rather than selecting an action.
- Wait for speech delays the next automatic scan step until the utterance finishes, reports an error or reaches a bounded recovery timeout. A full scan interval follows completion. Detailed narration holds scanning independently; an accepted switch press dismisses narration without selecting an action. Chosen parking waits until narration completes or is dismissed. Returning to a visible tab preserves brake and parking states. Without it the interval continues independently. Browser speech availability and event delivery vary.
- Changing panels resets the scan to neutral and moves keyboard focus to the new panel, so Tab starts at its first button. Changing a setting keeps focus on that setting. Returning from a game focuses the choice that launched it and restarts the scanner. The hub stops scanning while a game is active and when its document is hidden; visibility restoration resets the hub scanner.
- The tutorial deliberately allows practice of braking and bypasses normal parking rules.

### Player-facing control wording (all games, including development builds)

- One-switch mode: “Wait for the highlight, then press your switch to choose.” Routine screens must not mention a second switch. If scanning is parked or paused, say “Press your switch to resume.” Mention the optional pause switch only in configuration or when the player has paused scanning.
- Two-switch mode: “Next switch moves the highlight; Select switch chooses.” Only mention holding Next to go backwards if the game supports it. Do not require holds or timed presses.
- Do not show or speak Space, Enter, Tab, arrow-key names, custom mapped keys, or mouse-button mappings as normal switch-mode control tips. Use the roles on title screens, help, tutorials, status messages, settings feedback, and visible/accessible labels.
- Exception: actual key names belong in dedicated setup/calibration key-mapping screens or the explicitly selected native keyboard mode. The physical mappings, key events, and compatibility protocol remain unchanged. A game may offer separate optional keyboard instructions without using them in switch gameplay.
- Apply this standard to every published, preview and in-development game. Test both control modes, including parked/paused states, custom mappings and spoken labels. A screen that only hides the words visually but still speaks them is not compliant.

### Integrated game requirements

Core play, setup, pause, help, decisions, results and exit must be reachable through either switch mode. No mandatory pointer precision, rapid sequence, simultaneous inputs, sustained hold, timed reactions or extra keys. Optional keyboard shortcuts must never be the only route.

Use predictable neutral stops, visible and spoken focus, supported scan interval/filtering, brake, parking and speech-wait settings. Preserve useful selection context on Back in nested grids, lists and submenus where appropriate; provide a scannable Back choice. Avoid accidental actions after held input, focus changes, speech interruption or screen transitions. Automatic opponent turns and unattended animation should not demand repeated presses. An explicit accessible exit is required; a long-press return shortcut is not required.

## 3. Implemented hub settings and defaults

| Setting | Default | Available choices / behaviour |
| --- | --- | --- |
| Scan mode | Automatic | Automatic or manual |
| Scan interval | 2 seconds | 1, 2, 3, 4, 5 seconds |
| Speech | On | On/off |
| Switch keys | Button 1 Space, button 2 Enter | Any two different keys, or left, middle or right click, except Escape, Tab, modifiers, locks, F5, F11 and F12 |
| Auto input | One switch | One switch or Select + Pause. Saved per profile and independent of manual Next/Select. |
| Input filter | 50 ms | 50, 100, 200, 300 ms; measured from the last accepted press and its release, and kept across screen changes |
| Wait for speech | On | On/off |
| Scan parking | Off | Off, chosen, auto |
| Loops before parking | 2 | 1, 2, 3 |
| Voice | System default | Browser-provided voices (up to first 100 in UI) |
| Speech speed | 1× | 0.5, 0.75, 1, 1.25, 1.5, 2× |
| Speech volume | 100% | 25, 50, 75, 100% |
| Speech pitch | 1 | 0.5, 0.75, 1, 1.25, 1.5 |
| High contrast | Off | On/off |
| Larger text | Off | On/off |
| Reduced motion | Off | On/off; OS reduced-motion preference also respected by hub CSS |
| Highlight colour | Yellow | Yellow, cyan, white, pink |

Basic settings are in Accessibility settings. Input filtering is in Test and calibrate switches. Display, speech and scanning pages sit under Advanced accessibility. Settings are saved per player; supported integrated games inherit scan, voice and display preferences through the documented bridge. Game-specific controls may offer additional options; verify the individual manifest and implementation.

## 4. Speech, information and cognitive access

The hub uses browser speech synthesis, cancels superseded announcements and keeps visual text/status equivalents. It offers repeatable game information, About, tutorial instructions, guidance, player summaries and achievement descriptions, plus a test speech action. Speech is optional and is not a screen reader replacement. Voice availability, pronunciation, audio routing, browser autoplay policies and speech completion depend on environment. The hub selects compatible English voices using the shared zero-based index convention, prioritises the saved voice name, and refreshes the voice picker when browser voices load. A temporarily unavailable voice uses a playback fallback without changing the saved hub preference. In the historical TTS07 stage, the five original game managers were updated to retain saved names during voice enumeration. The subsequent TTS08 live audit checked preference exchange and profile restoration in that original scope. The 2 January 2027 offline release journeys are recorded separately below; consult CI and release records for version-specific results.

Games must use concise choice labels (especially during scanning), preserve complete descriptions in an accessible detail/review action, and communicate meaningful state changes and risks without requiring colour, sound or animation alone. Explain rules and consequences before committing. Offer replay of critical instructions, board summaries or status when appropriate. Avoid competing announcements, unnecessary confirmation screens and time limits on reading. If speech is interrupted or unavailable, visible controls and text must remain usable. Help and recovery must be reachable without relying solely on speech.

## 5. Visual, motor and layout access

The hub uses native buttons, meaningful headings, named panels, a live text status region, focus styling, explicit active-profile labels and aria-pressed for the selected profile. Lexend is used for functional text (labels, descriptions, status and settings); Mooli is display typography for the hub title and section headings only. High contrast, large-text and forced-colours modes use Lexend for headings too. Preview images and symbols supplement rather than replace textual labels.

Routine desktop screens are designed to avoid scrolling (CSS uses a fixed viewport for widths above 600 px and heights at least 420 px). Small/narrow layouts can scroll; do not claim scroll-free operation at all screen sizes. Larger catalogues, milestones and guidance are paginated.

Games must keep essential controls visible, provide sufficiently large and spaced targets, support a clear focus outline and selected-state text/shape, avoid colour-only meaning, avoid flashing or distracting effects, and provide reduced-motion or simpler presentation options where applicable. Verify zoom, reflow, text sizing, focus not obscured, contrast, orientation and small viewports; CSS alone does not demonstrate conformance. Prefer pagination over requiring switch users to scroll.

## 6. Practice and supported independence

Calibration displays Space, Enter, filtered presses and successful practice selections. The player can adjust scan mode, scan speed and filtering, reset counters and practise without launching a game. The guided tutorial covers target acquisition, a choice among alternatives, and returning safely through neutral stops. It supports both switch modes without changing saved preferences; mistakes are retryable.

The Parents, teachers and carers area is reached through Accessibility settings. It has a game guide (level of challenge, possible obstacles, content and tips for each listed game), an explanation of every accessibility option, and published research with a link to each source. It also includes setup, session planning, troubleshooting, privacy guidance, read-only local summaries and profile management. Guidance and summaries are paginated and repeatable through speech. Encourage the player to choose pacing and preferences; avoid interpreting launches or milestone counts as capability measures.

## 7. Profiles, game saves and privacy

Select profile is available from the Play Station and game library navigation. Four local slots display Player 1–4 with active/new labels. A new slot copies current preferences. The header displays the active player and switch mode. Selection restores that slot's saved preferences and resets the scanner. Back to games returns directly to the launcher.

Hub preferences, up to five distinct recent launches, milestone visibility/state, game awards and cumulative game events are local and profile-scoped. No login, password, remote account or learner-report upload is implemented. The slots are not private from other users of the same browser.

### Game save contract v1

- Only games advertising profileSaves: 1 in the deployed manifest receive a hubProfile query parameter (32 lowercase hexadecimal characters).
- Store gameplay data under switch-hub-save-v1:<hubProfile>:<game-id>:<record>. Keep shared access preferences separate.
- Validate a same-origin parent and /switch/ host path; invalid or malformed profile context must not overwrite standalone saves. Never silently fall back to legacy progress in profile mode.
- Keep standalone and other host save namespaces intact. No automatic legacy migration is promised. The hub retains random slot identities across reloads and rotates an identity when clearing a slot.
- Unintegrated games retain shared saves; the game information screen labels the advertised behaviour. Verify actual storage isolation before declaring support.
- If the hub cannot persist a required save identity, it blocks an opted-in launch and provides an explanation.
- This is logical separation among trusted same-origin applications, not security isolation or authentication.

### Clearing a profile

Accessibility settings → Parents, teachers and carers → Manage profiles. A separate confirmation explains permanent data loss; Cancel is first, and the warning can be read aloud. Confirmation clears only that player's hub state and records under its namespaced game prefix. Inactive slots become available; the active slot receives default settings. Other profiles and standalone/shared records are preserved. No built-in recovery is offered. Storage quotas, browser clearing, private browsing and different devices can affect persistence.

See [profile and preference protocol](docs/PROTOCOL.md) for the authoritative wire contract.

## 8. Optional achievements

Personal milestones recognise exploration and practice, including distinct successfully loaded game pages and tutorial completion. Failed, stalled or abandoned initial loads do not count as launches or appear in Recently played. A successful page load does not itself prove every game asset or mechanic is ready. Game achievements are manifest-defined; the hub tracks direct unlocks and distinct occurrence IDs for cumulative events per profile and game. Earned/not-yet-earned labels are visible and can be spoken. Hide milestones removes the achievement display from that profile's view, not the underlying data. No competitive pressure, required goals, scores or assessment claims. Developers must emit events only at real completed gameplay milestones; never unlock from another player's shared save.

## 9. Game-specific acceptance requirements

| Game | Accessibility approach and checks |
| --- | --- |
| The Office | Management and match choices instead of precision wrestling controls; verify short recruitment scan labels, full financial details on inspection, quarter-star ratings spoken, commentary pause/replay, guided options, readable match presentation, career and unfinished-match recovery. |
| Switch Cab | Discrete route choices; verify relaxed play removes police/rival pressure and strikes, GPS options and clear destination/route descriptions; check both modes and avoid forced reaction timing. |
| Dead Signal | Turn-based narrative and tactical choices; verify distinct one-switch Select, manual Next and optional Pause roles, inherited preferences, repeatable status, journal without unnecessary confirmation, relaxed recovery, readable cockpit and alternative presentation. |
| Oh No, Pipes! | Row/column scanning; verify Back restores the row, spoken entry and pipe shape/preview, board summary and special-square descriptions; explain Run water commitment and Undo consequences before selection; ensure board is intelligible without colour. |
| MERLIN — The Battle of Camlann | Turn-based grid, spell and movement choices; verify spoken coordinates/targets and creature identification, optional visual IDs, tutorial and spell library, automatic opponent turns, accessible battle outcomes and Back/exit. |
| Civilization II — Switch Edition | Turn-based empire management; verify Quick Play stage announcements, current tile and terrain inspection, unit/city orders, diplomacy, research, end-turn feedback, native save/load and switch-accessible return. |
| Football Manager 1990 | Turn-based football management; verify readable squad and tactics decisions, pre-match review, match events and results, no compulsory rapid inputs, season/career save and resume. |
| Ink & Ember | Discrete three-dimensional board choices; verify board layers, legal moves and non-colour ownership, clear opponent/result feedback, authored puzzle progress, match/puzzle save recovery and Back. |
| SCP: Unremembered | Turn-based exploration and command decisions; verify roster readiness, daylight and night risks, meaningful state descriptions, story and encounter alternatives, campaign progress and pause/exit. |
| Hell Descent | Discrete movement, turning, inspection and combat; verify direction/position and threats in text, map fallback where needed, readable puzzles and notebook, turn-based pacing, checkpoint recovery and save/exit. |
| The Swamp Gate | Untimed document inspection and decisions; verify clear identities, rules and evidence, consequences without colour-only cues, accessible review, night progression and returned/save state. |
| Headswap | Turn-based robot movement and head abilities; verify legal choices, current head/health, targets and hazards, attack feedback in text, safe Back, trial results and saved progress. |
| Broom, Stop! | Spell sequence puzzles; verify board and tub states, legal commands and progress without colour alone, Undo/Reset/replay, solved-result feedback and campaign progress. |
| Scree! | Discrete racing choices; verify route/rival/noise descriptions, current race state and consequences, pacing without reaction timing, challenge results and campaign/race records. |
| Beneath a Steel Sky | Point-and-click adventure through switch overlay; verify object/scene/action selection, dialogue and text equivalents, traversal without pointer precision, reading/replay, ScummVM save/load and return. |
| The Goblin’s Rest | Turn-based tavern management; verify clear guest requests, resources and consequences, market/service decisions, day advance, repeatable summaries and saved run recovery. |
| Dawn Chorus | Untimed birdsong scheduling; verify bird identity, rhythm positions and overlap/gaps visually and in spoken/text equivalents, legal edits, clear validation, puzzle progression and save recovery. |
| Scrapzilla | Turn-based robot fights and parts selection; verify movement and salvage/garage decisions, current parts/health, legal actions and feedback, collected parts records, saved-load recovery and rendering fallback where supported. |
| Far Lantern | Untimed space trading/navigation; verify map destinations, job terms/deadlines, trade forecasts and cost information, travel consequences and crew status, neutral focus and saved voyage recovery. |
| Thornmoot | Untimed questions and votes; verify role introduction, questions/answers, law choices and vote feedback, notebook and contradictions, debrief, role-specific records and resumable full games. |
| Dr Gary Pringle | Turn-based first-person puzzles; verify orientation, available moves/gateways, Walk to distance and turn cost, hazard and completion feedback, puzzle/level progress and saved recovery. |

This table covers the 21 titles in the 2 January 2027 release catalogue. These are **acceptance targets**, not a completed per-game compliance checklist or proof that all scenarios have passed. The games’ current source and play links are in the [catalogue](README.md#games). Check the exact deployed version and each title’s documentation when recording evidence.

## 10. Integration requirements

Use [manifest v1](docs/MANIFEST.md), [shared settings and exit protocol](docs/PROTOCOL.md) and [achievement protocol](docs/game-achievements.md). Preserve existing Narbe compatibility identifiers. The hub checks active iframe and exact origin for incoming messages; same-origin games are trusted, and the iframe sandbox is not an independent security boundary. Do not send sensitive learner data.

Games must inherit supported scan and speech preferences before normal play, handle updates, and allow standalone use if no host exists. Provide a scannable exit that uses the supported host return message (focusBackButton or closeApp). Parent scanning is suspended during play. Do not rely on Escape being received by the parent from within an iframe. Shared display settings are supported through the documented bridge for opted-in games; settings beyond that contract are not guaranteed.

## 11. Verification and release checklist

Record game/release, date, device, switch hardware/mapping, browser/OS, viewport, settings, expected/actual result and unresolved issues.

| Area | Required verification |
| --- | --- |
| Input | Both modes with keyboard equivalents AND physical switches; neutral, wrap, brake, all parking modes, debounce, held keys, accidental double actions. |
| Navigation | Every required action reachable, Back/cancel, nested row restoration, first/last choices, no hidden selectable controls, return from game, focus and visibility changes. |
| Speech | On/off, voice/speed/volume, wait, replay, cancellation, unavailable speech and visual equivalents; test actual audio with assistive devices. |
| Layout | Default/large text/high contrast/reduced motion; all essential controls fit supported desktop viewports, narrow screen reflow, browser zoom, focus and contrast, forced colours. |
| Gameplay | Representative full sessions, tutorials, relaxed options, non-colour board/state information, interrupted actions and save recovery. |
| Profiles | Switch from home, preferences restored, unique game identities, progress/history/achievement isolation, reload, invalid launch, clear/cancel, standalone preservation. |
| Host | Real manifest, shared settings both directions, focus ownership, exit, standalone fallback, validated and deduplicated achievement messages. |

### Evidence available

See [speech audit and manual acceptance checklist](docs/TTS-AUDIT.md) for the TTS01–08 implementation record, automated coverage and outstanding acoustic/physical-device checks.

The original hub browser audit recorded in December 2026 covered 1920×1080, 1753×772, 1366×768, 1280×720, 1024×768, 768×1024 and 390×844, including tile bounds, labels, keyboard scan order, settings, calibration, profiles, tutorial, achievements and management. That historical live integration audit launched the five original games and checked manifest definitions, preference exchange, synthetic achievement events, thresholds/duplicates, profile achievement isolation and reload. PR #32 passed these checks for the front-page profile change ([PR](https://github.com/southernadd-cmyk/switch/pull/32)). Those checks did not play through every gameplay event or prove that every live game save was isolated; they remain evidence for that earlier scope, not the current catalogue.

On 23 December 2026 the project maintainer reported testing the most recent version of every game then in the hub with physical switches, in both one-switch and two-switch use: The Office, Switch Cab, Dead Signal, Oh No, Pipes!, MERLIN, Civilization II, Football Manager 1990, Ink & Ember, SCP: Unremembered, Hell Descent, The Swamp Gate, Headswap, Broom, Stop! and Scree!. The hardware was a [Pretorian SimplyWorks Switch Set](https://www.pretorianuk.com/simplyworks-switch-set/): two SimplyWorks Switch 75 wireless buttons and a SimplyWorks RECEIVE:2 USB receiver. Testing was in Google Chrome on Windows 11, across all settings.

**31 December 2026 — expanded physical-switch coverage.** The maintainer confirmed testing all 21 games in the current Hub catalogue in both one-switch and two-switch modes. This includes the games listed in the 23 December record and Beneath a Steel Sky, The Goblin's Rest, Dawn Chorus, Scrapzilla, Far Lantern, Thornmoot and Dr Gary Pringle. The latest report establishes maintainer-reported physical-switch use in both modes; a full per-release/device/browser/setting matrix and independent disabled-player evaluation are not established by this report. Do not infer that every hardware combination, every gameplay route or subsequent release has been tested. Audible speech and WCAG conformance remain separate evaluation tasks.

**2 January 2027 — all 21 games, browser-emulated offline release journeys.** The deployed Hub shell `259b61e96b952e05` was exercised in 42 fresh isolated browser journeys (one-switch automatic scanning and two-switch manual scanning for each title). Each explicitly installed its verified package before first play, disconnected the network, made real game decisions, checked profile-specific progress, cold-reopened and resumed at the supported save point, and returned to the Hub. Optional cover and network-first navigation requests could still be attempted while disconnected; no successful uncached runtime requests or gameplay page errors were observed in the recorded journeys. The [versioned release record](README.md#verified-offline-release-2-january-2027) lists all 5,105 files / 421,399,943 bytes across the 21 game snapshots (not downloaded automatically). For licensed media supplied from authorised local copies during installation checks, the browser verified release manifest hashes; direct public HTTP retrieval of every media body is not claimed. This is representative keyboard-equivalent switch/browser evidence and controlled voice-availability testing, not retesting with physical switches, actual Android/iOS switch services, screen readers or audible playback. Neither that audit nor the maintainer report establishes WCAG conformance or independent disabled-player evaluation.

## 12. Standards and limitations

The [WCAG 2.2 AA gap register](docs/WCAG-2.2-AA-GAP-REGISTER.md) tracks all 55 Level A and AA criteria, the evidence baseline and remaining evaluation actions. Use [WCAG 2.2](https://www.w3.org/TR/WCAG22/) AA as a web accessibility target, particularly keyboard access/no keyboard trap, focus order/visibility/not obscured, contrast, reflow/text resize, target size, pause/stop/hide and status messages. A full criteria-by-criteria assessment, screen reader and switch-device testing, and feedback from disabled players are required before claiming conformance. Browser speech, local storage, network/live game availability and switch hardware mappings may differ. No claim of medical suitability or universal compatibility is made.

The [cross-standard accessibility audit](docs/CROSS-STANDARD-ACCESSIBILITY-AUDIT.md) also tracks the Game Accessibility Guidelines (basic/intermediate/advanced) and the Accessible Games Initiative's per-feature eligibility criteria. These are separate from WCAG conformance; no AGI label is claimed before its technical requirements are verified per game and release.

This guide should be updated whenever the scan contract, settings, navigation, profile behaviour or integrated game requirements change. Report accessibility issues through the repository issue tracker with reproducible steps and no identifiable learner information.

## Offline downloads

The offline-play games (Broom, Stop!, Headswap, The Swamp Gate, Oh No, Pipes!, The Goblin’s Rest, Football Manager 1990, Far Lantern, Hell Descent, Scree!, Switch Cab, Thornmoot, Dr Gary Pringle, MERLIN - The Battle of Camlann, SCP: Unremembered, Dead Signal, Ink & Ember, Dawn Chorus, Beneath a Steel Sky, The Office — Switch Edition, Scrapzilla and Civilization II — Switch Edition) expose an optional Offline options screen from game information. The ordinary Play action is still first while connected. Download confirmation states the size and uses a neutral scan stop, with an explicit Cancel option. Download progress is visible without adding routine scan stops or reading every file/chunk aloud. A polite live status announces progress at bounded milestones and the outcome without interrupting Hub selection speech. Received bytes are distinguished from verified files. Cancelling an active transfer requires a separate confirmation with the neutral stop and Keep downloading first; the transfer continues until cancellation is confirmed or it finishes. The downloaded game launches with the existing one- or two-switch mapping and current player identity. Returning restores the original Hub choice, including the same page and download title when played from Manage downloads. Removing the downloaded files never clears saved game progress.

Offline speech is device-dependent. A network voice preference is retained; a compatible installed local device voice is used when available. When none is available, the speech-unavailable status is shown and scanning continues rather than waiting indefinitely. This is not a claim that every physical switch device or offline voice engine has been tested.
