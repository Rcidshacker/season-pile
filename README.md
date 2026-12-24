<div align="center">

# Season Pile

**A text box that snows. Roll the snow up, build a snowman on it, then throw something at his head.**

<a href="https://rcidshacker.github.io/season-pile/"><img src="docs/media/demo.webp" width="800" alt="A snowman is rolled, stacked and smashed on top of a text box, then a petal bunny, a sandcastle and a leaf hedgehog get hit, and a typed message folds into a paper boat"></a>

### [▶ Play it now](https://rcidshacker.github.io/season-pile/)

No install, no sign-up. It runs in your browser.

</div>

## What is this?

It is a page with one ordinary text box, and weather. Snow, petals, sand, rain or leaves fall from the sky and **pile up on the box**. Then you get to play with the pile: roll it, stack it, throw it, wreck it. It refills by itself, so nothing you break stays broken.

It has no score and no goal. It is the thing you open for ten seconds and close ten minutes later.

## Pick your weather

Each picture opens that season.

| [Winter](https://rcidshacker.github.io/season-pile/#winter) | [Spring](https://rcidshacker.github.io/season-pile/#spring) | [Summer](https://rcidshacker.github.io/season-pile/#summer) | [Monsoon](https://rcidshacker.github.io/season-pile/#monsoon) | [Autumn](https://rcidshacker.github.io/season-pile/#autumn) |
|:---:|:---:|:---:|:---:|:---:|
| [![Snowman](docs/media/winter.jpg)](https://rcidshacker.github.io/season-pile/#winter) | [![Petal bunny](docs/media/spring.jpg)](https://rcidshacker.github.io/season-pile/#spring) | [![Sandcastle](docs/media/summer.jpg)](https://rcidshacker.github.io/season-pile/#summer) | [![Paper boats](docs/media/monsoon.jpg)](https://rcidshacker.github.io/season-pile/#monsoon) | [![Leaf hedgehog](docs/media/autumn.jpg)](https://rcidshacker.github.io/season-pile/#autumn) |
| Build a **snowman** | Build a **bunny** | Build a **sandcastle** | Stack **paper boats** | Build a **hedgehog** |
| Breaks into chunks and powder | Bursts into a petal cloud that hangs in the air | Heavy. Slumps into a mound | Ram a boat and it capsizes | Bouncy. Leaves go everywhere |

## Your first minute

1. **Drag along the pile.** A ball forms and grows as it rolls.
2. **Make a second one and drop it gently on the first.** It grows a face.
3. **Add a third.** Now it has a hat.
4. **Roll one more, and throw it.** Hard.
5. **Type something and press Enter.** Your words jump out of the box and land on the pile. In monsoon they fold into a paper boat.

<details>
<summary><b>Things most people miss</b></summary>

<br>

- Click a figure. It hops and smiles.
- Drag a figure by its base to carry the whole thing. Pull too hard and it falls apart.
- Push one slowly and it slides. Knock it and it topples. Hit it fast and it is gone.
- Swipe fast straight through a figure.
- Catch a ball in mid-air.
- Wave quickly over petals or leaves, without clicking. A few lift off.
- Watch the frog in monsoon. It rides the boats.
- Press `1` to `5` outside the text box to change season.
- Turn the sound on, top right.
- Close the tab and come back. Your pile is still there.

</details>

## Under the snow

- **Plain HTML, CSS and JavaScript.** No framework, no build step, no dependencies.
- **Everything is drawn and synthesised in code.** The page loads no image files and no audio files.
- **Nothing vanishes.** A ball takes exactly what the pile loses, and a smash gives it all back. The tests check it.
- **Every season has its own physics.** Weight, drag, bounce and the way it breaks are settings, not new artwork on the same snow.
- **Built to be smooth.** Physics runs at a fixed 120 steps a second and drawing blends between them. In a 1920×1080 test on the development PC, 95% of frames took under 8 ms.
- **Respects reduced motion**, and the text box stays a real text box.

<details>
<summary><b>Run it or change it</b></summary>

<br>

```
git clone https://github.com/Rcidshacker/season-pile.git
```

Open `index.html`. That is the whole setup.

| File | What is in it |
|---|---|
| `seasons.js` | Each season's colours, figures and feel. Start here |
| `sim.js` | Piles, balls, water and boats. No drawing |
| `main.js` | Input, saving and drawing |
| `scenery.js` | The landscapes |
| `surface.js` | Textures, wear, reflections, shadows and window rooms for the landscapes |
| `sound.js` | Every sound, made from noise and tones |
| `test.js` | Run with `node test.js` |

For a quick experiment, find `feel` under Winter in `seasons.js`, add `gravity: 0.2`, and reload. Add `?fps` to the address to see frame times.

The full design is in [docs](docs/superpowers/specs/2026-12-24-season-pile-design.md), and the first version is [still playable](https://rcidshacker.github.io/season-pile/v1/).

</details>

---

<div align="center">

Inspired by the snow on the Claude desktop app's home screen. Not affiliated with Anthropic.

**[Go smash a snowman](https://rcidshacker.github.io/season-pile/)**

</div>
