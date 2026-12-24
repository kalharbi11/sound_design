# For agents working here

Read `docs/PLAN.md` first, then the document for your part (`docs/PHASES.md` has the older phases). Then:

| Area | Files | Who changes it |
|---|---|---|
| Looks | `src/plan.js` (all the numbers), `src/shader.js` (light and haze), `src/space.js`, `src/ground.js`, `src/overhead.js`, `src/growth.js`, `src/corner.js`, `src/screens.js`, `src/design.js`, `src/room.js`, `src/exhibit.js`, `public/`, `design/` (`docs/DESIGN.md`, `docs/OVERGROWN.md`) | design session |
| Sound | `src/sound/`, `public/sound/`, one or two imports in `src/main.js` (`docs/SOUND.md`) | sound session |
| Rooms and their pages | `src/works.js`, `src/panels.js`, `src/viewer.js`, `public/works/` (`docs/ROOMS.md`) | design session |
| Person and camera | `src/person.js`, `src/look-around.js`, `src/main.js` | only when the phase asks for it |
| Distance and zones | `src/zones.js` | agree first: the sound depends on it (`docs/SOUND-HOOK.md`) |

- Work on a branch or git worktree, not straight on `main`. Keep changes small.
- It must run on laptops with weak graphics: no post-processing, one shadow-casting light, under ~100 draw calls
  (`?debug` shows them), and under ~10 MB to download in total.
- Every model, texture or font added goes in `CREDITS.md` with its link and licence. If the licence is unclear, don't add it.
- Pictures from fixed places: `tools/shots.mjs`. Check a change by walking to the far left corner (all three zones) and into all four walls with `?debug`, and once at phone size.
- The repository is https://github.com/kalharbi11/sound_design, and the owner wants edits made there (2026-12-16). Every push to
  its `main` publishes the site, so build and check first. Changing any other repository or server needs the owner to ask.
- The repository is public: commit with the GitHub private address (`docs/PUBLISH.md`), and no personal details in files.
- The Wirescape engine lives in `C:\Users\khalid\wirescape-workshop`; don't change it from here.
