# HUB04 — browser preference bridge

Verified upstream reference: https://github.com/NARBEHOUSE/Benny-s-Accessibility-Hub-2.0/blob/main/bennyshub/index.html and shared scan/voice managers.

The parent answers narbe-scan-settings-request and narbe-voice-settings-request with matching -changed messages, pushes both on game load, accepts validated changes from the current frame, and closes the game for either focusBackButton or closeApp (matching upstream). Incoming messages require the active frame and exact origin. No Electron API forwarding. Settings persist under switch-hub-v1. This is not origin isolation: same-origin games are trusted code.

Additional scan settings are transported but not all are exposed or implemented by the hub scanner yet; parking, speech wait, sensitivity, voice selection and physical switch conformance require later UI and browser testing. No game-side changes in this stage. Verify every game's acceptance of messages in HUB05/06, without assuming cross-origin Benny compatibility.
