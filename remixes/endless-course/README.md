# The Endless Course

Open `index.html` directly in Chrome. Everything needed to play is in that file.

Tap or drag to aim, then press **Putt**. Bounce off a pier or the outer rail at least once before reaching the cup. You get up to four bounces per shot. The dotted guide shows your first bounce. **Show hint** lines up a winning shot.

Use **←** and **→** to turn one degree, or hold **Shift** for five. With the green focused, press **Space** to putt, **H** for a hint or **R** to restart. Use the arrows beside the hole name to switch holes.

## Add a hole

Edit the `holes` list near the top of `index.html`. Try adding this line before the closing bracket and reload the page.

```js
{ name: 'Coral Cut', aim: 45, map: 'sunset.e9.e3.d6.e6.f6' },
```

- Set the lighting to `day`, `sunset` or `night`. The next two cells are the tee and cup. The remaining cells are wooden piers.
- Columns run from A to I, left to right. Rows run from 1 to 11, top to bottom. Use distinct cells, separate the tee and cup by at least three grid units, and add up to 24 piers.
- Choose a starting angle from 0 to 359 degrees clockwise from straight up. Leave room for a bank shot.

**Copy design link** copies a private OpenToken preview link. It carries only the lighting and layout. Anyone you share it with can preview that design. Playing and copying work offline. Opening the preview requires a connection. Nothing is automatically published and no account is needed.

## Check your changes

From this directory, run `node test.mjs` with Node 20 or newer to check every hole and preview link. No installation is needed. To try a local server, run `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000/).

Try a miss, a hint and a restart. Check the controls on a phone-sized screen. If you change the physics, the OpenToken preview will still use its standard rules.
