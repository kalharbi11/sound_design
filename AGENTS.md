# For agents working here

Read `docs/PHASES.md` first and do the one phase you were given. Then:

| Area | Files | Who changes it |
|---|---|---|
| Looks | `src/space.js`, `src/overhead.js`, `src/design.js`, `src/room.js`, `src/exhibit.js`, `public/`, `design/` | design session |
| Sound | `src/sound/`, `public/sound/`, one or two imports in `src/main.js` (`docs/SOUND.md`) | sound session |
| Person and camera | `src/person.js`, `src/look-around.js`, `src/main.js` | only when the phase asks for it |
| Distance and zones | `src/zones.js` | agree first: the sound depends on it (`docs/SOUND-HOOK.md`) |

- Work on a branch or git worktree, not straight on `main`. Keep changes small.
- It must run on laptops with weak graphics: no post-processing, one shadow-casting light, under ~100 draw calls
  (`?debug` shows them), and under ~10 MB to download in total.
- Every model, texture or font added goes in `CREDITS.md` with its link and licence. If the licence is unclear, don't add it.
- Check a change by walking to the work and into all four walls with `?debug`, and once at phone size.
- Don't publish, push or change a server unless the owner asks.
- The Wirescape engine lives in `C:\Users\khalid\wirescape-workshop`; don't change it from here.
