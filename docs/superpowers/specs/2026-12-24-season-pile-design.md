# Season Pile: design

Status: approved and built, 2026-12-24. Extended the same day with landscapes, words, wind, memory and sound. The first version is kept, playable, in `v1/`.

## Intent

A web page like the winter screen in the reference recording, for all five seasons: material falls, piles on an input box and on the page floor, and you play with it. It must feel smooth, fast, animated and interactive.

## Goals

- Five seasons, each with its own material, colours, character and motion.
- The same hand movements work in every season.
- Every action answers on the next frame and has visible motion.
- The input box stays a real, usable text box.

Not included: accounts, sharing, a phone app.

It fails if it stutters, if a season looks like recoloured snow, or if playing with the pile blocks typing. The art and headings are our own, with no Claude logo and no "Let it snow" screen.

## Seasons

| Season | Falls | Pile behaviour | Clump | Two stacked | Third on top (face moves up to it) |
|---|---|---|---|---|---|
| Winter | Snowflakes | Holds steep shapes | Round snowball | Snowman: face, arms, scarf | Hat |
| Spring | Blossom petals | Light, puffs up, drifts | Soft petal ball | Bunny: ears, face | Flower crown |
| Summer | Sand grains | Slides into gentle dunes | Bucket-shaped block | Sandcastle tower with flag | Turret |
| Autumn | Leaves | Loose, scatters easily | Leaf ball | Sitting hedgehog: nose, eyes, spines | Apple |

### How each material feels

The same movements work everywhere, but the answer differs (`feel` in `seasons.js`):

| Season | Falls and rolls | Breaks |
|---|---|---|
| Winter | Medium weight, rolls well | Into chunks and powder |
| Spring | Floats down slowly | Easily, into a petal cloud that drifts for seconds |
| Summer | Heavy, stops where it lands | Slumps into a mound |
| Autumn | Light, bounces along | Bursts wide, leaves flutter down |

### Monsoon (added after the first build)

Rain falls as slanted streaks and pools into a level puddle on the box and on the floor. A paper boat starts in each, floats, tilts with the waves, and can be dragged or thrown. Dragging through water makes waves, a fast swipe throws a splash, and the box drips over its two edges to the floor. Boats stack up to three high, bump each other apart, and capsize when rammed hard. If the box has no boat for four seconds, a new one is folded. Monsoon has no clumps. No lightning. A frog lives on a lily pad and hops between boats.

Water reuses the column array, with a flow between neighbouring columns. Water volume is conserved by the engine; the page drains the floor above its limit, because the box never stops dripping.

## Interaction

| Action | Result |
|---|---|
| Open the page | A full pile is already there, so you can play at once |
| Press on a pile and drag | A clump forms and grows, clearing material along its path |
| Drag with the pointer below the surface | The clump rolls along the top |
| Drag above the surface | The clump lifts |
| Release slowly over a clump | It stacks |
| Release while moving | It flies with that speed |
| Hit anything fast, by throw, by a held clump or against the window side | Smash: pieces spray out in the direction of the hit and land back in the pile. The clump in your hand survives |
| Push a figure slowly / knock it firmly | It slides along whole / it topples without breaking |
| Swipe fast through a figure | It breaks |
| Press on a flying clump | You catch it |
| Swipe quickly through a pile, starting outside it | Material scatters |
| Type in the box | Small puffs shake off the pile on the box |
| Press Enter | The letters jump out of the box, land centred on the pile as one readable row, and fade after 16 seconds. Text beyond one row stays in the box for the next Enter, a new message clears the last one, and Ctrl+Z brings the text back. In monsoon the message folds into a paper boat that carries its first words |
| Click a figure | It hops and smiles |
| Drag a figure | The whole stack comes along; a hard pull or a throw breaks it |
| Wave quickly over petals or leaves | A few lift off |
| Press 1 to 5 outside the text box | Picks a season |
| Pick a season | The old material blows away and the new season arrives already piled |

Winter is the opening season on a first visit; later visits open where you left off. An address ending in `#spring` (or any season) opens that one. A row of five buttons switches season. Touch works the same as the mouse.

Seen in the recording: clumps that grow as they are dragged, rolling and lifting, stacking into a figure with face and scarf, smashing back into a mound, snow slowly refilling. The last four rows of the table (swipe, typing, Enter, season switch) are additions. Why the large ball collapsed at about 0:30 was not clear; this design treats it as a smash.

## Motion

