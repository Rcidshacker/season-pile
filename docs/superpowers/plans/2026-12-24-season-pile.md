# Season Pile Implementation Plan

**Goal:** Four-season pile-up web page.
**Architecture:** `sim.js` is pure (piles, clumps, flying pieces), `seasons.js` holds settings and art, `main.js` handles input and drawing.
**Tech:** Plain JavaScript, Canvas 2D, no dependencies.
**Spec:** `../specs/2026-12-24-season-pile-design.md`

Executed in one session. No commits (not requested, no repository).

## Tasks

1. `test.js` then `sim.js`: `createPile`, `volume`, `deposit`, `take`, `relax`, `createWorld`, `step`, `grab`, `gather`, `release`, `smash`. Check: `node test.js`.
2. `index.html`, `main.js`, winter in `seasons.js`. Check: each interaction in the browser.
3. Autumn, summer, spring in `seasons.js`. Check: each season in the browser.
4. Frame times with `?fps`, window resize, typing.

## Review focus

- Press on the input box text area: typing and focus must still work.
- Very fast drag: no gaps, no lost material.
- Window resize while piles exist: piles stretch, clumps stay on screen.
- Returning to a hidden tab: no physics jump.
- Switching season mid-drag: the drag ends cleanly.
