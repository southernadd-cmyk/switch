# TTS01 — Hub-wide speech audit

Audit date: 15 December 2026. Historical source inspection of the Hub and five original game applications. This is a code audit, not an acoustic test or physical-switch acceptance record. No runtime changes in TTS01.

## Existing implementation and evidence

| Application | Source | Existing strengths | Gap / verification target |
| --- | --- | --- | --- |
| Hub | [app.js](../app.js), [protocol.js](../protocol.js) | Optional speech, short labels, repeat information, shared profile preferences | Missing bounded completion, native exception handling and voice-list refresh; separate voice selection policy; potential scan scheduling during explicit narration |
| Office | [booth speech](https://github.com/southernadd-cmyk/wrestler/blob/main/switch/booth-speech.js), [app](https://github.com/southernadd-cmyk/wrestler/blob/main/switch/app.js) | Chunked narration, full utterance tickets, commentary casting, interruptible narration, visual recovery, short labels, help | Preserve role voices and ratings; verify actual audio and profile/voice inheritance |
| Cab | [voice wrapper](https://github.com/southernadd-cmyk/taxi/blob/main/js/input-scanning-voice.js), [voice manager](https://github.com/southernadd-cmyk/taxi/blob/main/hub/voice-manager.js) | Shared manager, British-English preference in fallback, speech-aware scanning, deliberate help | Wrapper has an additional 10-second cap; distinguish label and long narration lifetimes |
| Dead Signal | [speech](https://github.com/southernadd-cmyk/deadsignal/blob/main/src/access/speech.ts), [hub scanner](https://github.com/southernadd-cmyk/deadsignal/blob/main/src/access/hub-scanner.ts), [app](https://github.com/southernadd-cmyk/deadsignal/blob/main/src/ui/app.ts) | Standalone watchdog, hub tickets, replay, live region, optional descriptions and crew announcements | Guard stale callbacks, test queued announcements and long text; separate short labels from full utterances |
| Pipes | [game](https://github.com/southernadd-cmyk/pipes/blob/main/game.js), [voice manager](https://github.com/southernadd-cmyk/pipes/blob/main/hub/voice-manager.js) | Board descriptions, inspection, replay, bounded help with visible feedback | Verify complete slow-rate descriptions, row/column scan labels and nonvisual puzzle play |
| Merlin | [app](https://github.com/southernadd-cmyk/merlin/blob/main/app.mjs), [voice manager](https://github.com/southernadd-cmyk/merlin/blob/main/shared/voice-manager.js), [adapter](https://github.com/southernadd-cmyk/merlin/blob/main/shared/choice-scan-adapter.js) | Battle narration, repeat, board inspection, audio interruption, speech-aware rival playback | Verify narration completion and help in all pause contexts; do not advance battle on failed speech without accessible recovery |

## Confirmed findings

1. Hub say() calls native cancel/getVoices/speak without exception guards and depends on end/error callbacks. Missing callbacks can strand wait-for-speech or explicit narration. stop() invalidates callbacks by epoch but no speech timeout exists.
2. Hub voice picker enumerates all voices (first 100) and stores a name and index. Game managers filter English voices and use a different index convention; they may persist a resolved fallback name. This can produce different selections across applications, especially on asynchronous voice loading or missing names. Verify actual propagation, avoid overwriting a saved preference with a temporary fallback.
3. Cab and Pipes voice-manager blobs match; Merlin uses the same inspected timeout policy. Their ordinary completion watchdog is capped at ten seconds and releases waiters without stopping native speech. Subsequent scan announcements can therefore interrupt long narration. Cab's wrapper adds its own cap. Office and Dead Signal vendor versions already support a distinct completeUtterance option. Avoid wholesale replacement of existing modules or loss of upstream licences.
4. Hub explicit screen narration and ordinary scanning use the same say() path. Profile selection and calibration can call reset/schedule before narration, so an existing timer can interrupt confirmation speech. Inspect all callers and make the speech purpose explicit.
5. Dead Signal standalone error completion can clear the shared watchdog without a generation check; a late error callback from an obsolete utterance is a candidate race. Reproduce with a fake speech engine before patching. Hub mode uses a different path and should be tested independently.
6. The hub exports settings-only NarbeVoiceManager methods; games have their own speaking implementations. Existing help requests must remain local audible communication, including explicit force-speech where implemented; no remote alert implied.

## TTS02–08 plan

- TTS02: Hub speech lifecycle module, injected native engine and clock for tests; exactly-once completion, stale event isolation, cancellation, unavailable/error/startup timeout, bounded completion, visible status, no scan deadlock. Preserve the existing settings protocol and profiles.
- TTS03: Define short scan labels versus intentional detailed narration. Audit labels by game, do not truncate important costs/risks without an inspect route. Preserve Office recruitment and rating speech.
- TTS04: Chunk long narration at natural boundaries; allow repeat, skip, and safe interruption. Keep visual equivalents, no accidental game action on speech dismissal.
- TTS05: Separate scan cadence and explicit narration ownership; test wait-for-speech, brake, parking, manual advance, focus/visibility, return from game and profile changes. Never advance game state solely because a speech timeout fired.
- TTS06: Align voice identity by name with deterministic fallback; refresh asynchronously, preserve profile settings, and respect rate, pitch, volume and enabled state. Retain Office character casting and game-specific audio options. No new paid/cloud TTS dependency required.
- TTS07: Roll targeted changes into game repositories, preserve standalone/Benny compatibility and deliberate help, test voice failures and long narration. Use one PR per bounded change.
- TTS08: Full live integration plus manual acceptance on real devices; update accessibility specification with evidence and outstanding gaps.

## Acceptance matrix

Fake engine tests must cover normal completion, unavailable API, thrown calls, delayed start, missing end, late/stale end/error, cancellation, disabled speech, slow and long narration, repeated requests and exactly-once completion. Browser tests must cover both switch modes, wait enabled/disabled, brake and parking, profile change, game launch and return, speech preferences both directions and visual equivalents. Real-device checks must cover actual audio output, voice selection, browser activation, speech interruption, physical switches and representative nonvisual gameplay. Do not claim audible speech or physical accessibility from simulated events alone.

Existing integration audit checks speech-enabled state and rate exchange, not actual voice output or all settings. No complete audible test was performed in TTS01.


## Implementation record — 15 December 2026

| Stage | Merged change | Evidence |
| --- | --- | --- |
| TTS02 | [Hub #35](https://github.com/southernadd-cmyk/switch/pull/35) | Bounded speech lifecycle, fake-engine regression tests |
| TTS03 | [Hub #36](https://github.com/southernadd-cmyk/switch/pull/36) | Concise scan labels, regression tests |
| TTS04 | [Hub #37](https://github.com/southernadd-cmyk/switch/pull/37) | Chunked narration, cancellation, replay |
| TTS05 | [Hub #38](https://github.com/southernadd-cmyk/switch/pull/38) | Scan timing, brake, parking, visibility, simulated speech events |
| TTS06 | [Hub #39](https://github.com/southernadd-cmyk/switch/pull/39) | Name-first voice resolution, profile persistence, voice-list refresh |
| TTS07 | [Cab #44](https://github.com/southernadd-cmyk/taxi/pull/44), [Pipes #22](https://github.com/southernadd-cmyk/pipes/pull/22), [MERLIN #103](https://github.com/southernadd-cmyk/merlin/pull/103), [Dead Signal #170](https://github.com/southernadd-cmyk/deadsignal/pull/170), [Office #1161](https://github.com/southernadd-cmyk/wrestler/pull/1161) | All five game PRs passed CI and merged; voice fallback persistence addressed, rate-aware deadlines in Cab/Pipes/MERLIN, stale standalone callbacks in Dead Signal |
| TTS08 | This change | Expanded live integration audit; results must be read from CI, not assumed from implementation |

The original findings above are the baseline, not a statement that the same bugs remain in current source. The live integration test now checks every shared voice field with TTS disabled, including a deliberately unavailable name, child-to-parent changes, second-profile inheritance, reload and restoration of the first profile. Passing this test establishes settings exchange, not acoustic correctness.

## Manual acceptance still required

Use the actual deployed Hub and game versions, recording date, browser/OS, switch model, audio output and test result. The original game examples below come from the 15 December baseline; apply the same manual checks to all 21 titles in the [current acceptance scope](../accessibility.md#9-game-specific-acceptance-requirements), including the offline path where speech depends on the device.

| Test | Expected result |
| --- | --- |
| Hub voice picker with voices initially unavailable | Saved selection survives; list refreshes; selected voice returns when available |
| One-switch automatic scan, wait on/off | Full interval after speech with wait enabled; independent cadence with wait disabled |
| Two-switch manual, repeated presses, brake and parking | No accidental action, correct neutral and recovery behaviour |
| Long narration at 0.5x and interrupted speech | Complete understandable instructions or deliberate dismissal; replay available; no deadlock |
| Profile A/B, launch and exit every game | Distinct voices/rates/volume retained; hub resumes safely |
| Office | Spoken recruitment label, financial inspection, star ratings and commentary casting |
| Cab | Spoken destination, route instructions, help and relaxed mode |
| Pipes | Spoken entry, row/column, shape, special squares, preview, board summary and Run water consequence |
| Dead Signal | Narration, replay, journal, crew speech and safe interruption |
| MERLIN | Spell and target information, rival narration, board inspection and help |
| Speech disabled/unavailable | Visual equivalents and switch navigation remain usable |
| Explicit help | Audible local request where supported; no implication of remote notification |

The [2 January 2027 offline release audit](../README.md#verified-offline-release-2-january-2027) exercised all 21 titles through both browser-emulated switch modes and controlled local/no-local voice availability. This does not establish actual pronunciation, audio routing, screen-reader announcements or physical switches. The separate [31 December maintainer hardware report](../accessibility.md#evidence-available) is not an acoustic test. Actual physical switches and audible playback cannot be certified by CI. Record partial or failed scenarios explicitly. No claim of WCAG conformance.
