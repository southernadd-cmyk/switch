# HUB04 — browser preference bridge

The parent answers narbe-scan-settings-request and narbe-voice-settings-request with matching -changed messages, pushes both on game load, accepts validated changes from the current frame, and closes the game for either focusBackButton or closeApp. Incoming messages require the active frame and exact origin. No Electron API forwarding. Settings persist under switch-hub-v1. This is not origin isolation: same-origin games are trusted code.

The hub exposes parking, speech wait, input sensitivity and voice preferences. Verify each game's acceptance and behaviour independently; transport tests do not establish physical-switch conformance.

## Profile save contract v1
Opt-in manifests declare `profileSaves: 1`. The hub passes `hubProfile` (32 lowercase hexadecimal characters) in the launch URL before game scripts initialise. Integrated games must use `switch-hub-save-v1:<hubProfile>:<game-id>:<record>` for gameplay records, and must not fall back to a legacy save in profile mode. Standalone and other-host launches retain the original keys. Validate same-origin parent and `/switch/` host path before accepting the parameter; a malformed launch must not overwrite standalone saves. The hub generates random slot identities, retains them across reloads, and rotates them when clearing a slot. A game whose saves are too large for local storage may keep them in an IndexedDB database named `switch-hub-save-v1:<hubProfile>:<game-id>:files`, and must close it on `versionchange`. Clearing removes only keys and databases under that profile prefix; never clear all origin storage. Shared scan and voice keys remain separate. This is logical separation for trusted same-origin apps, not authentication or a security boundary. Legacy saves stay intact. Unsupported games remain shared and are labelled as such in game information.

## Storage namespace and trust audit (HUB-A11Y05)

| Key or prefix | Owner / purpose |
| --- | --- |
| `switch-hub-v1` | Active hub preferences |
| `switch-hub-profiles-v1` | Four local player preference slots |
| `switch-hub-save-identities-v1` | Per-slot random save identities |
| `switch-hub-recent-v1` | Per-player recent games |
| `switch-hub-achievements-v1` | Personal milestones |
| `switch-hub-game-awards-v1` | Game achievement awards |
| `switch-hub-game-progress-v1` | Game achievement progress |
| `switch-hub-save-v1:<identity>:<game-id>:<record>` | Opt-in per-player game saves |
| `narbe-scan-settings`, `narbe-voice-settings` | Intentionally shared compatibility settings; not private hub keys |

Existing keys are retained to avoid data migration or save loss. Do not reuse hub keys for game-local state. Do not clear origin storage to delete a player. Prefix matching must include the complete validated identity and its trailing colon. The shared speech cache is separate from player save records.

Messages must match the frame window and exact origin. Only the documented message types, preference keys and valid values are accepted. Invalid fields do not reset other settings; unchanged updates are ignored to avoid cancelling active speech. Achievement updates are restricted to the current game's manifest. Enhanced speech remains controlled by the selected hub profile. These checks protect against accidental protocol misuse, not malicious same-origin game scripts: all same-origin code can access shared storage and the parent DOM. No sensitive data or authentication secrets should be placed here. Separate origins and a redesigned bridge would be required for untrusted third-party games.

Regression tests cover sender/origin checks, malformed and duplicate preferences, legacy index compatibility, achievement validation and exact profile save prefixes. This is a hub protocol audit, not a complete security review of every game or browser.

## Hub display preferences (HUB-A02a)

The hub pushes `switch-hub-display-settings-changed` on frame load and when existing shared preferences are broadcast. A game may request the current profile's display settings with `switch-hub-display-settings-request`. The response contains `settings: {highContrast, largeText, reducedMotion, highlight}`; the first three fields are booleans and highlight is yellow, cyan, white or pink. This is a read-only, additive hub extension: child display changes are ignored, and existing Narbe scan/voice messages retain their shape and order. Game receivers must validate the parent window and exact origin and retain standalone/Benny behaviour when the extension is unavailable. Games must implement and test their own visual styling; transport alone does not establish accessibility.

## Native keyboard navigation v1 (WCAG-01b)

The hub's explicit session keyboard mode is independent of scan and voice preferences. If the deployed manifest advertises `keyboardNavigation: 1`, the hub passes `hubKeyboard=1` in the launch URL, before game initialization. Otherwise the query parameter is omitted. It can coexist with `hubProfile`. No local storage changes or shared scan settings mutations are required. This is a launch-only setting; exit and relaunch to change modes. A hub reload restores switch scanning.

When keyboard navigation is on and the game does **not** advertise v1, the Hub offers an assisted path instead. It requests manual, unparked scanning with no pause switch through the same-origin scan manager and the normal scan push and request/reply messages. These three fields are temporary: scan updates from that frame cannot write them back to the Hub profile. Other preferences, voice, display and save identity keep their existing behaviour. Space advances the highlight and Enter selects when the game has focus. On focused HTML buttons, Enter and Space activate that button instead of also pressing a switch. Tab and Shift+Tab remain browser navigation. Shift+Escape exits to the launching card. The Hub does not send a native keyboard flag for this path. This fallback is not a substitute for accessible game semantics, per-game testing or native support.

Receivers must accept exactly one value of `1` for `hubKeyboard`, only within a same-origin parent whose path is /switch/ or /switch/index.html. Standalone, invalid and other-host launches retain their original switch behavior. A native-mode receiver must suspend automatic scanning and switch-key interception without changing persisted preferences, expose all required decisions as accessible keyboard-operable controls (including board choices, pause, back and exit), preserve native focus after screen changes and allow native Enter/Space activation once. Do not announce a scan cursor that is not active. Actual screen-reader and physical-switch verification remains required. Manifest opt-in describes implemented keyboard navigation, not certification.
