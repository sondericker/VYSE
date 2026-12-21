# Vyse

A puzzle game where the rules are made of light. Each word is a stencil you push around; a lamp shining
through it throws that word across the floor, and a rule only exists where its light lands.

In 1837 Colonel Richard Howard Vyse blasts his way into the Great Pyramid. This is a fictional Vyse,
and what he finds inside was never built by people.

## Play

In your browser: **https://sondericker.github.io/vyse/** (no install; after the first visit it also works offline).

## Download

Windows: get `Vyse-<version>-setup.exe` from the [Releases](../../releases) page. The installer is not
code-signed yet, so Windows SmartScreen may warn you first: choose *More info*, then *Run anyway*.

Linux (x64): get `Vyse-<version>-linux-x64.tar.gz`, unpack it and run `./vyse` inside. If it stops with
a sandbox error (some distributions, such as Ubuntu 24.04, restrict it), either run
`sudo chown root:root chrome-sandbox && sudo chmod 4755 chrome-sandbox` once, or start it with `./vyse --no-sandbox`.

Version 0.1.0 has six floors and 40 chambers. The climb continues in later versions.

The design is in `docs/`:

- [DIRECTION.md](docs/DIRECTION.md): what the owner wants the game to be. Read this first.
- [STORY.md](docs/STORY.md): the premise, the story of the climb, and open story questions.
- [PUZZLE_BRIEF.md](docs/PUZZLE_BRIEF.md): the exact rules and the standard every room is measured by.
- [DISCOVERIES.md](docs/DISCOVERIES.md): what the player finds out about each piece, and in which room.
- [PREMISE_STUDY.md](docs/PREMISE_STUDY.md): a study of why the light premise felt thin, with options.
- [Penumra Design Document.pdf](docs/Penumra%20Design%20Document.pdf): the original concept (December 2026), from when the game was called Penumra.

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

Arrows or WASD move · Space waits · Z undoes · R restarts · Tab reads the light · Esc menu · F full screen.
A controller and touch (swipe, tap, two-finger tap) work too.

## Layout

- `src/core/` the rules: light, law, turns (`sim.ts`), the room format (`level.ts`), the solver (`solver.ts`). No drawing in here.
- `src/levels/` the chambers, one file per tier, drawn as text.
- `src/render/` the canvas drawing: stone, lighting, beams, objects. Everything is drawn by code; there are no image files.
- `src/audio/` every sound and the score, synthesized with the Web Audio API.
- `src/ui/` title, the pyramid map, the play screen and menus.
- `desktop/` the Electron shell for Windows and macOS.
- `tests/` every chamber is solved by the breadth-first solver.
