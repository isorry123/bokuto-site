# playbokuto.com

The page of **Bokuto**, a sword-fighting comedy set in Japan in 1987. A plain website: no build step, nothing to install. GitHub Pages serves the `main` branch, and `CNAME` holds the domain.

| File | What it is |
|---|---|
| `index.html`, `style.css` | The page |
| `street.js` | The 3D street at the top (three.js from a CDN). Every shape is made by the code. None of the game's bought models are in here, because their licences don't allow handing them out |
| `main.js` | The price tag, sounds, film loops. `TRAILER` at the top is empty, and then the page doesn't mention a trailer. A YouTube link or `media/trailer.mp4` switches it on |
| `media/` | Six film loops cut from the trailer's takes, and pictures from the itch.io page |
| `sound/` | 13 short sounds from the game, all from the "Ours" rows of its SOURCES.md |

Look at it here: `python -m http.server 8765` in this folder, then http://localhost:8765.

In the page you swing the way he flies: right sends him right. In the game you pick the side the sword comes from, so there it's the other way round.

## Good to know
- Visits are counted by GoatCounter at https://playbokuto.goatcounter.com, and so are clicks on the buy and demo buttons (`data-goatcounter-click`). Visits on localhost aren't counted.
- `BUY` at the top of `main.js` is the buy button. While its link is empty, nothing shows. With one, a button appears in the menu, on the first screen and next to the demo.
- `media/trailer.mp4` stays out of the repository (`.gitignore`).
- Both demo buttons lead to https://isorry123.itch.io/bokuto, so that page has to be public.
