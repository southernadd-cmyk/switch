# Game manifest v1

Publish hub.config.json alongside the game's deployed entry point (for Office, under /wrestler/switch/). The hub retrieves it on page load with no-store caching. Register new games in catalogue registry/core first.

Example:

```json
{"schemaVersion":1,"id":"office","title":"The Office","description":"Wrestling management","version":"1.0","launchPath":"./","image":"cover.png","standalone":true,"hubs":{"switch":true,"benny":true}}
```

Image is optional; launchPath must be within the registered game directory. The switch flag controls this catalogue. The additional compatibility flag is retained for existing integrations and does not control this catalogue. Standalone is descriptive; the hub cannot prevent direct navigation. A missing (404) manifest retains legacy listings during migration; other errors disable launch for that entry. Remove the temporary 404 fallback after all five manifests are deployed. No GitHub credentials or API requests are needed at runtime. Game updates appear on hub reload after deployment. No game repository changes in HUB03; deployment of manifests follows integration stages.

Optional `profileSaves: 1` opts in to the profile save contract in PROTOCOL.md. Omit it until the deployed game supports isolation; the hub will otherwise launch the legacy shared-save game without a profile query parameter.

Optional `keyboardNavigation: 1` advertises a tested native keyboard receiver. Only opted-in games receive `hubKeyboard=1` when the hub is in its session keyboard mode. This flag is independent of profile saves and does not imply WCAG conformance. Do not advertise it until the receiver and critical native keyboard journeys are implemented.

## Descriptions and genres

The fuller description and the genre tags on a game's card are kept in `core.js` (`descriptions` and `genres`), by game id. Give a new game one or two genres from `genreNames`. A game without an entry is listed with no tags.

## Testing a game before players see it

A game in `hiddenGames` (catalogue.js) is listed only when the hub is opened with `?preview=<id>`, for that visit; for example `https://southernadd-cmyk.github.io/switch/?preview=my-game`. It may pass fixed launch parameters (`launchQuery`). Its deployed manifest is used whatever `hubs.switch` says, so keep that flag false until the game is published; without a manifest it is listed as sharing its saves. The link is not a secret: anyone who has it can open the game. To publish the game, set `hubs.switch` to true in its manifest and move its entry from `hiddenGames` to `publishedGames`. Setting the flag back to false takes the game off the hub without a hub release.
