# Penumra

A puzzle game where the rules are made of light. Each word is a stencil you push around; a lamp shining
through it throws that word across the floor, and a rule only exists where its light lands.

The design is in [docs/Penumra Design Document.pdf](docs/Penumra%20Design%20Document.pdf).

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
