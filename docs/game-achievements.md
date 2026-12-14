# Game achievement protocol (HUB13B)

Optional manifest field: `"achievements":[{"id":"first-fare","title":"First Fare","description":"Deliver your first passenger."}]`.

IDs are stable lowercase alphanumeric identifiers with hyphens or underscores, up to 80 characters. Maximum 100 definitions per game. Definitions must have unique IDs. Existing manifests without achievements continue working.

At the actual gameplay milestone, send:

```js
if (window.parent !== window) {
  window.parent.postMessage({type:'hub-achievement-unlocked',achievementId:'first-fare'}, location.origin);
}
```

Request the current profile's unlocks with `{type:'hub-achievements-request'}`. Hub replies with `{type:'hub-achievements-state',unlocked:['first-fare']}` on request, iframe load and accepted unlock. Listen only to messages from window.parent at the expected same origin. Standalone and other hubs must continue working if no reply arrives. The game determines milestone completion; the hub validates declared IDs, attributes them to the active iframe and profile, and deduplicates them. No popups, timers or network storage.

For cumulative milestones, do not use shared game saves as evidence of activity by the active profile: a subsequent integration should use per-profile counters or a profile-scoped progress protocol. Do not send unlocks on boot based solely on shared saves. For cumulative achievements declare `progress: {event: 'match-complete', target: 10}` on the achievement definition. Send `{type:'hub-achievement-progress',eventId:'match-complete',occurrenceId:'stable-unique-match-id'}` only when the event actually completes. The hub counts distinct occurrence IDs per player and game and unlocks at the threshold. Direct unlocks for counter-based definitions are rejected. Use a stable event identifier, not a new random ID on replay. Existing local game saves remain shared.

## HUB13H integration audit
The live-game browser audit checks all 24 published achievement definitions, sends synthetic gameplay protocol events from each real game iframe, tests thresholds, duplicates, rejected direct counter unlocks, rendered earned labels, profile switching and persistence on reload. These are transport and UI integration tests, not a full playthrough of every milestone. Each game's own tests cover its gameplay hooks; physical-switch and actual gameplay end-to-end verification remain separate.
