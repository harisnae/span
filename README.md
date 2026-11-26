<div align="center">

# SPAN

A linear algebra engine — an educational game where you are the processor.

Live demo: https://harisnae.github.io/span/

</div>

---

## About

SPAN is a browser-based educational game that teaches linear algebra by making
you do it. The game never computes anything — every number that appears on
screen was either given or typed by you. The machine only verifies.

Seven districts of a broken machine world need math to run again. Vectors are
drones on a dock, matrices are factory panels, systems are power rails. You
solve; the world resolves.

Built with vanilla JavaScript, HTML, and CSS on Canvas 2D. No frameworks,
no dependencies, no build step.

---

## Features

- Seven worlds covering the full linear algebra curriculum, from vector
  arithmetic to singular value decomposition
- Four difficulty depths per world, all unlocked from the start — play
  whatever interests you
- Around sixty exercise families with seeded generators, producing
  effectively infinite exercises that never repeat within or across sessions
- Exact rational arithmetic — answers are checked symbolically, so
  `3/4` and `0.75` are the same number
- Property-based validation — any mathematically correct answer is accepted,
  including any valid eigenvector, any null-space vector, any legal row
  operation order, and any balanced set of coefficients
- Ghost-diff feedback — wrong answers are drawn next to the truth, so errors
  are visible in space rather than flagged in red text
- Resolution animations that visualize the mathematics itself: tip-to-tail
  walks, row tiles subtracting column by column, unit squares morphing into
  parallelograms, grids warping around invariant eigen-directions
- Mobile-first design with a thumb-zone keypad, fraction entry, and
  portrait and landscape layouts
- Progress, stars, and seen-exercise history persist locally in your browser

---

## The Seven Worlds

| World | Topic | Signature mechanic |
|---|---|---|
| Vector Dock | Vectors and linear combinations | Tip-to-tail drone walks to beacons |
| The Eliminator | Systems and row reduction | Free-form row operations, typed by hand |
| Assembly Line | Matrices and operations | Unit-square morphs, determinant as area |
| Gatekeeper | Vector spaces and subspaces | Subspace probes and blind-spot null spaces |
| Hologram Lab | Linear transformations | Predict-then-morph vertex animations |
| Shadow Cast | Orthogonality and projections | Shadow casting, Gram-Schmidt straightening |
| Resonance Core | Eigenvalues and decompositions | Grid warps around fixed eigen-directions |

Each world has four depths — Foundation, Core, Advanced, Mastery — plus a
mixed-level service run for revision.

---

## How to Play

1. Pick any world and depth from the map. Nothing is locked.
2. Read the scene. The problem is the world state, not a question card.
3. Do the math yourself — on paper or in your head.
4. Enter answers with the in-game keypad. Fractions are typed as `3/4`,
   negatives with the minus key.
5. Commit. The math resolves visually: the drone walks, the lines intersect,
   the square collapses, the shadow lands.
6. Wrong answers draw your result as a ghost next to the truth, and the
   correct resolution plays so you can see where you went wrong.

Integrity is machine health — mistakes cost it, streaks restore it, and a
depleted bar triggers a system reboot rather than a game over. Hints come in
a three-tier ladder: concept, formula, first step.

---

## Technical Highlights

- Single full-screen canvas for gameplay; DOM only for meta screens
- Device-pixel-ratio-aware rendering capped for battery life
- Animation loop runs only during active runs
- Isometric projection for three-dimensional scenes, no WebGL
- Backward-constructed exercise generators guarantee clean integer and
  fraction answers, so no calculator is ever needed
- Seen-exercise keys tracked in localStorage enforce the no-repeat guarantee
- Fully static site, deployable on any static host

---

## Project Structure

    span/
    ├── index.html    # shell, meta screens (title, map, results)
    ├── style.css    # responsive dark theme, mobile-first layout
    ├── game.js       # engine, scenes, widgets, exercise families, flow
    ├── LICENSE
    └── README.md

---

## Running Locally

Open `index.html` directly in a browser, or serve the folder:

    python3 -m http.server 8000

then visit `http://localhost:8000`.

---

## Deployment

The site is fully static and deploys to GitHub Pages in a few steps:

1. Push this repository to GitHub.
2. Open Settings, then Pages.
3. Under Source, select the main branch and the root folder.
4. Save. The site goes live at `https://<username>.github.io/span/`.

---

## Roadmap

- Installable offline play via service worker and web app manifest
- Per-concept mastery decay feeding the service-run pool
- Additional worlds: complex vector spaces, numerical methods

---

## Contributing

Issues and pull requests are welcome. Exercise families are data-driven —
new problems can be added without touching the engine.

---

## License

This project is released under the [MIT License](./LICENSE).

---

## Acknowledgments

The code for this repository was generated with 
[GLM-5.3](https://huggingface.co/zai-org/GLM-5.3).
