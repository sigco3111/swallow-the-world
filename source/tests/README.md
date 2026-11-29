# Game regression checks

Build before testing:

```
npm ci
npm run build:swallow
npm run test:swallow
```

The runner requires Node 22 or newer and Chrome/Chromium. Set `CHROME` to the browser executable if it is not `google-chrome`. It opens a loopback-only server and a fresh temporary browser profile. It never opens a person's saved browser profile. Each test starts with empty test storage, and the temporary profile is removed on exit. Test records are not real play records.

A full run starts the game seven times. Software rendering may take several minutes. Run a focused check with:

```
node tests/run-regression.mjs input-focus-pause
node tests/run-regression.mjs map-finite outer-visibility
```

One JSON result per test reports `pass`, measured test duration, details and page exceptions. The command exits nonzero if a check fails or the browser cannot run it. The runner does not decide whether a screen looks right. Inspect screenshots separately before shipping visual changes.

## Build-artifact and Korean font checks

```
npm run build:swallow
npm run check:swallow-release
python3 tests/check-release.py --fonts
```

The normal release check uses only Python's standard library. It checks nonempty entry/notice files, HTML/CSS local links, saved font copies, expected license sections, all source GLBs and their external texture/buffer paths. It is not a visual check or a full JavaScript runtime dependency audit. Pass `--dist PATH` to inspect a copied deployment directory.

The optional `--fonts` check needs `fonttools` and `brotli`. It compares both saved font cmaps with Korean syllables/jamo in current game sources and built notices. It does not certify shaping, punctuation, layout or all languages. Rebuild the game font after changing Korean text, then build and run these checks again. This optional dependency is not needed for the ordinary build.

## Default checks

- `map-finite`: all 12 maps have finite positions, scales and eating sizes.
- `outer-district-boundaries`: isolated new fixed scenery checks at starting radius, just below edible size, outside edible distance and inside edible distance; workers move only on their routes; map switching hides other districts. This test explicitly sets radius and player position. It is not a campaign completion test.
- `outer-visibility`: four positions around 12 large objects in each late map. Material fade and restore checks only, with forced player positions. It does not replace visual inspection.
- `outer-exploration-state`: forced visits leave score, time and size unchanged, reset on restart, and disappear after a real menu/map switch. It does not test natural navigation.
- `menu-story-restart`, `menu-free-restart`: reading gate and per-run state after menu restart.
- `input-focus-pause`: synthetic keyboard/focus events pause and clear input, then allow fresh input after resume. It is not a hardware keyboard or phone touch test.

## Other scripts

The `.js` files are page expressions that can be evaluated in an isolated test browser after the game is ready. Some older campaign diagnostics directly configure internal state or assume a story reading card was already dismissed. They do not all have pass/fail validators in the runner. The runner deliberately rejects an unvalidated test instead of treating arbitrary output as success.

Campaign bots demonstrate simulation reachability with full map knowledge. They cannot establish human difficulty, mobile performance or touch quality. A forced camera or forced time/radius never counts as original-condition completion. Result UI waits must allow software rendering to catch up, without increasing the game's own time limit.

## Resident activity diagnostic

`node tests/run-regression.mjs resident-activities` runs the first five maps for 180 simulated seconds, with the player away from residents and test time/goal set to 1000. It checks expanded fixture bounds, resident spacing, activity entry and return to walking, pause/restart, removed anchors and map roundtrips. Activity counts are reported, not assumed to include every resident. Residents without a safe activity destination keep walking. This is not ordinary play or a mobile performance test.

`node tests/run-regression.mjs bush-classification` checks that every visible bush across all 12 maps remains a fixed prop with no vehicle route during a five-second isolated run. The player is held away. Earlier stored statistics are not rewritten.

`node tests/run-regression.mjs prop-clearance` checks the first five maps at their default layout and three shuffled layouts. All 96 small scenery props remain visible, with unchanged names/scales/eating sizes and no footprint intersection with other non-resident scenery or vehicles at reset. Moving vehicles may later pass nearby. This check does not cover building-to-building overlaps, intentional compound structures, pickups, or mesh-level concave gaps.

`node tests/run-regression.mjs pickup-clearance` checks 12 maps at seeds 0, 7 (shuffled scenery) and 37. It checks seeded repeatability, pickup counts and sizes, and real static fixture bounds expanded by 0.65m. It then advances six simulated seconds with a forced clock spanning a full moving-bomb phase. The player is held away. The test excludes falling bombs, residents, moving traffic and later suction into the hole. It is not human navigation or difficulty evidence.

