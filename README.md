# Tiny Golf

One hole of mini golf. Drag back anywhere and let go to shoot, and bank it off the walls to get round the corners. Sink it and a new hole grows from the spot where your ball dropped. Par is worth a point and every stroke under par is worth one more, but go over par and your score goes back to zero. How high can you get it?

## Changing it

- `course.js` has the holes and how the ball rolls. It never touches the page, so it also runs in Node.
- `game.js` has the aiming, scoring, drawing and sound.
- `style.css` has the look. The colors of each hole are in `LOOKS` at the top of `game.js`.
