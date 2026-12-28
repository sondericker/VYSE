# The VYSE puzzle file (`.vyse`)

Files saved before 2026-12-24 end `.vyse.json`; they open as ever. A `.vyse` file double-clicked in Windows opens in
the designer (dev copies), and Save writes it back where it lies.

The puzzle designer (Settings → Developer → Puzzle designer, in dev builds only) saves each room as one plain JSON
file. The file holds everything about the room, so that it can be opened again in the designer, sent to someone, or
handed over to be placed in the pyramid. The designer never writes into the game itself: putting a room into
`src/levels` is a separate step, done from the file.

## Where the files go

- **Desktop dev copy** (`release/win-unpacked`, or `electron .`): **Save as** (and the first **Save** of a new room)
  opens Windows' own save dialog, in the folder you last saved to (at first `Documents/VYSE rooms/`), so a room can go
  in any folder. **Save** on a file you opened or saved asks first, then writes over that file where it lies. The full
  path is shown after saving.
- **Browser** (dev server, `/test/`): **Save** downloads the file to the browser's downloads folder.
- **Open** lists `Documents/VYSE rooms/` on the desktop, with a button for Windows' own open dialog to reach any folder (a file opened that way saves back where it lies), or offers a file picker in a browser. You can also drop a file on the
  window.

## The fields

```json
{
  "format": "vyse-room",
  "version": 5,
  "room": { "id": "2-1", "name": "The Antechamber", "map": ["#####", "#@.>#", "#####"], "legend": {}, "carved": ["VYSE IS I"] },
  "artPreview": 1,
  "floorLaw": [],
  "source": "2-1",
  "notes": "Free text.",
  "solve": { "solvable": true, "moves": 14, "moveList": ["E", "E", "SE"], "states": 5321, "richness": 3, "capped": false, "at": "2026-12-23T10:00:00.000Z" },
  "created": "2026-12-23T09:00:00.000Z",
  "modified": "2026-12-23T10:00:00.000Z"
}
```

| Field | What it is |
| --- | --- |
| `format` | Always `"vyse-room"`. This is how the designer recognises the file. |
| `version` | The file layout's version, now `5`. Version 5 (28 December 2026): the sign `SHUT` is `CLOSED`, and it, not `STOP`, bars a stair; what is told `STOP` cannot move. An older file is put into these words as it opens. A newer designer may add fields; an older one refuses a file whose version is higher than its own. Version 2 (24 December 2026): room codes count floors from 1, as the game shows them (`1-5` is the fifth room of Floor 1). A version 1 file's codes (`room.id`, `source`) counted from 0 and are moved over when it opens (`0-5` becomes `1-5`). Version 3 (26 December 2026): the first floor in its new order. Version 4 (27 December 2026): a stair is the way out by nature and the sign `UP` is now `OPEN`. In an older file that carved `STAIR IS UP` the carving is dropped; in one that did not, the stairs start chained (`"stair chained"`); every other `UP` becomes `OPEN`. |
| `room` | The room itself: a `LevelDef` exactly as in `src/levels/floorN.ts` (`id`, `name`, `map`, `legend`, `carved`, `mural`, `hint`, `discovery`, `type`, `first`, `required`, `exam`, `mapRoom`, `rail`, `every`). The map and legend use the same letters as the game's rooms. Carvings with `@x,y` are floor inlays. |
| `artPreview` | The floor, counted from 0 inside the file (0 is Floor 1, 8 is Floor 9, 9 the Apex), whose stone and art the room was shown in while it was designed. **A preview only.** It does not say where the room goes: it can be switched at any time in the designer (Q / E, or the Art row), and the art will usually be set again when the room is placed in the pyramid. |
| `floorLaw` | White sentences that hold on the room's floor (as `LAW` in `tests/shortest.ts`), such as `"SAND MUST WALK"`. Empty for most rooms. |
| `source` | The id of the game room it was started from (`"4-3"`), or `null` for a room made from nothing. The game's room is not changed. |
| `notes` | The designer's own notes: ideas, where you would like it placed, what it teaches. Free text. |
| `solve` | The last result of **Solve**, or `null` if it has not been solved since the last change to the puzzle. `solvable` is `true`, `false` (the whole room was searched and there is no way), or `null` (the search gave up at its limit, which proves nothing). `moves` is the length of the shortest solution, `moveList` its moves (`E`, `SE`, `SW`, `W`, `NW`, `NE`, `wait`), `states` the positions searched, `richness` how many times the sentences in force change along the solution, `capped` whether the search hit its limit. |
| `created`, `modified` | When the file was first saved and last saved (ISO 8601, UTC). |

Placement wishes (which floor, before or after which room) belong in `notes`: the file has no "intended floor"
field on purpose.

## Checking

`npx tsx tools/editor-roundtrip.ts` reads every built room into the designer and writes it out again: as a
`LevelDef`, as TypeScript, built again by hand from the palette, and saved and reopened as a puzzle file. Each must
give the same room (same state key, tiles, carvings, rail and pieces), and saving a reopened file must give the same
text.
