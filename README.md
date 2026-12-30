# VYSE

A puzzle game where the rules are sentences of light. A crystal throws a beam from both ends: one end finds
who the sentence is about, the other finds what is said of them, and the colour of the light is the verb.
While the beam is whole, the sentence is true. Step into it, and it is about you.

In 1837 Colonel Richard Howard Vyse blasts his way into the Great Pyramid. This is a fictional VYSE,
and what he finds inside was never built by people.

## Play

In your browser: **https://sondericker.github.io/VYSE/** (no install; after the first visit it also works offline).

## Download

Windows: get `VYSE-<version>-windows-setup.exe` from the [Releases](../../releases) page. The installer is not
code-signed yet, so Windows SmartScreen may warn you first: choose *More info*, then *Run anyway*.

Linux PC (x64) and Raspberry Pi (arm64, 64-bit Raspberry Pi OS): get `VYSE-<version>-linux-x64.deb` or
`VYSE-<version>-linux-arm64.deb` and install it with `sudo apt install ./VYSE-<version>-linux-<arch>.deb`
(or double-click it). VYSE appears under Games.

Fedora: get `VYSE-<version>-linux-x86_64.rpm` (or `-aarch64.rpm` on ARM) and install it with
`sudo dnf install ./VYSE-<version>-linux-x86_64.rpm`.

Version 0.7.8 is the hex-floor game: nine floors and 93 chambers, then the Apex. The notebook's Rules pages are
VYSE's own notes on the colours of light, which word wins, and what he has seen happen, filled in room by room.

## The design

[VYSE Design Document](docs/VYSE%20Design%20Document.html) ([PDF](docs/VYSE%20Design%20Document.pdf)) is the single source for the rules,
the story, the rooms and the art direction. Version 0.1.0 was the earlier square-floor game.

[Gameplay Arc Evaluation](docs/Gameplay%20Arc%20Evaluation.md) follows what the player discovers floor by floor, and where that works or
needs work. It gives away solutions.

## Run it

```
npm install
npm run dev        # play in a browser at the address it prints
npm test           # the solver proves every chamber can be finished
npm run build      # the web app, in dist/ (static files, works offline once visited)
npm run desktop    # the desktop app (Electron) from the built files
npm run dist:win   # Windows installer, in release/
npm run dist:mac   # macOS app (run this on a Mac), in release/
```

## Keys

Q E, A D and Z X walk the six ways, as do 7 9, 4 6 and 1 3 on the number pad · W S, 8 2 or the up and down arrows zigzag straight up and down · Space or 5 waits · U or Backspace undoes · Y redoes · R restarts · Tab examines what VYSE faces (right-click any hex too) ·
N opens the notebook (Tab and PgUp/PgDn turn its pages) · Esc menu · F full screen. On the Rules pages, = and −, the wheel or a click zoom and the arrows look round. On the map, hold Tab to see the whole pyramid.
Controller: either stick or the d-pad walks, straight up and down included · B undoes · A redoes · Y restarts · X waits · RB examines what VYSE faces · LB opens the notebook ·
Menu opens the menu. In the notebook LB and RB turn the pages; on the Rules pages RT and LT zoom and the left stick looks round. On the map, hold RB to zoom out to the whole pyramid. On phones and tablets there is a pad on the screen, and swipes work too.

## Layout

- `src/core/` the rules: the hex floor (`hex.ts`), the lexicon (`words.ts`), light, law and turns (`sim.ts`), the room format (`level.ts`), the solver (`solver.ts`). No drawing in here.
- `src/levels/` the chambers, one file per floor, drawn as text.
- `src/render/` the canvas drawing: stone, lighting, beams, objects. Everything is drawn by code; there are no image files; the hieroglyphs are a font in `src/fonts/`.
- `src/audio/` every sound and the score, synthesized with the Web Audio API.
- `src/ui/` title, the pyramid map, the play screen and menus.
- `desktop/` the Electron shell for Windows and macOS.
- `tests/` every chamber is solved by the breadth-first solver.
