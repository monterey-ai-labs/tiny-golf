# Tiny Golf

**[Play Tiny Golf](https://opentoken2.vercel.app/remix/tiny-golf)** · [Try the bank shot on hole 10](https://opentoken2.vercel.app/remix/tiny-golf#seed=10&bounce=118&friction=25&palette=ocean) · [Play the original](https://opentoken2.vercel.app/p/tiny-golf)

Drag back anywhere and let go to shoot. Bank the ball off the walls to get round the corners.

In the original game, a new hole grows from the spot where your ball dropped. Par is worth a point and every stroke under par is worth one more, but go over par and your score goes back to zero. How high can you get it?

## [Play the Endless Course](https://opentoken2.vercel.app/greens)

Play a hole from another designer or add one of your own. Place the tee, flag and piers. Every public layout has a winning bank shot.

[![Miniature golf on the waterfront](https://opentoken2.vercel.app/greens.png)](https://opentoken2.vercel.app/greens)

To change the game offline, open [the remix](remixes/endless-course/) and edit its list of holes. It runs in a single HTML file. The preview link lets you try a layout before deciding whether to publish it.

## Changing it

[![Contribute on OpenToken](https://opentoken2.vercel.app/badge/monterey-ai-labs/tiny-golf.svg)](https://opentoken2.vercel.app/contribute/monterey-ai-labs/tiny-golf)

Try adding a moving gate near the cup. Choose **Build on this** below the game to take your hole settings into Codex or Claude Code. Keep a separate version in `remixes/<name>/index.html` and [test it before opening a pull request](AGENTS.md).

- [`course.js`](course.js) has the holes and how the ball rolls. It never touches the page, so it also runs in Node.
- [`challenge.js`](challenge.js) makes a repeatable hole from the seed and applies your settings.
- [`game.js`](game.js) has the aiming, scoring, drawing and sound.
- [`style.css`](style.css) has the look. The colors of each hole are in `LOOKS` at the top of `game.js`.

## Play one hole with a friend

Open [the warm-up hole](https://opentoken2.vercel.app/remix/tiny-golf#seed=5&bounce=82&friction=40&palette=green), sink your shot and choose **Challenge a friend**. The link includes your score and the exact same hole. Fewest strokes wins.

Pull back anywhere and release, or use left and right to aim, up and down to change power, and Space to shoot. Hold Shift for finer aim. Press R to restart.

The seed (1–9999) sets the layout. Bounce (30–150) controls how much speed a wall returns. Above 100%, the first two banks get a boost. Friction (10–100) slows the ball. Try green, ocean, sunset or night for the palette. Challenge scores stay separate from classic mode.

To embed the challenge, open `index.html#ot=1`. After `opentoken:ready`, the parent can send `{ type: 'opentoken:settings', values: { seed: 10, bounce: 118, friction: 25, palette: 'ocean' } }`. A change starts a fresh attempt. Include `restart: true` alongside `values` to replay unchanged settings. Finishing sends `{ type: 'opentoken:score', strokes }` once to the parent.

Run `node --test challenge.test.js` to check the layout and physics.