Resident activity diagnostics also check that first-five-map residents start at least 2.8m from the hole centre. This is a start-only clearance, not an invisible barrier during play. Local errands can later pass through the central lawn.

`node tests/run-regression.mjs rain-clearance` forces 40 falling-bomb spawn opportunities per map at four player positions, using a seeded replacement for test randomness. It checks static fixture clearance, distance from the hole, bounded postponement/recovery, the unchanged three-object pool, two-second warning and ten-second lifetime. Artificial timers/player positions are not ordinary campaign play. Existing moving bombs can later pass near a landing spot; the pickup-distance rule is checked when choosing the landing.

Falling-bomb landing candidates also avoid the whole existing moving-bomb patrol segment, with 2.2m clearance, rather than only its instantaneous position. This keeps a patrol from passing through a newly chosen warning spot. Loose-object suction and player movement can still alter the scene later.

`WIDTH=667 HEIGHT=375 node tests/run-regression.mjs story-layout menu-story-restart` checks all 12 reading cards in a short landscape viewport. It waits for portraits to decode, checks horizontal overflow, scrolling to the back button and paused reading state. WIDTH and HEIGHT default to 390 and 750. Pixel inspection is still required for portrait crop and legibility; this is not a physical-device touch test. The test uses isolated all-chapters-unlocked storage.

`node tests/run-regression.mjs dashboard-close` checks that the sticky top close control remains visible at the top, middle and bottom of the dashboard, is at least 44px high, and that either close control works without changing run records. Use WIDTH/HEIGHT to repeat at short landscape sizes. It does not generate a game result or certify statistics calculations.

`WIDTH=667 HEIGHT=375 node tests/run-regression.mjs result-repeat` forces a goal-sized radius and invokes the captured real animation callback with scene rendering skipped. It checks new-result scroll reset, no reset or duplicate record on later stats updates, replay reading gate, bottom button reachability, and next-chapter reading gate. This is UI-handler evidence, not ordinary campaign completion.

`node tests/run-regression.mjs round-flow` forces the final story goal, then 16 round wins and one time-out through the captured real stats callback. It checks final-story handoff, 15 bonus picks, per-kind cap, continuation without a pick when all caps are full, and bonus/best retention after failure. All record writes use an isolated profile. It does not prove these rounds can be completed by a human or certify rendering performance.

`node tests/run-regression.mjs district-workers` advances the three outer-district workers for 60 simulated seconds on each of the last five maps, with the hole held at the origin. It checks actual fixture bounds expanded by 0.32m, worker spacing, step continuity, movement, pause/restart and unchanged fixture sizes. The grid is conservative around concave/open structures. This is not a human navigation or real-device performance test.

`node tests/run-regression.mjs district-spacing` checks independent outer fixtures on the last five maps, not parts inside one voxel mesh. It checks footprint overlap, full-footprint map bounds, unchanged size/eating values and stable layout after a map roundtrip. Placement uses conservative rectangular bounds, so open frames can have more space than their visible mesh needs.

`WIDTH=320 HEIGHT=568 node tests/run-regression.mjs hud-long-goal` uses chapter 10's long score goal with a forced score of 2200. It checks that the 44px menu, time, score and wrapped objective do not overlap or leave the viewport. Repeat at 667x375. This layout/handler check uses an isolated unlocked story and does not prove real-device touch.

`node tests/run-regression.mjs story-reactive` forces each chapter's progress, bomb count and time through the actual stats callback in isolated unlocked storage. It checks start, chapter-specific halfway response, one-time reactions, first-bomb hint, low-time objective hint and hiding after five simulated seconds. World objects are hidden to avoid accidental goals during the handler test. It does not measure natural dialogue pacing or campaign completion.

`node tests/run-regression.mjs late-activities` runs chapters 6-12 for 180 simulated seconds with the hole held away. It reports assigned/entered/returned activity counts and checks fixture bounds, actor spacing, pause/restart and skipped future activity after the fixture is removed. Safe assignment is conditional, not a promise that all residents perform a task. Activity poses are reused gestures with map-specific targets, not full job simulations. Inspect pixels separately.

`node tests/run-regression.mjs late-residents` advances central residents/animals on chapters 6-12 for 180 simulated seconds, keeping the hole at the origin. It checks fixture bounds expanded by 0.32m, spacing of at least 0.65m, movement without jumps, and pause/restart. Residents use safe local walks and, where a safe facility destination exists, a map-specific activity pose. Movement totals do not mean every resident walks continuously.

