# Tower Floor Rescue

![Concept art: A battered man in a vest sprints across a skyscraper roof at night as a helicopter and gunmen close in.](docs/concept-art.svg)

Clear a captured tower floor by floor in top-down twin-stick action: fists, extinguisher or gun.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://tower-floor-rescue.vercel.app

![tower-floor-rescue Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, fx.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["begin, layer, paintLobby, paintCorridor"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Three.js"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features

- **Three lone-hero weapons** — fists (unlimited, short range),
  fire extinguisher (mid-range crowd control), and pistol (high
damage, 24 rounds that do not refill).
- **Three enemy archetypes** — thugs, heavies, and terrorists with
  distinct health, speed, damage, and score values.
- **Twin-stick controls** — WASD movement with independent mouse aim,
  the standard readable scheme for top-down action.

## How to Play / Controls

- **WASD or arrow keys** — move Mercer
- **Mouse** — aim (faint aim line shows your line of fire)
- **SPACE or left mouse button** — fire the current weapon
- **Q / E** — cycle weapons: fists → extinguisher → pistol
- **ENTER** — start from the title screen, restart after win/lose

The pistol's ammo is finite across the entire run — 24 rounds total.
Fists never run dry but demand close range; the extinguisher sits in
the middle. Killing hostiles scores points shown in the HUD alongside
the remaining-hostile count.

## Getting Started

No build step, no dependencies. Serve the folder with any static file
server — or simply open `game/index.html` in a modern browser — and
press ENTER. The simulation core is DOM-free, so the entire game can
also be exercised headlessly with `node game/tests/smoke.js`.

## Game Content

Each level fields six hostiles drawn from the level's type pool.
Thugs are fast, fragile swarmers; heavies are slow tanks that hold
distance and fire heavier shots; terrorists balance both. Level 1
teaches the loop in an open lobby, Level 2 tightens the corridor with
heavier resistance, and Level 3's roof combines heavies and terrorists
in the hardest mix. Score persists across levels; a full three-level
clear ends in MISSION COMPLETE.

## Project Structure

```
game/
  index.html        — canvas shell
  js/data.js        — levels, weapons, enemy stats (the spec)
  js/sim.js         — headless simulation: movement, AI, combat, exits
  js/render.js      — top-down renderer, HUD, banners
  js/game.js        — input, menus, aim handling
  tests/smoke.js    — 14-check headless test suite
wiki/               — design documentation pages
docs/               — build plan, known issues, playtest notes
```

## Roadmap / Known Issues

Possible future work includes directional weapon sprites, enemy flanking behaviour, destructible cover, and a proper "barefoot" melee animation for fists.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
