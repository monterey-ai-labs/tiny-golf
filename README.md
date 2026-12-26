# Tiny Golf

One hole of mini golf. Drag back anywhere and let go to shoot, and bank it off the walls to get round the corners. Sink it and a new hole grows from the spot where your ball dropped. Par is worth a point and every stroke under par is worth one more, but go over par and your score goes back to zero. How high can you get it?

## Changing it

- `course.js` has the holes and how the ball rolls. It never touches the page, so it also runs in Node.
- `game.js` has the aiming, scoring, drawing and sound.
- `style.css` has the look. The colors of each hole are in `LOOKS` at the top of `game.js`.

## Play one hole with a friend

Open [the warm-up hole](./index.html?ot=1&seed=5&bounce=82&friction=40&palette=green) and share the URL. Fewest strokes wins. Pull back anywhere and release, or use left and right to aim, up and down to change power, and Space to shoot. Hold Shift for finer aim. Press R to restart.

The seed (1–9999) sets the layout. Bounce (30–150) controls how much speed a wall returns. Above 100%, the first two banks get a boost. Friction (10–100) slows the ball. Try green, ocean, sunset or night for the palette. Challenge scores stay separate from classic mode.

To embed the challenge, open `index.html#ot=1`. After `opentoken:ready`, the parent can send `{ type: 'opentoken:settings', values: { seed: 10, bounce: 118, friction: 25, palette: 'ocean' } }`. A change starts a fresh attempt. Include `restart: true` alongside `values` to replay unchanged settings. Finishing sends `{ type: 'opentoken:score', strokes }` once to the parent.

Run `node --test challenge.test.js` to check the layout and physics.
