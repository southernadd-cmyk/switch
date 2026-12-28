# HUB-A11Y07 — Offline feasibility

The launcher shell is cached after a successful online visit and service-worker installation. It includes the core interface and fonts; preview images are cached when requested under worker control. Local profiles remain available subject to browser storage retention. No first-visit offline support is promised.

The Hub activates a complete new shell without needing every Hub tab to close. It never reloads an open tab itself, so a game already running can continue. A visit opens the shell the host serves at that moment, so a returning player is not shown a superseded Hub: the page itself comes from the host whenever it answers, and the stored shell is used when it does not (offline, or no answer within five seconds). A newer shell's own files come from the host for the build its page names, even while the older worker is still in control, so the page is never a mix of two builds from the caches. The stored shell is replaced when the new worker installs, and the next offline visit uses that one. Profile settings and saves are not changed by the worker.

Games are not downloaded automatically. Offline catalogue entries are unavailable and launch attempts while the browser reports offline are blocked. Reconnect and reload to refresh the live catalogue. Browser connectivity flags cannot detect every server/network failure.

The worker is scoped to the hub and does not cache game paths or optional neural voice assets. Existing voice download storage is unchanged; full offline enhanced narration from the launcher is not verified. Browser storage eviction, private browsing and managed-device policies may prevent offline operation.

The installed shell is kept coherent until a new worker activates. The build generates a content hash of the worker, shell assets and previews and embeds it in the cache name. This automatically invalidates the shell when any of those assets change. Preview images are cache-first for the installed version. Every installation bypasses the HTTP cache, so a new version never stores files from an earlier deployment. No forced activation mid-session. Older hub shell caches are removed on activation, without touching saves, game caches or voice assets.

## Asset budgets

The build checks a 2 MiB uncompressed shell budget and 512 KiB maximum per preview. The build log records actual file sizes. These are initial guardrails, not measured network transfer or latency claims. Game assets and optional voices remain outside the launcher budget.

## Game-by-game feasibility

All five games need independent versioned asset inventories, dependency and network audits, opt-in download sizes, storage quota handling, offline launch and representative full-session tests before advertising offline play. Office and Dead Signal require particular care for large graphics/audio; Merlin, Pipes and Cab still require verification of every gameplay asset and dependency. Do not infer readiness from an existing browser cache.

CI tests offline reload, settings, saved preferences, unavailable game entries, and reconnect. It also replays the older worker updating while another tab has a game open, checks that a returning visit opens the newly deployed shell on its first navigation, and checks that an incomplete deployment cannot replace the current shell. Actual deployed offline behaviour and physical devices remain separate acceptance work.
