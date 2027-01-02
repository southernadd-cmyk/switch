# WCAG 2.2 AA gap register — evidence register (scope updated 2 January 2027)

**Status: internal assessment in progress; not a conformance claim, certification or independent audit.**
Target: [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/). Evaluation approach: [W3C WCAG-EM](https://www.w3.org/WAI/test-evaluate/conformance/wcag-em/). This register uses criterion identifiers and project-specific test actions; the W3C recommendation is authoritative for requirements and exceptions.

## Scope and baseline

- The [Switch Game Hub](https://southernadd-cmyk.github.io/switch/) and its complete player, settings, practice, profile, achievement, teacher/carer and exit processes.
- The **21 titles in the [2 January 2027 release catalogue](../README.md#games)**, embedded in the Hub and in their corresponding standalone versions. Include setup, tutorial, all critical gameplay decisions, status/feedback, pause, recovery/save, results and exit. Include the optional Hub offline download, verification, cancellation, disconnected launch, recovery and removal journeys. Do not exclude canvas or iframe content merely because automated tools cannot inspect it.
- Historical initial scope: The Office, Switch Cab, Dead Signal, Oh No, Pipes! and Merlin, with baseline hub commit [1d0a784](https://github.com/southernadd-cmyk/switch/commit/1d0a784107e936476e7b57fb45612508ed9c55f9). Record the exact deployed commit/build hash for each game when taking new evidence; different deployment times mean an audit is a dated sample, not a guarantee for future releases. Five-game entries below refer to those initial dated samples, not all 21 games or the current build.
- Additional games, substantial updates and new host environments require re-scoping. Standalone and embedded modes may differ; test both. Third-party external destinations are identified separately, not assumed conformant.

## Existing evidence

| Evidence | Coverage and limitations |
| --- | --- |
| [HUB-A03 keyboard integration PR #115](https://github.com/southernadd-cmyk/switch/pull/115) | Deployed game frame names, trusted Space key, return/focus recovery, tab navigation; not real assistive technology speech or every activation route. |
| [HUB-A04a PR #116](https://github.com/southernadd-cmyk/switch/pull/116) | Hub automated axe, focus, geometry, 320 CSS px and reduced viewport probes, forced colours, reduced motion. A smaller viewport is not actual user zoom or spacing customization. |
| [HUB-A04b PR #117 and re-audit](https://github.com/southernadd-cmyk/switch/actions/runs/50176777184) (attempt 2, 18 December) | 40 live embedded **entry-screen** layout samples: all five games × four host viewport sizes (1280×720, 1024×768, 853×480, 640×360) × standard/inherited accessibility preferences. All 40 report zero off-screen, tiny (under 24 CSS px in either axis), obscured controls, clipped button text and document overflow. Browser, unit and branding jobs green; not an exhaustive gameplay audit or evidence of criterion-level conformance. Artifact contains screenshot matrix and geometry report. |
| Compact regressions: [Office #1172](https://github.com/southernadd-cmyk/wrestler/pull/1172), [Taxi #47](https://github.com/southernadd-cmyk/taxi/pull/47), [Merlin #106](https://github.com/southernadd-cmyk/merlin/pull/106), [Pipes #26](https://github.com/southernadd-cmyk/pipes/pull/26) | Fixes and targeted checks for short embedded layouts. Assess remaining gameplay screens rather than extrapolating entry results. |
| [Project accessibility spec](../accessibility.md) and [speech audit](TTS-AUDIT.md) | Implementation targets, switch contract, historical evidence and manual test limitations. Maintainer reported physical one- and two-switch testing of all 21 Hub games on 31 December 2026; this updates the earlier 14-game report but is not a complete dated device matrix or WCAG assessment. |
| [2 January 2027 offline release record](../README.md#verified-offline-release-2-january-2027) | 42 browser-emulated gameplay journeys across all 21 titles, one- and two-switch modes, isolated profiles, explicit verified downloads, disconnected representative play, supported save/resume and return. This strengthens representative switch-path evidence for the tested release; it is not evidence of exhaustive native keyboard or screen-reader operation, actual mobile OS switch access, acoustic playback or criterion-level conformance. |

### Subsequent remediation evidence

Hub native keyboard mode ([#120](https://github.com/southernadd-cmyk/switch/pull/120)) and opt-in game launch capability ([#121](https://github.com/southernadd-cmyk/switch/pull/121)) are merged. The latter's [CI run](https://github.com/southernadd-cmyk/switch/actions/runs/50290729423) passed. The five original games received green automated end-to-end native keyboard journeys through the real Hub: [Switch Cab #123](https://github.com/southernadd-cmyk/switch/pull/123), [Pipes #124](https://github.com/southernadd-cmyk/switch/pull/124), [Office #125](https://github.com/southernadd-cmyk/switch/pull/125), [Merlin #126](https://github.com/southernadd-cmyk/switch/pull/126), and [Dead Signal #127](https://github.com/southernadd-cmyk/switch/pull/127). Evidence includes real focus/activation and representative gameplay, exit and restoration; scoped save continuity and switch relaunch where supported. This substantially mitigates the native keyboard risk, but does not cover all game states, standalone journeys, actual screen-reader use or physical switches. WCAG-01 automated receiver work was completed for the original scope; the expanded scope’s receiver/critical-route coverage and manual AT assessment remain open. See the [cross-standard audit](CROSS-STANDARD-ACCESSIBILITY-AUDIT.md) for related game-specific guidelines and feature eligibility review; these are not substitutes for WCAG evidence.

WCAG-02a introduces a [gameplay visual baseline](WCAG-02A-GAMEPLAY-VISUAL-AUDIT.md): real gameplay checkpoints from the five existing keyboard journeys with compact/reflow, text stress and forced-colour probes. [PR #128](https://github.com/southernadd-cmyk/switch/pull/128) is merged and its [green browser CI](https://github.com/southernadd-cmyk/switch/actions/runs/50525881813) retained all 150 samples. The [findings and remediation queue](WCAG-02A-FINDINGS.md) records 52 flagged samples and the prioritised visual defects/reachability checks, with Dead Signal first, followed by The Office and Switch Cab. Actual zoom and criterion-level verdicts remain open; no status counts are promoted based on these proxies.

### Hub screens: 23 December 2026

At that date, `scripts/audit-accessibility.mjs` checked 16 hub screens in 20 display configurations. Those configurations covered 320 × 256 CSS px (the size of a 1280 × 1024 window at 400% zoom) and the full set of WCAG text-spacing overrides. Every line of text is checked for clipping and overlap, and every screen for one main landmark and a heading. All 320 combinations passed, along with the axe WCAG A and AA rules, in that dated run.

| Criterion | Change in the hub |
| --- | --- |
| 1.1.1, 1.3.1 | Every screen is inside one main landmark. Accessibility settings has a heading. Visible notes are no longer hidden from screen readers, and an unavailable game says so on its card. |
| 1.4.3, 1.4.11 | Measured on the home screen in default and high contrast modes: text is at least 8.5:1 and button borders at least 5:1. |
| 1.4.4, 1.4.10, 1.4.12 | Rows grow and the page scrolls when text needs more room, so enlarged or widely spaced text and long voice names are not cut off. The status line has room for full game descriptions on narrow screens. |
| 2.1.2 | The Shift plus Escape way out of a game is shown on screen as well as announced. |
| 2.2.2 | The header names the switches that select and pause while automatic scanning is on. |
| 2.4.2 | The page title names the current screen or game. |
| 2.4.7, 2.4.11 | The page scrolls to keep the scan highlight in view. |
| 3.2.6 | About has an accessibility statement with a contact route. |

## Criterion-level register

Statuses are **P** = partial evidence / further evaluation required; **R** = priority risk to investigate (not an established failure unless a reproducible finding is recorded); **U** = unverified; **S** = applicability must be established by scope/content inventory (not yet marked non-applicable). No row has a final pass, fail or not-applicable verdict at this preliminary stage.

Initial status counts: 34 partial evidence; 4 priority risks; 5 unverified; 12 applicability reviews. Following WCAG-01 automated receiver remediation, 2.1.1 moves from priority risk to partial evidence: 35 partial, 3 priority risks, 5 unverified, 12 applicability reviews. 55 criteria (31 A, 24 AA). Counts are a work tracker, not a compliance percentage. Expanding scope and adding representative offline evidence do not promote any criterion verdict or status count. The [WCAG evidence matrix and remaining acceptance checks (#118)](https://github.com/southernadd-cmyk/switch/issues/118) remain open.

| Criterion | Level | State | Evaluation action / existing evidence |
| --- | --- | --- | --- |
| 1.1.1 | A | P | Preview labels, decorative icons and board narration exist; check meaningful canvas state, sprites, graphical matches and every non-text control through AT. |
| 1.2.1 | A | S | Inventory prerecorded audio-only/video-only content, including intros or tutorial assets; check equivalent information where applicable. |
| 1.2.2 | A | S | Inventory prerecorded synchronized media; check captions for meaningful speech and sounds. |
| 1.2.3 | A | S | For relevant prerecorded synchronized content, review visual information alternatives. |
| 1.2.4 | AA | S | Check whether live synchronized media is present; if present, check live captions. |
| 1.2.5 | AA | S | Review any prerecorded synchronized video for spoken visual descriptions where required. |
| 1.3.1 | A | P | Hub headings, buttons and panel semantics tested; inspect programmatic relationships, board structures, instructions and settings in each game. |
| 1.3.2 | A | P | DOM and scan order regression evidence; manually verify reading order at every responsive layout and in all game journeys. |
| 1.3.3 | A | P | Spoken and textual choices available; review instructions that refer to colours, positions, shapes or sounds for independent cues. |
| 1.3.4 | AA | P | Portrait and landscape hub probes exist; test physical orientation changes across gameplay without loss or orientation lock. |
| 1.3.5 | AA | S | Inventory fields accepting personal information and assess applicable autocomplete purposes; local player slots are not authentication. |
| 1.4.1 | A | P | Colour and speech/shape alternatives documented; test board ownership, hazard/route indicators and scan/selection states without colour. |
| 1.4.2 | A | P | Speech and sound settings exist; check any automatic audio over three seconds has independently accessible pause/stop or volume controls. |
| 1.4.3 | AA | P | Hub axe/visual evidence and inherited high contrast; measure default and alternate text over all backgrounds, especially rendered graphics, at applicable ratios. |
| 1.4.4 | AA | P | Large text and reduced viewport probes; manually test real 200% text/browser enlargement for all text and functions. |
| 1.4.5 | AA | U | Inventory functional words painted into images/canvas; prefer live text or document legitimate exceptions and alternatives. |
| 1.4.10 | AA | P | Hub 320 CSS px probe and 40 live entry layout samples; test 320 CSS px and 256 CSS px height conditions, long content, no lost controls and two-dimensional exceptions confined to necessary board surfaces. |
| 1.4.11 | AA | P | Focus/highlight and contrast modes tested; measure relevant control boundaries, states and graphic information at 3:1 against adjacent colours. |
| 1.4.12 | AA | U | Apply user text-spacing overrides (line 1.5×, paragraph 2×, letter .12em, word .16em); inspect loss of content or function. |
| 1.4.13 | AA | S | Inventory non-modal hover/focus disclosures; check dismissal, pointer access and persistence if present. |
| 2.1.1 | A | P | Native session mode and five original real Hub-to-game keyboard journeys passed in the December baseline; 2 January browser-emulated switch journeys cover all 21 games. Do not treat those switch journeys as native keyboard acceptance. Ordinary switch paths preserved. Validate all critical gameplay/standalone routes and actual screen-reader use, including entering the keyboard mode without pointer dependence. |
| 2.1.2 | A | P | Historical Hub exit/focus recovery/Shift+Escape tests covered the original five; all 21 January offline journeys returned to the Hub. Verify all nested overlays, modal and iframe focus cannot trap the user in native keyboard/AT operation. |
| 2.1.4 | A | S | Inventory single letter/number/punctuation shortcuts; verify off/remap/focus-only behavior when required. Space/Enter alone are not character shortcuts in this criterion. |
| 2.2.1 | A | R | Scan timing configurable and pause mechanisms exist; inspect actual deadlines, auto-turns, taxi pressure, flow timers and recovery; verify adjustment/extension or justified exception. |
| 2.2.2 | A | P | Reduced motion and brake/parking exist; inventory automatic demo, commentary, rival playback and updating information; test pause/stop/hide where required. |
| 2.3.1 | A | U | Review animation/effects and visual captures for flash risk; quantify frequency/area where needed, including combat and water effects. |
| 2.4.1 | A | P | Hub named panels and navigation evidence; test bypass of repeated blocks and return controls, not just scan order. |
| 2.4.2 | A | P | Document titles observed for entry screens; check all route/page titles and iframe naming. |
| 2.4.3 | A | P | Entry, exit, focus restoration and Tab tests present; verify complete task focus order across all panels, modal and gameplay states. |
| 2.4.4 | A | P | Hub names and labels tested; inspect links including About, guidance and external resources in context. |
| 2.4.5 | AA | S | Map actual site pages and alternate navigation pathways; check multiple ways to locate pages except process steps. |
| 2.4.6 | AA | P | Headings and labels exist; manually review descriptiveness for full game and guidance journeys. |
| 2.4.7 | AA | P | Separate native focus and scan highlight plus forced-colours probes; manually verify focus visibility in each game and component state. |
| 2.4.11 | AA | P | 40 entry layouts show no obscured controls; test focused components through overlays, scroll, zoom, sticky UI and game scenarios. |
| 2.5.1 | A | P | Discrete choices replace precision input in design; verify alternatives to any path-based or multi-touch gestures used in games. |
| 2.5.2 | A | P | Switch releases/debounce tested; verify pointer cancellation, up-event activation or undo across native and custom targets. |
| 2.5.3 | A | P | Accessible name regression exists for hub; compare visible text with computed names in every game, including abbreviated/spoken labels. |
| 2.5.4 | A | S | Inventory motion-triggered UI or device gestures; assess equivalent UI and disabling if used. |
| 2.5.7 | AA | P | Board selection is discrete; verify any drag action has a single-pointer non-drag alternative, including canvas controls. |
| 2.5.8 | AA | P | All sampled visible entry controls at least 24 CSS px in both axes; assess every other target and any spacing/exception conditions. |
| 3.1.1 | A | P | Inspect document language on hub and all deployed game pages, including iframe documents. |
| 3.1.2 | AA | U | Inventory passages of other languages; apply programmatic language where relevant, excluding legitimate proper names and technical terms. |
| 3.2.1 | A | P | Neutral stops and separate focus verified in hub; test that focus alone never launches, commits or unexpectedly changes context. |
| 3.2.2 | A | P | Settings and save confirmation design exist; verify adjusting inputs does not unexpectedly change context without advance notice. |
| 3.2.3 | AA | P | Hub and game Back/exit contracts; review repetitive navigation placement and ordering across applicable views. |
| 3.2.4 | AA | P | Shared labels and settings vocabulary; compare same-purpose controls, symbols and identification across applicable views. |
| 3.2.6 | A | P | Help, tutorial and carers guidance exist; check repeated help mechanisms maintain relative placement across pages when applicable. |
| 3.3.1 | A | P | Storage/profile error explanation documented; test erroneous inputs, save failures and accessible error identification across games. |
| 3.3.2 | A | P | Guided choices and accessible names; review all fields and instructions, including profile and career creation. |
| 3.3.3 | AA | U | Exercise incorrect or invalid entries; check actionable correction suggestions when known and safe. |
| 3.3.4 | AA | P | Profile deletion confirmation exists; evaluate all destructive user-controlled stored-data operations for confirmation, reversal or correction, with no real-user data used in tests. |
| 3.3.7 | A | S | Inventory repeated information entry within same process, including player/career setup; check reuse or selectable prior values where required. |
| 3.3.8 | AA | S | Hub documents no login; verify scope contains no authentication process, or assess cognitive-function alternatives if one exists. |
| 4.1.2 | A | R | Native hub controls and semantic status exist; inspect custom game widgets, canvas alternatives, names, roles, state changes, focus and AT operability. |
| 4.1.3 | AA | R | Live regions and duplicate announcement regression exist; verify actual screen-reader announcement of statuses and gameplay without moving focus or masking messages. |

## Proposed evaluation sequence

1. **WCAG-01 — conventional keyboard and AT operability (highest priority):** inspect the hub scanner's Enter/Space interception, accessible name/role/state and status announcements. Define a keyboard/AT mode compatible with ordinary activation without regressing one/two-switch operation. Test with NVDA + Firefox/Chromium, VoiceOver + Safari where available; include Tab, Shift+Tab, Enter, Space, modal and iframe navigation, recovery and return. Record observed speech separately from TTS.
2. **WCAG-02 — visual customization:** real 200% text/zoom and 400% browser zoom at appropriate desktop viewport; 320 CSS px reflow, 256 CSS px height condition as applicable, text spacing override, contrast measurement, forced colours, focus visibility/obscuration and minimum target size. Sample every critical gameplay process, not solely the title screen. Record actual CSS viewport, browser settings, screenshot and affected controls.
3. **WCAG-03 — game state and timing:** assess non-text alternatives, instructions independent of colour and sound, custom widget semantics, media inventory, automatic audio/animation/flash/timing and all pause/recovery routes. Test board decisions without sight and without audio; assess whether essential two-dimensional presentation exceptions apply narrowly, not to menus and instructions.
4. **WCAG-04 — remaining structural and interaction checks:** orientation, labels and relationships, navigation consistency, pointer cancellation, alternative gestures, input errors and destructive changes; confirm applicability of media, authentication and other context-specific criteria.
5. **WCAG-05 — supported user testing:** recruit consenting players using relevant physical switches, platform switch access and screen readers. Record hardware/mapping, OS/browser, exact release, preferences, task, result, barriers, and support required; no identifying personal/learner details.
6. **WCAG-06 — independent review and publication:** review all evidence and applicability judgments, retest resolved failures, verify full pages/complete processes/accessibility-supported technologies/non-interference, and prepare a versioned accessibility statement with known limitations and a reporting route. Do not claim AA until applicable A and AA criteria are satisfied for the stated scope; real user evidence supplements rather than replaces technical evaluation.

## Finding/evidence template

For each criterion and representative view/process, record: ID, URL/release, date, OS/browser/AT/hardware, viewport/settings, steps, expected result, actual result, screenshot/log or observation, outcome (pass/fail/not applicable/not tested), severity, issue/PR, retest date. Record reasons for non-applicability and any claimed exceptions. Keep automated checks as regression gates, not substitutes for human evaluation. Link records here as new PRs land.

Useful starting journeys: choose and restore profile; download and verify each game, cancel an interrupted transfer, disconnect before launch, reopen at the supported save point and remove only downloaded files; configure basic/advanced accessibility; practice calibration; open each game and complete a representative session; inspect state/details, adjust settings, pause and resume; verify errors, saved progress and exit; return to hub and clear disposable test-profile data through confirmation. Exercise manual and automatic scanning and normal keyboard/AT access, with speech both on and off.
