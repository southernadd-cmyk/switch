# Cross-standard accessibility audit — initial evidence (18 December 2026), scope updated 2 January 2027

Internal project audit, not independent accreditation, a WCAG conformance statement, or an award. Current evaluation scope: the Switch Game Hub and all 21 titles in the [2 January 2027 release catalogue](../README.md#games), in the Hub and standalone, including optional offline download and disconnected recovery. The original 18 December audit concerned The Office Switch Edition, Switch Cab, Dead Signal, Oh No, Pipes! and MERLIN; retain its dated findings only for that scope. Evaluate Benny's integration separately because its host and shared input implementation differ. Record exact release and deployment for each result.

## Three distinct tracks

| Track | Authoritative reference | Deliverable |
| --- | --- | --- |
| WCAG 2.2 AA | [W3C recommendation](https://www.w3.org/TR/WCAG22/) and [WCAG-EM](https://www.w3.org/WAI/test-evaluate/conformance/wcag-em/) | [55-criterion register](WCAG-2.2-AA-GAP-REGISTER.md); per-view and full-process findings, remediation, retest and scoped conformance assessment. All applicable A and AA requirements must be satisfied before an AA claim. |
| Game Accessibility Guidelines (GAG) | [Complete guideline list](https://gameaccessibilityguidelines.com/full-list/), including the official downloadable checklist | Per-game review covering basic, intermediate and advanced guidance; assess relevance and priorities by mechanics, especially independent switch access. |
| Accessible Games Initiative (AGI) | [Tag catalogue](https://accessiblegames.com/accessibility-tags/) and [technical criteria and implementation guidance](https://accessiblegames.com/resources-for-tag-implementation/) | Versioned per-game feature eligibility assessment. Publish only tags whose complete official requirements are evidenced, not tags inferred from Hub preferences or marketing. |

GAG levels are not WCAG levels. AGI tags communicate individual features, not overall accessibility, certification or a percentage score. No aggregate score or claim of accreditation is made.

## Initial GAG evidence review and test queue

The following work packages group related guidelines for efficient testing; they are not a replacement for checking every item in the official checklist. For each game, record the individual source guideline, level, applicability, result and evidence. Resolve basic gaps first, but prioritise switch-specific advanced guidance immediately (it is central to this audience).

| ID | Area | Existing project evidence (limited) | Required next evaluation |
| --- | --- | --- | --- |
| GAG-M01 | Motor: basic controls, target size, sensitivity and remapping | Hub scan and filter preferences; historical 40 entry layout samples in A04; Space/Enter mapping documented. | Sweep every route with physical one/two switches, verify large stable targets and input settings at each stage; assess remapping at game/host/device level, speed and haptics where present. |
| GAG-M02 | Motor: alternatives to complex or repetitive actions | Discrete decisions, explicit pause/exit requirements; 42 representative browser-emulated offline journeys across all 21 games (2 January 2027), not universal full-play evidence. | Entire session without precision, holds, rapid/repeated/simultaneous presses, analogue or gesture. Exercise mouse/keyboard/touch and windowed use; review layout personalisation and macros separately. |
| GAG-M03 | Motor: assistive devices, pacing, orientation | Maintainer-reported physical one- and two-switch tests of all 21 current Hub games (31 December 2026; see [dated evidence](../accessibility.md#evidence-available)). Earlier 14-game tests used a Pretorian SimplyWorks Switch Set (23 December); auto and manual scanning, brake, parking and speech wait exist. | Test real switch hardware and platform switch access, debounce and optional 500 ms post-acceptance cooldown (current Hub range is 50–300 ms), no-timing alternatives, portrait/landscape. Do not change existing defaults without regression tests. |
| GAG-C01 | Cognitive: introductory experience and readable language | Hub tutorial and carers guidance, short selection labels, game-specific help targets. | Evaluate start-to-play friction, instructions, text pacing, readability, practice with no penalty and error/recovery feedback with players. |
| GAG-C02 | Cognitive: context, memory and distraction | Game information and narration, preferences and some status inspection. | Review objective reminders, progress summaries, repeat instructions, contextual assistance, non-text reinforcement, save previews, background motion and optional distractions; inventory content warnings where relevant. |
| GAG-V01 | Vision: legibility and non-colour cues | High contrast / larger text / scan highlight options; A04 entry evidence. | Measure real text and focus contrast, type sizes, position and contrast choices, screen reader names, colour-independent gameplay and accessible state equivalents. |
| GAG-V02 | Vision: 3D camera, motion, spatial/audio access | Shared motion preference; Cab has route guidance; Office and Dead Signal use rendered visuals. | Test camera comfort, view options, navigation/audio orientation, audio cues and alternative descriptions; verify text/voice equivalents for all required decisions. |
| GAG-H01 | Hearing: visual equivalents and audio controls | TTS and visible controls; speech audit includes optional speech. | Play muted; check essential speech, cues, alerts, speaker and sound direction, captions where relevant, separate audio control, stereo/mono choice and speech masking. |
| GAG-S01 | Speech and communication | Core design uses buttons rather than required microphone input. | Confirm no essential speech recognition, inventory optional speech/chat/multiplayer; review alternative communication only where applicable. |
| GAG-G01 | General: choice, preferences and support | Local profiles, settings, documentation and feedback routes; relaxed modes in some games. | Check setting persistence, gameplay difficulty/assists, autosave/manual save, safe skip and progress recovery for each game. |
| GAG-G02 | General: lived experience | Maintainer-reported one- and two-switch testing of all 21 games on 31 December 2026; independent lived-experience evaluation remains open. | Structured consent-based testing with disabled players across motor, sensory and cognitive needs. Record barriers and retest, without identifiable learner data. |

## AGI initial eligibility review

This is a shortlist and risk screen, not a list of awarded tags. Evaluate every official tag against its current technical criteria per game and mark **Candidate**, **Gap**, **Unverified**, **Not applicable** (with reason) or **Verified** (with release-specific proof). Candidate indicates relevant implementation evidence, never eligibility by itself.

| Feature family (refer to official tag names) | Preliminary finding | Evidence needed before publishing |
| --- | --- | --- |
| Menu narration | Candidate for the original five games: historical speech coverage and voice tests. The 21-game offline audit exercised controlled voice availability, not complete audio/narration eligibility. | Verify entire menu/notification journey, all settings and supported output; distinguish narration from actual screen-reader support. |
| Digital button / keyboard play | Candidate for switch-first games; automated native keyboard journeys covered the original five games in December. The 21-game offline switch journeys are keyboard-equivalent switch input, not general native keyboard or AT eligibility. | Complete core play and settings with each stated input method; verify no pointer-only blockers, and document any optional inaccessible content under the official criteria. |
| No holds / no rapid presses / no motion or touch requirement | Candidate by design, not verified. | Play every critical route with discrete presses of unrestricted duration and no rapid sequences, gestures, touch or motion; verify pause/exit while moving and contextual actions. |
| Mouse-only and touch-only play | Unverified. | Actual mouse and touch sessions including text entry, game action and exit; no keyboard dependence. |
| Input remapping (basic or full) and stick inversion | Unverified; fixed Space/Enter mapping does not demonstrate remapping. | Test official scope and criteria independently; record missing features and relevance. |
| Difficulty options | Candidate where game modes genuinely reduce challenge (e.g. Cab relaxed shift). | Verify levels are reachable and affect difficulty as required; review per title. |
| Manual saving at any time | Unverified; checkpoints and autosaving are not sufficient on their own. | Check any restrictions against official criteria and document in-flight, pause, exit and recovery behaviour. |
| Sound channel modes and separate volume controls | Unverified; separate speech options alone are insufficient. | Test audio outputs and channel controls for all applicable sounds, cross-check official definitions. |
| Text readability and enlarged text | Candidate: shared large text and contrast settings with Hub entry layout audits. | Measure real text height at relevant resolutions and contrast, including HUD, menus and settings, default/maximum sizes and clipping; compare quantitative AGI thresholds rather than merely CSS sizes. |
| Colour alternatives | Candidate: inherited contrast/highlight and spoken/text equivalents in some games. | Test every essential state, threat, player/target and board distinction without colour. |
| Camera comfort | Candidate where reduced motion or alternate cameras exist. | Inventory effects for every title, test disabled/adjusted effects and real play comfort. |
| Subtitle clarity and chat transcription/narration | Applicability unverified. | Inventory all dialogue/media and chat features per game; assess the full official requirements where present. |

## Per-game priority journeys

The [current 21-game acceptance targets](../accessibility.md#9-game-specific-acceptance-requirements) define the scope of representative game-specific checks in both switch modes, with native keyboard where implemented. Retain the original five priority journeys below as the 18 December baseline; expand criterion/guideline/tag records per title and release, without inferring eligibility from the offline audit.

| Game | Priority gameplay evidence to gather (both switch modes + native keyboard where implemented) |
| --- | --- |
| The Office | Recruitment/inspection, manager identity, match setup and commentary, ringside decisions, tag match, results, pause and saved career. |
| Switch Cab | Learn to drive, relaxed shift, pickup/delivery, junction, driving pause/resume, garage and editor route/back, saved ride and exit. |
| Dead Signal | Crew/story choices, journal, tactical combat, upgrades/trade, independent state information and return. |
| Oh No, Pipes! | Board summary, row and cell choices, special tiles, preview, undo, water run, results and Back navigation. |
| MERLIN | Spell selection, board units/targets and placement, automatic rivals, movement, creature identification and battle recovery/end. |

### Initial Switch Cab source review — WCAG-01c / GAG-M02

Historical 18 December 2026 source review (not an executed end-to-end test at that time):
- [Local input scanner](https://github.com/southernadd-cmyk/taxi/blob/main/js/input-scanning-voice.js) creates choice buttons outside tab order and consumes Enter/Space; [Hub scanner adapter](https://github.com/southernadd-cmyk/taxi/blob/main/js/hub-scan.js) also excludes its choices from the tab sequence. The native mode receiver was not implemented in this baseline.
- [Driving pause](https://github.com/southernadd-cmyk/taxi/blob/main/js/menus.js) has a pointer pause button during movement, outside sequential tab focus. Provide keyboard access without a held key.
- [Junction automation](https://github.com/southernadd-cmyk/taxi/blob/main/js/turns-carpool-police.js) can schedule automatic driving based on preferences. Native mode must prevent unexpected timed selection and preserve original switch-mode behaviour.

These were initial source findings, not verdicts that all game accessibility requirements fail. The subsequent [Switch Cab #123](https://github.com/southernadd-cmyk/switch/pull/123) automated native keyboard journey passed; the [WCAG register](WCAG-2.2-AA-GAP-REGISTER.md#subsequent-remediation-evidence) records the original five receiver journeys and their limits. Recheck the actual release and critical routes; manual AT evaluation remains open.

## Existing cross-track evidence and limitations

- Hub WCAG-01a [#120](https://github.com/southernadd-cmyk/switch/pull/120) and WCAG-01b [#121](https://github.com/southernadd-cmyk/switch/pull/121) added session-native navigation and an opt-in game launch contract. [Hub checks for #121](https://github.com/southernadd-cmyk/switch/actions/runs/50290729423) passed. Those Hub changes alone did not demonstrate that games received or implemented that mode. Subsequent original five-game browser journeys are recorded in the WCAG register.
- [WCAG evidence register](WCAG-2.2-AA-GAP-REGISTER.md), [TTS audit](TTS-AUDIT.md) and [accessibility specification](../accessibility.md) document historical coverage; entry layout and simulated controls cannot establish full-play, real AT or physical-switch coverage.
- The [2 January 2027 offline release record](../README.md#verified-offline-release-2-january-2027) documents 42 representative browser-emulated journeys: every current game in both switch modes, before first launch explicit installation, disconnected play, supported save/cold resume and return. Controlled voice availability is not audible playback verification. Actual mobile OS switch access, screen readers, independent disabled-player evaluation and the [WCAG evidence matrix (#118)](https://github.com/southernadd-cmyk/switch/issues/118) remain open; no AGI tag, WCAG verdict or GAG completion status follows automatically.
- Store findings at the criterion/guideline/tag level by game and release: source ID/link, exact tested build, host, device/AT, browser, viewport, settings, task, expectation, observation, evidence, outcome, severity, issue/PR, retest. For not applicable, record scope reasoning. For AGI verified, list evidence for each official subrequirement.
- Prioritise remediation across the three tracks by player impact, reuse evidence where appropriate, keep independent outcomes, and record unresolved limitations in player-facing documentation. If AGI tags are later displayed, use official wording, distinguish them from project-specific switch features, provide the official link, and keep them discoverable within two interactions.

## Next increments

1. WCAG-01: retain the five original automated receiver regressions; extend native keyboard/AT coverage to the current catalogue and test focus and all critical routes without regressing either switch mode.
2. GAG motor baseline: full switch journey runs, physical device and cooldown review, including the other games; populate individual checklist rows from the official list.
3. Complete WCAG visual, state, timing and structural work packages alongside cognitive/vision/hearing GAG checks.
4. Assess each AGI technical criterion for each title; publish supported labels only after evidence review.
5. Manual assistive tech testing and independent review; publish a dated statement of scope, evidence and remaining limitations.