`WIDTH=320 HEIGHT=568 node tests/run-regression.mjs hud-touch` checks the menu and exploration toggle minimum 44px height, no overlap with the expanded list, list bounds, pause/resume and unchanged run records. Repeat at 667x375 for short landscape. It is a layout and handler test, not a physical touch test.

`WIDTH=320 HEIGHT=568 node tests/run-regression.mjs round-pending` loads an isolated stored pending bonus on a fresh page. It checks visible 44px options, the start gate, exact +0.24m summary, choosing +5 seconds, saved continuation and the next round's starting radius/time. It does not create the preceding win through natural play.

`node tests/run-regression.mjs record-lifetime` forces 205 instant wins with fixed scores and times through the actual stats handler, then injects a synthetic version-1 profile. It checks lifetime totals beyond the 200-run recent-list cap and migration that preserves score/experience while rebuilding only trustworthy times. It uses isolated storage and is not campaign, elapsed-wall-time or performance evidence.

`node tests/run-regression.mjs storage-denied` throws a test-only quota error on storage writes after a run begins. It forces a goal-sized radius through the real stats handler, checks visible non-saving warnings, dashboard access and replay, and confirms no run was silently saved. It does not change a person's browser storage policy.

`node tests/run-regression.mjs item-effects` forces time-orb, magnet and bomb ingestion. It checks +5 seconds without reducing elapsed play time, magnet 6-to-5-second countdown, bomb count/no growth at four starting radii and combo-chain break with best combo retained. The bomb expectation includes the existing generic ingestion growth before its shrink formula. This preserves current mechanics and does not establish balance or natural collection.

`node tests/run-regression.mjs gem-bonus` forces one gem's ingestion at score multipliers 1, 1.5 and 2. It checks the unchanged score sum (gem bonus plus ordinary object points), one collected gem and the displayed multiplied bonus. It is not a natural collection or campaign-difficulty test.

`node tests/run-regression.mjs overlay-input` sends synthetic movement/Escape keys at initial start, story reading/back, start dashboard, forced win result and result dashboard. It checks unchanged position/time and one result record. It does not represent physical keyboard events or a natural campaign win.

`node tests/run-regression.mjs pointer-owner` injects two synthetic pointer IDs with a capture stub. Only the first active pointer may move or end its drag; unrelated up/cancel/lost-capture events must not clear it, and a new pointer may start after release. This handler test does not certify a real touchscreen's multitouch or capture behavior.

`WIDTH=667 HEIGHT=375 node tests/run-regression.mjs pointer-menu` checks synthetic drag vectors, pointerup/cancel/lost-capture input clearing, pause/resume without stale drag, fresh drag after resume, and reachable pause-menu buttons of at least 44px. Repeat at 320x568. The test stubs setPointerCapture so artificial events reach the handlers; it does not prove physical pointer capture, multitouch or real-phone touch feel.

`node tests/run-regression.mjs visibility-pause` overrides `document.hidden` only in a fresh test page and dispatches visibility events without blur. Synthetic keyboard/drag values and direct physics steps check input clearing, zero timer/movement while paused, explicit resume and no extra menu over a story reading card. It is not a real phone backgrounding or browser-throttling test.

`node tests/run-regression.mjs daily-midnight` replaces Date only inside an isolated test page, starting at local November 29, 2026 23:59:50 then crossing to November 30 00:00:10. Forced goal wins use the actual stats callback. It checks that an open run keeps its original rules/layout/date, the next run gets the new date/modifier/layout, same-day layout repeats, and records/day best use the right day. It does not change the device clock, wait overnight or prove natural daily completion.

`node tests/run-regression.mjs records-reset` seeds isolated story stars, statistics and round bonuses, then cancels and accepts the real reset handler with a test confirmation stub. It checks immediate start-card level/story refresh, zeroed stars, unchanged round storage and the confirmation's preservation notice. It does not delete a real person's records or test the browser's native dialog layout.

`node tests/run-regression.mjs startup-round-empty startup-round-invalid startup-mode` loads synthetic incomplete/invalid round or fractional mode values before page initialization. It checks safe defaults, preserved valid best/bonuses, bonus caps, pending choice and playable starts. These isolated fixtures do not represent real progress or a real user's storage. The ordinary pending-round continuation remains covered by `round-pending`.

