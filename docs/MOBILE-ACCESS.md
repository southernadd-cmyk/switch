# HUB-A11Y06 — Mobile assistive access

## Setup and scope

For platform-managed item scanning, start with the hub's Auto Scan off to avoid two competing automatic scanners. Native button activation (including a platform-generated click) is distinct from the hub's Space/Enter HID switch contract. For HID switches, use the existing one- or two-switch settings instead. Verify the chosen mode with the player. The hub cannot detect whether an operating-system accessibility service is enabled.

## Physical acceptance checklist

Use Android Chrome with Android Switch Access and iPhone/iPad Safari with iOS/iPadOS Switch Control. Configure a real external switch and item scanning through the device's accessibility settings; exact menu names vary with OS version. Test both portrait and landscape and record OS/browser versions and switch mapping.

- [ ] Platform scanner reaches visible hub buttons in logical order and skips hidden panels.
- [ ] Select profile, change speech/scan preferences, navigate back without duplicate activation.
- [ ] Open each of the five games; verify every required game action is reachable and the game can be exited.
- [ ] Return from a game restores usable focus; no focus trap in the iframe.
- [ ] Try physical HID Space/Enter with hub scanning separately, including neutral stop, brake, parking and speech completion.
- [ ] Check speech intelligibility, competing platform speech, interruptions and volume.
- [ ] Check portrait/landscape, zoom and large text; no obscured required controls. Narrow screens may scroll.
- [ ] Record any inaccessible choice, unexpected activation or focus loss with reproducible steps.

## Automated evidence

The CI mobile audit uses Playwright Chromium and WebKit with phone viewport/touch emulation. It exercises native focused-button activation, direct touch activation, HID scanning and an iframe return-message fixture. It does not run Android Switch Access or Apple Switch Control, actual mobile hardware, mobile Safari itself or the five complete games. Those checks remain manual and must not be marked passed from emulation alone.
