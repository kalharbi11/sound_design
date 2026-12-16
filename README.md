# Wirescape Gallery

A small gallery in the browser: you walk around a foggy hall in first person, with three rooms of sound works to open and
play. The hall plays a patch made in Wirescape.

**Online: https://kalharbi11.github.io/sound_design/** (every push to `main` publishes, in a minute or two)

On the owner's PC, double-click **Wirescape Gallery** on the Desktop (`launcher/`; it runs this folder as it is now,
and closing the window stops it). In a terminal:

    npm install
    npm run dev        # http://localhost:5173, add ?debug for distance, zone and fps
    npm run build      # the finished site, in dist/

- What is in each room, and how to add or change a work: [docs/ROOMS.md](docs/ROOMS.md)
- What has been done and what is left: [docs/PLAN.md](docs/PLAN.md); older phases: [docs/PHASES.md](docs/PHASES.md)
- Changing how it looks: [docs/DESIGN.md](docs/DESIGN.md)
- The sound, its patches and knobs: [docs/SOUND.md](docs/SOUND.md); where the visitor is: [docs/SOUND-HOOK.md](docs/SOUND-HOOK.md)
- Putting it online: [docs/PUBLISH.md](docs/PUBLISH.md)
- Where the models and code come from: [CREDITS.md](CREDITS.md)