`node tests/run-regression.mjs storage-shapes` injects incomplete story/profile JSON, a non-array recent list and invalid rows into isolated storage. It checks story selection, retained valid score/XP and readable statistics. It does not recover invalid values or rewrite the source data on read; invalid recent rows are excluded from calculations. It is not a damaged real-user profile test.

`node tests/run-regression.mjs storage-refresh` changes isolated stored history while a run is open, then forces a result. It checks merging a later-added run and honoring a cleared history instead of restoring a cached profile. It models storage changes in one tab, not simultaneous cross-tab writes at the same instant.

`node tests/run-regression.mjs parcel-assets` checks the reused KayKit box_A carrying prop on all 12 maps, hidden/reset state, finite transforms and a work activity reached by direct simulation in the farm. Rendering is skipped during that simulation. Inspect a rendered activity frame separately; this does not prove human play or mobile performance.

`node tests/run-regression.mjs chapter-records` seeds isolated story stars/bests and mixed-mode recent runs, then checks the 12-row story dashboard, exact per-chapter recent counts, preserved source saves, tab hiding and width. Repeat with `WIDTH=320 HEIGHT=568` or `WIDTH=667 HEIGHT=375`; inspect pixels separately. Rows with no saved stage are not assigned to a chapter by guesswork.

`node tests/run-regression.mjs round-exit` forces a random-map win through the actual stats callback, checks the always-visible continue/main actions at 320x568 or 667x375, pending bonus gating, exit without losing the pending round, no result reopening, main-menu resume, next-round launch and failure exit. This is isolated handler evidence, not a human completion. `round-flow` separately covers all 15 bonus picks and capped continuation.

`node tests/run-regression.mjs story-random-handoff` forces the final chapter win in isolated storage, invokes captured game-frame updates, then checks next-button wording, selected random-mode card visibility/focus, unchanged round data and an actual random-mode start. Repeat at 568x320 and 320x568 and inspect pixels separately. It is not a natural campaign completion.

`node tests/run-regression.mjs story-random-pending` seeds a pending round 4 before the same isolated final-chapter transition. It checks the preserved save, all three bonus hit targets (at least 44px high and above the sticky footer), bonus focus, one time-bonus choice and the resulting 105-second start. Inspect both portrait and short-landscape screenshots separately.

`node tests/run-regression.mjs talk-explore-layout` unlocks all chapters in isolated storage and forces opening, halfway, first banter, bomb, late and second banter dialogue through the actual callback. With destinations expanded it checks all 72 dialogue states for in-viewport, non-overlapping dialogue/list bounds. Repeat at 568x320, 667x375 and 320x568; inspect representative opening and long dialogue pixels separately. It skips rendering during the automated loop and is not natural campaign or physical-phone evidence.

`node tests/run-regression.mjs story-banter-second` checks all 12 existing second banter lines via forced elapsed values in isolated storage: one-time display, dialogue log, bomb/late priority, suppression with 25 seconds or less remaining and restart reset. It is handler evidence, not natural 30-second play.

`node tests/run-regression.mjs chapter-focus` uses isolated unlocked chapters, focuses and activates chapter 8, then checks focus and scroll preservation, a single aria-pressed chapter and locked chapter semantics after resetting the fixture. Repeat at 568x320 and320x568. This DOM/handler test is not a physical keyboard or screen-reader test.

`node tests/run-regression.mjs dashboard-focus` checks entry focus, filter focus/scroll preservation, one pressed filter, close-button return focus, reopening and unchanged records in isolated storage. Repeat at568x320 and320x568. This is programmatic handler evidence, not physical keyboard or screen-reader testing.

`node tests/run-regression.mjs discovery-notice` relocates the player to an optional destination, checks one-time notice and expanded-list text, unchanged immediate score/time/radius, item-message priority, deferred notice and restart clearing. It forces time/item state and skips rendering, so inspect short landscape and portrait separately. This is not natural movement or human discovery evidence.

`node tests/run-regression.mjs result-field-notes` relocates the player and forces timeouts on all five optional-exploration maps. It checks result notes, unvisited placeholders, stable expanded state across updates, unchanged end-state values and reset on a second run. Repeat at568x320 and320x568 and inspect pixels. It is not natural exploration or completion evidence.

