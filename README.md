# APA — Border Dash (Temple Run-Style 3D Endless Runner)

**APA** (*পালাবি কোথায়?*) is a browser-based 3D endless runner game inspired by *Temple Run*, playable on both **mobile (touch swipe & optional on-screen buttons)** and **computer (keyboard)**.

## Features
- **Stylized 3D Runner Character**: Dressed in a traditional Jamdanee saree with an animated flowing pallu (anchal), tied-back hair bun, and dark-rimmed spectacles.
- **Bangladesh–India Border Scenery**: Barbed-wire border fences, floodlights, watchtowers, `BD ⇄ IND` / `ZERO LINE` checkpoints, bamboo/wood river bridges, Bengal paddy fields, palm trees, and a twilight border panorama.
- **Temple Run Mechanics**: 3-lane dodging, jumping, sliding, 90° turns & T-junctions, coin combos, stumble/chaser pursuit, and 3 power-ups (**Coin Magnet**, **Saree Shield**, **Turbo Sprint**).
- **Procedural Sound & Music**: Built-in Web Audio API dholak/tabla-inspired chase rhythm and crisp sound effects (works offline with no external audio files).

## Controls
- **Mobile**:
  - Swipe **Left / Right**: Switch lanes or turn at intersections
  - Swipe **Up**: Jump
  - Swipe **Down**: Slide (or fast-drop while airborne)
  - Optional **Touch Buttons** toggle available on the start screen
- **Computer**:
  - `A` / `D` or `←` / `→`: Switch lanes or turn at intersections
  - `W` / `↑` / `Space`: Jump
  - `S` / `↓`: Slide
  - `P` / `Esc`: Pause

## Run Locally
```bash
npm install
npm run dev
```
The dev server binds to `--host` so you can also open the Network URL on your phone over Wi-Fi.

## Deploy to GitHub Pages
1. Push this repository to GitHub on branch `main` (or `master`).
2. In your GitHub repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) will automatically build and deploy `dist/` to GitHub Pages.