- Falling pieces sway in a light wind, with near and far layers moving at different speeds.
- Clumps squash on landing and wobble when stacked.
- A finished character pops in its face and accessories one after another, then blinks now and then.
- Smashes throw pieces in arcs with spin.
- With `prefers-reduced-motion`: fewer falling pieces, no wobble or wind gusts, shorter bursts.

## Approaches

| Approach | For | Against |
|---|---|---|
| **One canvas engine with per-season settings (picked)** | One thing to make smooth; full control of cost | Leaves and petals need their own drawing to avoid looking like snow |
| Physics library (Matter.js) | Good tumbling | Thousands of grains are too slow; piles still need custom code |
| Four separate pages | Each fully its own | About four times the code to tune |

Drawing uses Canvas 2D. WebGL would allow far more particles, but a few thousand small pre-drawn images do not need it and it would add much more code.

## How it works

**Files:** `index.html` (page, styles, textarea, season buttons), `sim.js` (pile and physics, no drawing), `art.js` (drawing helpers), `scenery.js` (landscapes), `seasons.js` (settings, materials, figures), `sound.js`, `main.js` (input, memory and drawing), `test.js`.

**Landscapes.** Each season has a far and a near layer on canvases behind the page, painted once per window size and crossfaded with CSS. They shift slightly with the pointer. The other seasons are painted in the first seconds while the page is idle, so later switches cost almost nothing; a switch before that paints its scene on the spot. Small life (smoke, butterflies, gulls, lamp, geese) is drawn each frame.

**Light.** Every scene has one key light: the sun, the moon, or in monsoon a break in the clouds. Clumps are shaded and rimmed from its real position on screen (`sun` in `seasons.js`), and their shadow falls away from it along the pile. Sandcastles and boats have their lit side painted in. The landscape gets deeper and quieter with distance from the light (`fall` in `scenery.js`), so the figure and the pile carry the loudest colour.

**Memory.** Piles, figures and boats of every season are saved in the browser's local storage when the page is hidden or closed. A damaged save is ignored.

**Sound.** Off until the button is pressed. Everything is made from filtered noise and short tones; there are no audio files.

**Piles.** The box top and the page floor each hold a height map: an array with one height per narrow column. Where a slope is steeper than the season allows, material slides to the neighbouring column. Steepness and slide speed are season settings.

**Conservation.** A clump takes exactly what the pile loses. A smash gives it all back. Only falling material adds more, up to the season's depth. The emptier the spot, the more each piece adds, so a swept box is mostly full again in about a minute.

**Loose pieces.** Leaves and petals are individual images resting on the height map. When disturbed they lift off, tumble and settle again. All pieces come from a fixed-size pool with a hard limit.

**Clumps.** Circles (blocks in summer) with gravity, resting on piles or on each other, at most three high. Impact speed decides between stack and smash. A clump has a maximum size that depends on the window, bounces off the window sides unless it hits them hard, and falls to the floor if it leaves the box. A click on a loose clump does nothing to the pile. On resize, pile heights are stretched to the new width.

**Input box.** A real `<textarea>` under a canvas that ignores the pointer. The page listens on the window and takes a drag only when it starts on a pile or clump; a swipe that starts outside never takes focus or selects text.

**Smoothness.**

- Physics runs at a fixed step; drawing blends between steps, so it is even on 60 Hz and 144 Hz screens.
- Long gaps are capped and the page pauses when hidden.
- All art is drawn once to off-screen images, then stamped.
- No canvas blur shadows, no new objects each frame, no page-layout reads while animating.
- Pixel density is capped at 2.
- Fast drags fill every column between two pointer positions, so quick moves leave no gaps.

**Heading.** It fades back while a figure or boat stands in front of it. After the first stack, the hint in the box suggests throwing something at it.

## Performance targets

Measured at 1920x1080 on this PC, full pile, with the page visible:

- 95% of frames under 16.7 ms, including during a smash.
- Physics plus drawing under 6 ms in a typical frame.
- No frame over 33 ms during a season switch.

Adding `?fps` to the address shows frame time on screen.

## Checks

- `node test.js`: material stays equal through gather, slide and smash; no height goes negative. Also: materials differ, contact between clumps, boat stacking and capsizing, words, and damaged saves.
- In the browser: each row of the interaction table in each season, typing while piles exist, window resize, and the targets above.

## Build order

1. Engine and winter.
2. Autumn, which tests the loose pieces early, the riskiest part.
3. Summer and spring.

Each step is playable and checked against the targets before the next.

## Left to the builder

Exact colours, sizes, slide and gravity values, character drawings, headings.
