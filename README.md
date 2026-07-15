# 2048 by Dylan 2045 ad

A complete neon cyber-city edition of the classic 2048 puzzle, built as a dependency-free static site.

Play it at: **https://dylan2045ad.github.io/2048-by-dylan-2045-ad/**

## Features

- Full 2048 move and merge rules
- Keyboard controls with arrow keys or WASD
- Swipe gestures and an on-screen direction pad
- Score and local best-score tracking
- One-step undo
- Win, continue, restart, and game-over flows
- Optional synthesized neon sound effects
- Responsive desktop and mobile layouts
- Original cyberpunk megacity background and Dylan header artwork

## Local preview

Serve the folder with any static web server, then open the local URL in a browser. For example:

```powershell
python -m http.server 4173
```

## Validation

```powershell
npm test
npm run check
```

GitHub Actions validates the game engine and publishes the site to GitHub Pages on every push to `main`.
