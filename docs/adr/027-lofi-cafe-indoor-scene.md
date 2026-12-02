# ADR 027: Lofi Café, an indoor scene

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-11-30 |
| **Deciders** | Gabriel Stuermer |

## Context

The lobby is meant to be left open while people study or work, but every place in it is outdoors and
shared: there was no calm corner for coworking, and nothing that helped strangers start talking. The
town's front-right house (`Mesh_HouseLarge` in the FBX) had a door and nothing behind it.

## Decision

- **A scene behind the door.** Walking into the front-right house's door is a portal (`src/scenes.js`)
  to the scene `cafe`, with its own local chat and seats like the Lago ([ADR 016](016-scenes-share-one-durable-object.md)).
  The door was measured on the loaded FBX (facade at z 11.94, door x 10.3 to 12.8) and is a constant;
  the code-built fallback town has no café door. A sign with a cup hangs over it, and the window beside
  it glows at night.
- **Built in code, like the Lago and the carousel.** `src/cafe-layout.js` is pure data (room, furniture,
  16 seats, collision without raycasts) that the tests and the worker import; `src/cafe.js` builds it.
  Its big surfaces wear the town's own atlas tiles, the ones the houses use: the houses' wall tile on the
  walls, their stone on the kerb and the fireplace, their dark wood on the trims, planks on the floor, the
  counter and the table tops, cut into pieces a town tile long so the pixels keep the town's size. Small
  props are painted with vertex colours, like the town's benches and lamp posts, and everything is merged.
  No new files in `public/assets/` ([ADR 005](005-version-and-deploy-game-assets.md)). This is now a rule
  for any new scenery, in `AGENTS.md`: a first version painted the café's walls a flat colour and they
  stood out from the rest of the map.
- **One world per scene.** `src/main.js` used to treat every scene but the town as the Lago; it now
  asks `world()` for the scene's world, and what only the Lago has (water, fishing, stones, fireflies,
  the notice board) depends on the world having it.
- **An indoor look.** Inside the café the sun and the sky light are off, a dim warm fill and the room's
  own lamps light it the same day and night, and rain and snow don't fall; the windows show the sky
  outside and its rain or snow. Christmas decorations follow the game's switch.
- **Life by the room's clock.** A barista works behind the counter and the café's cat (the town cat's
  sprite, `src/cat.js`) naps and roams; both follow a routine computed from the room's clock
  (`src/cafe-life.js`), so every player sees the same thing with no message from the server, as the
  capybara does. E orders a coffee (it goes in your hand through the existing "hold") or pets the cat.
  Quiet sounds made with Web Audio (`src/cafe-sound.js`: the fire, the espresso machine, a cup) play
  only in the café and follow the radio's mute and volume.
- **Two ways to meet people.** A question card over each table, picked by the room's clock every 15
  minutes (`src/cafe-questions.js`): everyone at a table reads the same question with no server work.
  And a "hoje estou..." chalkboard (`worker/today.js`): one line per person, kept in the room object
  for the day (Brasília time), sent only to the café, with the chat's cleaning and word filter, no
  links, a rate limit, 3 lines per network and 60 per day; the admin can take a line off, and a ban
  takes the player's lines with it.

## Alternatives considered

| Alternative | Why not |
|---|---|
| **Café tables on the pavement, in the town scene** | No calm, separate place: the town's chat and seats, nothing indoors. |
| **An interior modelled in a new 3D file** | Needs art nobody has yet, reviewed and credited (ADR 005). |
| **A room hidden inside the town's world, reached by teleport** | Its chat and seats would be the town's, against ADR 016's "a scene is a place". |
| **Questions, barista and cat driven by the server** | The room's clock already gives every player the same moment; nothing to store or send. |
| **Recorded ambient sounds** | New files to license and ship; a few generated sounds are enough under the radio. |

## Consequences

- A new scene costs the server one seat count and the chalkboard's storage (one key a day, cleaned by
  the daily cron).
- `src/main.js` no longer assumes which scene is outside the town: a further scene is a world object
  and an entry in `src/scenes.js`.
- The café's lights cast no shadows; trainers keep their contact shadow. The room is about 20 draw calls.
