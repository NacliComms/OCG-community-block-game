# Build the Blocks to a Stronger Community

A 30-second browser game built with plain **HTML, CSS, and JavaScript** — no
frameworks, no build step, no external libraries. Sound effects are
synthesized in-browser with the Web Audio API, so there are no audio files
either.

Move the player left/right, catch the positive community-value blocks
(+1 each), and dodge the negative ones (−1 each) before the clock runs out.

## How to run it

Just open **`index.html`** in a browser (double-click it, or drag it into a
browser tab). Everything is self-contained — no server, no `npm install`,
no internet connection required.

It works fully offline from the `file://` protocol, and has been tested at
desktop, iPad landscape, iPad portrait, and mobile phone screen sizes.

## Folder contents

```
index.html     Page structure: start screen, game screen, end screen
style.css      All styling, layout, responsive breakpoints, animations
script.js      Game engine: input, physics, spawning, collisions,
               particles, floating score text, screen shake, synthesized
               sound effects, timer, scoring
assets/
  player.png        The player character sprite (used exactly as supplied)
  gallery_logo.png  "Our Community Gallery" logo, shown on the start screen
README.md      This file
```

## Controls

- **Desktop:** ← / → arrow keys (A/D also work)
- **Mobile / iPad:** the two large round buttons at the bottom of the
  game screen (touch or click both work)

## How the game works (quick tour of `script.js`)

- **Config block at the top** — durations, speeds, sizes, word lists, and
  color palettes are all defined as named constants near the top of the
  file, so tuning the game (e.g. round length, fall speed, max blocks on
  screen) is a one-line change.
- **Falling blocks** spawn with a random word (weighted ~55% positive /
  45% negative), a random color from a themed palette, and a constant fall
  speed — the speed never ramps up over the course of the round, and at
  most 5 blocks are ever on screen at once.
- **Text auto-fit**: each block measures its own word with the canvas
  text API and shrinks the font (and wraps two-word phrases onto two
  lines) until it fits neatly inside the block, so nothing is ever
  clipped, no matter how long the word is.
- **Collisions** are simple axis-aligned bounding-box checks between the
  falling block and a slightly-inset hitbox on the player sprite.
- **Feedback**: catching a positive block triggers a colorful particle
  burst, a floating "+1", and a bright synthesized pop sound. Catching a
  negative block triggers a red particle burst, a floating "−1", a lower
  synthesized buzz, and a brief screen shake.
- **Player animation**: the sprite bounces gently (a sine wave applied to
  its vertical position and a tiny squash/stretch) while moving, and
  mirrors horizontally to face its direction of travel. This is done
  purely with canvas transforms (`ctx.scale`, `ctx.translate`) — the
  original PNG pixels are never redrawn, cropped, or recolored.
- **Loop**: a single `requestAnimationFrame` loop drives updates and
  rendering together, using delta-time so motion stays smooth and
  consistent regardless of frame rate.

## Replacing the player PNG later

The player sprite is loaded from one line near the top of `script.js`:

```js
const playerImg = new Image();
playerImg.src = 'assets/player.png';
```

To swap in a new character:

1. Drop your new image into the `assets` folder and name it `player.png`
   (or update the `src` path above to point to a different filename).
2. Keep it as a **transparent-background PNG** in a **portrait
   orientation** (taller than it is wide), ideally facing to the right —
   the game mirrors it automatically when the player moves left, so a
   single right-facing pose covers both directions.
3. That's it — no other code changes are required. The game reads the
   image's natural width/height ratio and scales it responsively, so
   different source resolutions are handled automatically. If your new
   art has a very different aspect ratio (e.g. much wider than tall),
   you may want to adjust the `PLAYER_ASPECT` constant near the top of
   `script.js` (currently set to the shipped sprite's own ratio,
   `1414 / 2000`) so it doesn't look stretched.

The logo works the same way — it's a plain `<img>` tag in `index.html`
pointing at `assets/gallery_logo.png`; replace that file (same filename)
to swap the logo, or update the `src` attribute to point elsewhere.

## Customizing gameplay

A few knobs worth knowing about, all near the top of `script.js`:

| Constant | What it controls |
|---|---|
| `GAME_DURATION` | Round length in seconds (currently 30) |
| `MAX_BLOCKS` | Max blocks allowed on screen at once (currently 5) |
| `SPAWN_MIN_MS` / `SPAWN_MAX_MS` | Random delay range between spawns |
| `POSITIVE_WORDS` / `NEGATIVE_WORDS` | The word lists blocks are drawn from |
| `POSITIVE_COLORS` / `NEGATIVE_COLORS` | The block color palettes |

## Browser support

Built and tested against modern evergreen browsers (Chrome, Safari,
Edge, Firefox) on desktop and tablet/mobile. Uses only standard Canvas 2D,
Web Audio, and DOM APIs — no vendor-specific or experimental features.