`node tests/run-regression.mjs exploration-input-route` starts each of15 destination routes from the unmodified free-mode spawn, follows entry/bend waypoints using directional inputs and60Hz direct steps, and checks first-arrival state/queue without position, radius, time or goal overrides. Rendering is skipped. This proves simulation reachability for those paths only, not human wayfinding, realtime performance, touchscreen feel or campaign completion.

`node tests/run-regression.mjs district-work` simulates120 seconds on each outer map and checks that all15 route-driven workers handle the reused KayKit box, return to walking, pause and reset cleanly. Rendering is skipped. Inspect a route-selected pose separately; the test does not prove human play, realtime performance or physical-phone behavior.

`node tests/run-regression.mjs worker-visibility` forces nearby working poses and player positions across75 cases on the five outer maps. It checks added worker-ray fades, ordinary player-ray fades after walking resumes, distance limits, material restoration and unchanged fixture sizes/positions. Other workers are held still to isolate each target. Desert samples need no extra fade. This is an occlusion unit test, not evidence that a person can recognize the small work animation at default zoom. Inspect original default-camera pixels and a clearly labelled crop separately.

`node tests/run-regression.mjs pause-escape-repeat` dispatches initial and repeated Escape events in isolated free mode. It checks that holding the key does not reopen play, a fresh press closes the menu, focus enters Continue and returns to Menu, and button activation follows the same focus rules. This is synthetic event/handler evidence, not a physical keyboard or screen-reader test.

The storage-denied test also visits all8 dashboard filters and checks that the storage warning appears exactly once in each. The storage-shapes fixture activates real button click handlers rather than calling onclick without its event.

`node tests/run-regression.mjs progress-save-denied` selectively denies only story progress and then only random-round progress while allowing run/profile writes. Forced wins must show the result warning without losing the successfully saved run. This is fault-injected handler testing, not a real browser storage failure. The round-flow fixture keeps the initial game-loop callback before the final-chapter auto-scroll adds another requestAnimationFrame callback. Its original assertions cover15 bonus choices, the cap, automatic continuation, retained bonuses after loss and a fresh restart. These remain forced-state handler checks without rendered play.

`node tests/run-regression.mjs bonus-save-denied` allows the round-result save, then denies only the bonus-choice write. The result and main warning must remain visible, stored state must stay unchanged, and the selected bonus must still apply within this tab. It checks mode-specific warning visibility and clears the warning only after a later successful round save. This is fault injection with forced goals and skipped rendering, not a live storage failure or natural play.

`node tests/run-regression.mjs bonus-capped-focus` seeds full size/growth bonus stacks, forces a round clear, checks that capped choices are disabled and cannot change the save, and verifies that Continue focuses the remaining time choice before it is selected. Assertions cover programmatic focus and handlers, not physical keyboard or screen-reader output.

`node tests/run-regression.mjs story-return-focus` opens and leaves all12 unlocked chapter introductions. It checks title focus on entry with reading scroll at top, selected-card focus/visibility on return, and paused state. Repeat at568x320 and320x568 and inspect entry/return pixels separately. It is programmatic focus testing, not screen-reader or physical-keyboard evidence.

`node tests/run-regression.mjs result-focus` forces wins in basic, story and random modes. The first result update must focus the title, later updates must preserve a deliberately focused result control and scroll, and Main must restore the current mode card into view with focus. Repeat at568x320 and320x568. This does not test a physical keyboard or a screen reader.

The asset-replacements check requires all three central forest cabins to use the existing CC0 Holiday Kit cabin modules, with fixed placement, reset state and unchanged gameplay size metadata. Inspect the forest default-camera view separately.

`node tests/run-regression.mjs hay-clearance hay-boundaries` checks the farm's21 retained game-made round bales: conservative real-mesh footprints separated from fixed farm fixtures, at least0.65m horizontal rectangle gap between every bale pair, stable map roundtrip, grounded base, unchanged size metadata, no drift under magnet, below-size and outside-distance refusal, inside-distance ingestion and reset on3 seeded layouts. Player radius/position and other objects are forced; rendering is skipped. It is not natural play or proof of human difficulty. Inspect the matching farm screenshot separately.

`node tests/run-regression.mjs late-prop-clearance` checks42 snow props (sleds, snowmen, firewood) and54 space props (cargo, rocks) against conservative world-mesh footprints, including their own pairs. It requires at least0.35m between small-prop rectangles, no static fixture overlaps, stable seeded pickup layouts and unchanged map-roundtrip metadata/counts. Only intersecting or too-close small props move to nearby safe slots at construction. This is a static placement check, not human navigation, natural progression or pixel evidence.

