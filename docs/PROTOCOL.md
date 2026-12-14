# HUB04 — browser preference bridge

The parent answers narbe-scan-settings-request and narbe-voice-settings-request with matching -changed messages, pushes both on game load, accepts validated changes from the current frame, and closes the game for either focusBackButton or closeApp. Incoming messages require the active frame and exact origin. No Electron API forwarding. Settings persist under switch-hub-v1. This is not origin isolation: same-origin games are trusted code.

The hub exposes parking, speech wait, input sensitivity and voice preferences. Verify each game's acceptance and behaviour independently; transport tests do not establish physical-switch conformance.
