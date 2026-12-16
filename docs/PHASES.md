# Phases

Each phase is one session and can go to a different agent. Start it with: "Read AGENTS.md and do phase N in docs/PHASES.md".

| Phase | What | Needs from the owner | Done when |
|---|---|---|---|
| 1. Setup | Room, walking person, bird's-eye camera, placeholder work, zones | - | done 2026-12-15 |
| 2. Look | Room shape, materials, light, colours, the real work on the wall | Photos in `design/refs/`, the STL, GLB or image | The owner picks one of 2-3 versions shown as screenshots |
| 3. Person | Replace the mannequin with a man with hair and clothes | A pick from the character options in `docs/DESIGN.md` | He walks, stops and steps up as smoothly as the mannequin |
| 4a. Sound engine | Wirescape in the browser, patches play, every knob can be set (`docs/SOUND.md`) | - | done 2026-12-15 |
| 4b. Sound mapping | Decide what the visitor's position changes: `src/sound/map.js` | The patches, and what should change where | Patches change by zone and distance with no clicks |
| 5. Publish | Put it online, test on a weak laptop and a phone | A yes to publish, and which address | A stranger can open the link and hear it |

Phases 2, 3 and 4b touch different files and can run at the same time in separate git worktrees.
Phase 2 comes before any detailed modelling: agree the look with simple shapes first.