`node tests/run-regression.mjs daily-record-scope` seeds recent daily runs across different dates/rules plus a larger lifetime daily best. It checks the recent score/time labels, displayed300-point/20-second recent best rather than the9999-point/2-second lifetime fixture, the mixed-rule scope notice, unchanged non-daily explanation and unmodified source runs. Repeat at320x568 and568x320; inspect wrapping separately. Synthetic statistics only, not actual daily play.

`node tests/run-regression.mjs forest-desert-clearance` applies the common-prop footprint check to96 small shared props on each of forest/desert, at default and3 shuffled layouts. It checks separation from static scenery (including their own pairs), unchanged size/count/visibility, finite placement and return to the park pool. Dedicated map structures do not move. It does not assert that natural ground cover or other dedicated structures have no conservative-bounds intersections. Inspect screenshots and test life routes separately.

`node tests/run-regression.mjs midmap-prop-clearance` covers construction's96 and amusement's100 small common props, including4 amusement benches, at default and3 shuffled layouts. It checks footprint overlap0, unchanged names/size/count, visibility/finite placement and return to the park pool. Large structures, open-frame geometry and track assemblies are not relocated or certified as mutually non-overlapping. Inspect rendered scenes and check resident paths separately.

`node tests/run-regression.mjs work-grip` waits for route-selected work activity on harbor and the five outer-district maps (six maps total). It checks both fists against the carrying-box grips for one simulated second, visible box vertical travel, pause and restart. It holds the player away and skips rendering, so it does not establish default-view recognition or human play. Work reuses the people pack's native Duck clip with a two-bone arm reach, not a full lifting simulation.

The asset-replacements check includes six snow rescue cabins built from the
already-shipped Holiday Kit modules. The district-spacing and district-workers
checks cover recomputed fixture positions and routes, not unchanged paths.

`node tests/run-regression.mjs shadow-removal` forces three fixed objects to finish ingestion together on park, snow and space. It checks one shadow invalidation per simulation step, no invalidation on the following idle step or pause, restart restoration, expired falling-bomb removal, and zero invalidations for a removed mesh with no shadow caster. It does not measure shadow-render cost on phones or natural campaign play.

`node tests/run-regression.mjs dashboard-keyboard` checks synthetic cancelable Tab and Shift+Tab wrapping, interior Tab passthrough, Escape close and opener focus return from the start and forced-result screens. It checks dialog semantics and unchanged records. Render is skipped for the forced result. This is handler evidence, not physical keyboard or screenreader testing.

`node tests/run-regression.mjs pause-return-focus` confirms pause-menu restart and return-to-maps handlers in basic, story and endless modes. It checks reset state, story reading focus or gameplay menu focus after restart, visible current-mode focus after returning to maps, and unchanged stored runs. Confirmation is stubbed in isolated storage. It is not physical keyboard/screenreader testing.

`node tests/run-regression.mjs animal-load-failure` deliberately blocks only the dog GLB before startup. It checks one reported file and visible fallback warning, four retained fallback dogs, eight unaffected sheep/chicken animations, game start/step and restart state. The runner clears the URL block for other tests. This is a controlled failure fixture, not a naturally observed outage.

## Korean and English release

`npm run build:swallow` first generates the ignored `swallow-en/` tree from the maintained Korean source and explicit translation catalogs. Both entries use the same origin and storage keys. Publish the full `dist-swallow/` directory, including `en/`, shared models and notices. Do not publish only the English subdirectory.

`node tests/run-regression.mjs language-switch` navigates between the language-link destinations with isolated seeded story, round and profile saves. It checks unchanged save bytes and the remembered-English redirect on a fresh root visit. Scene animation is stopped after each page is ready to keep the software-rendered test responsive. This does not test a real phone or cross-origin save transfer.

`ENTRY=/en/index.html WIDTH=667 HEIGHT=375 node tests/run-regression.mjs english-coverage round-flow` checks all 12 translated reading cards, optional dialogue, journal labels, result and records, plus final-story/random-round handoff. These checks unlock chapters and force goals through the actual stats callback with scene rendering skipped. They do not establish human balance, natural completion or mobile performance. Inspect screenshots of both languages separately.

`node tests/run-regression.mjs camera-initial` checks the camera is above the map before physics, and remains valid while the first story card pauses physics without advancing elapsed play time. Inspect an actual rendered frame separately.
