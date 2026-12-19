# WCAG-02a — Gameplay visual audit baseline

Status: evidence collection, not a WCAG conformance claim. Target: WCAG 2.2 AA; this layer complements the existing Hub and embedded entry-screen tests. Native receiver evidence: Hub PRs #123–127. This script executes against the actual built Hub and published game frames in the existing genuine keyboard journeys.

## Samples

| Game | Five-game checkpoint set (25 total) |
| --- | --- |
| Switch Cab | Driving settings; first junction; paused driving; arrival junction |
| Oh No, Pipes! | Tutorial; board rows; placement cell; board detail; round result |
| The Office | Settings; career desk; free agents; signing confirmation; post-signing career |
| MERLIN | Tutorial confirmation; spell selection; square information; paused rivals; movement |
| Dead Signal | Display settings; bridge; navigation; jump confirmation; encounter; pause |

Six conditions per checkpoint (150 evidence samples):

1. Desktop as used by the real native keyboard journey.
2. Compact 853 × 480 CSS px host viewport.
3. 320 × 720 CSS px host viewport (narrow reflow proxy; actual child dimensions recorded).
4. Desktop with user-spacing-equivalent CSS (1.5 line height, 2em paragraph spacing, .12em letter and .16em word spacing).
5. Desktop with 200% computed-font-size stress on visible text-bearing DOM elements and editable controls. This is **not** real browser, OS or text-only zoom. The probe snapshots computed sizes before changing nodes, temporarily applies an inline important font-size override, verifies actual computed enlargement (including control text) and restores original inline declarations. The controlled iframe regression exercises stylesheet and inline priority, nested elements and cleanup.
6. Desktop forced-colours Chromium emulation.

The probe changes only presentation conditions and restores the original viewport/media and temporary styles. The journey still performs real inputs and retains its existing state and save assertions. No engine fixtures or game-specific progress are seeded by the probes.

## CI and interpretation

The Hub CI heavy browser job runs all five journeys and validates the expected checkpoint × condition matrix. The browser artifact contains `gameplay-visual/<game>.json`, `summary.json`, and screenshots per sample. It also retains partial evidence on failure. URL query strings (including save profile identities) are omitted from measurement records.

The screenshot is captured before the computed-style inventory, so the live WebGL iframe has produced a rendered frame for the applied condition. Earlier CI PNGs showed visibly enlarged text while the pre-render computed-style inventory reported the original sizes. The report still rejects unapplied probes.

Each sample records actual host and iframe viewport, document extent, focus state/style, rendered enabled control rectangles, hit-test sampling, clipping/scroll hints, font and computed foreground/background styles. Counts include sub-24px control candidates, off-viewport controls, no visible hit sample, label clipping, document overflow, and missing or obscured focus. The initial baseline does **not** fail CI merely because a geometry heuristic produces a candidate. It fails for missing/duplicate samples, empty desktop inventory, missing screenshots or unapplied styling conditions, and existing gameplay regression failures remain mandatory. A control outside the visible screen may be reachable by scrolling; target-size exceptions and essential 2D content require criterion-specific review. CSS colours and outlines alone are not contrast evidence. Neither CSS-based reflow/scale nor forced-colour emulation is a substitute for actual zoom, OS display settings or user testing.

## Next work

- Baseline review complete: see the [findings and remediation queue](WCAG-02A-FINDINGS.md) and 150-row sample ledger. Implement the game-specific fixes and reachability checks in priority order, then add focused regression thresholds for confirmed failures; never baseline an actual accessibility failure as acceptable.
- Broaden gameplay coverage beyond the sampled routes (notably Office graphical matches/booking, additional Taxi shifts, late Pipes special boards, Merlin combat/spells/endings, Dead Signal combat/docks/full campaign, and each standalone mode). Check controls in normal switch modes too.
- Conduct WCAG-02b contrast and actual browser 200% text/400% zoom, focus obscuration, target exceptions and manual high-contrast checks. Assess meaningful graphics, canvas text and state beyond DOM geometry separately.
- Keep manual NVDA/VoiceOver and physical-switch evidence open. This does not assign criterion-level pass or fail.
