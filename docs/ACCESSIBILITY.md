# Accessibility design and verification

## Purpose

These games are designed around accessible choice-making, so players who use switches or find conventional game controls difficult can enjoy meaningful play with greater independence.

- One or two switches: automatic scanning or manual stepping, with clear selection feedback.
- Adjustable scan speed, input filtering, speech and options to pause or repeat information.
- Large, readable controls and clear focus indicators; important information is not intended to rely on colour alone.
- Choice-based play reduces demands for precise aiming, rapid presses and complex button combinations.
- Practice, relaxed play or turn-based decisions where appropriate; optional achievements without competitive pressure.

## Shared design requirements

| Area | Requirement |
|---|---|
| Switch access | Default to one-switch automatic scanning (Enter selects) and two-switch manual scanning (Space advances, Enter selects). Avoid mandatory mouse input, precise pointing, held presses, rapid combinations or simultaneous inputs for core play. |
| Scan behaviour | Follow the visual navigation order (menu, featured game, gallery), provide a neutral stop, clear scan focus, configurable interval and input filtering. Honour supported Space Brake, parking and speech-wait preferences. Restore meaningful focus after nested choices and on returning from games. |
| Speech and information | Use concise spoken choice labels and repeatable information. Convey important board, encounter and game-state information without requiring colour recognition. Keep speech optional, with visible equivalents. |
| Presentation | Prefer readable functional fonts, large targets, clear outlines, sufficient contrast and responsive layouts. Keep routine desktop play within one screen; paginate long content rather than hiding essential controls. Avoid flicker, distracting motion and decorative effects that reduce legibility. |
| Pacing and decisions | Provide time to understand and choose. Prefer turn-based decisions or a relaxed alternative where timing is integral to the game. Explain consequences before irreversible actions. Avoid needless confirmation steps. |
| Independence | Provide practice or guidance, predictable Back actions and a route back to the launcher. Do not require repeated presses for unattended opponent turns where automatic progression is appropriate. |
| Privacy | Store hub preferences and optional achievements locally. Do not present milestones as clinical or educational assessments. Player slots do not isolate game saves. |

## Game-specific considerations

| Game | Design approach and checks |
|---|---|
| The Office | Menu-based management and match choices rather than conventional wrestling controls. Check spoken recruitment labels, ratings, match choices, readable layouts and session pacing. |
| Switch Cab | Discrete route choices rather than continuous steering. Relaxed mode removes police and rival pressure; check navigation hints, selectable routes and switch input in both modes. |
| Dead Signal | Story and tactical choices in place of precision aiming. Check journal access, readable cockpit panels, automatic scanning, Space Brake and shared preferences. |
| Oh No, Pipes! | Row/column selection and turn-based puzzle decisions. Check Back restores the selected row, spoken entry/exit and pipe previews, board summary, special squares and the consequences of running water. |
| MERLIN - The Battle of Camlann | Turn-based spell and movement selection. Check grid scanning, spoken choices, automatic opponent turns and clear creature identification without relying solely on colour. |

These are design considerations and verification targets. Individual releases may vary. Display preferences in the launcher are not guaranteed to propagate to every game; check game-specific settings.

## Verification checklist

- Test both switch modes with keyboard equivalents and physical devices.
- Check neutral stops, focus order, Space Brake, parking, speech wait and input filtering; confirm a single intended press produces a single action.
- Check speech enabled and disabled, repeat information and visual equivalents.
- Check default, large-text, high-contrast and reduced-motion settings; verify focus visibility and readable contrast, including selected states.
- Check supported desktop and narrow viewports, browser zoom and text resizing. Confirm no essential controls are clipped, hidden or dependent on a scroll operation during routine play.
- Play representative decisions, nested menus, practice modes and return-to-hub paths in each game. Test interrupted sessions and recovery.
- Check preference inheritance, profile isolation for hub milestones and the documented shared-game-save limitation.
- Document the release, device, browser, settings, result and any unresolved issue. Automated tests support but do not replace manual assessment.

WCAG 2.2 AA is a useful web accessibility target, including keyboard operation, focus visibility, contrast, reflow, text resizing and target size. This document does not certify compliance; a full criteria-by-criteria audit, assistive-technology testing and user testing are needed before making a conformance claim.

## Individual profile management
The Teachers and carers area includes switch-accessible management and a separate confirmation screen, with Cancel first and a repeatable spoken warning. Clearing one slot removes its hub preferences, recent launches, milestone state, awards and cumulative game achievement progress only. An active cleared slot receives default preferences so the launcher remains usable. Other profiles and shared game saves are preserved. There is no account authentication or recovery of cleared progress; check the selected slot before confirming. Verify cancellation, individual isolation, active-slot reset, persistence after reload and screen fit.
