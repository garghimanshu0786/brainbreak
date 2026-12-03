# Brainbreak

Brain games for a short break: a daily 3-game workout built on classic memory and attention tests, six daily logic and word puzzles, and challenge links to play the same round against friends.

**Play:** https://garghimanshu0786.github.io/brainbreak/

| Training (timed, adaptive) | Daily puzzles (one answer, no guessing) |
|---|---|
| Switchyard · Afterimage · Echo · Ink · Flock · Sprint | Crowns · Halves · Thread · Meander · Sixes · Quilt |

- Plain HTML, CSS and ES modules. No build step, no dependencies, no tracking. Scores stay in the browser.
- Puzzles are generated from a seed and verified to have exactly one answer (`tests/`).
- Design and game research: [RESEARCH.md](RESEARCH.md).

## Run locally

```sh
npm run serve   # http://localhost:5173
npm test        # puzzle generators and challenge links
```

## Publish

Push to `main`. GitHub Pages serves the repository root. Run `./scripts/package.sh` first to stamp `version.json`, so open tabs pick up the new release.
