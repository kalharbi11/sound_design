# Putting it online

`npm run build` makes plain files in `dist/`. The visitor's computer does the 3D and the sound; the server only sends files.

## Where it stands (2026-12-16)
The repository is https://github.com/kalharbi11/sound_design (public, empty). The owner has approved, for that repository: pushing
everything, adding and changing files, and turning on GitHub Pages. From then on the work happens directly in that repository,
and every push to `main` publishes. The address will be https://kalharbi11.github.io/sound_design/.

khalid-pc is signed in to GitHub (`gh`) since 2026-12-16, approved by the owner for pushing to `sound_design` and `wirescape-lab`.

## Steps
1. Push `main` from `C:\Users\khalid\wirescape-gallery`, with the owner's email replaced in every commit (see below).
2. In the repository, Settings > Pages > Source: "GitHub Actions". The workflow `.github/workflows/pages.yml` then builds and
   publishes on every push to `main`; it can also be started by hand under Actions.
3. Open the published address and walk through it: sound starts at Enter, each panel opens, plays and closes, no errors in the
   console, and once on a phone. Panels that open pages of this site need `works/<id>/` to load under the sub-folder address.
4. Update `AGENTS.md` (work in the repository, pushing is allowed there), `README.md` (the address) and `docs/PLAN.md`.

## Settled with the owner
- **Engine source.** `public/sound/wirescape.wasm` is GPL-3.0-only. Its source is public on the branch `gallery-engine` of
  `kalharbi11/wirescape-lab` (linked from `CREDITS.md`). If the wasm is rebuilt, publish the matching source there too.
- **Email address.** Commits use `200653389+kalharbi11@users.noreply.github.com`, never the owner's personal address.

## Facts
GitHub Pages limits (checked 2026-12-15): 1 GB site, about 100 GB of traffic a month, not for running an online business.
**https is required**: browsers only allow AudioWorklet, which all the sound uses, on https or localhost. `.wasm` must be sent as
`application/wasm` (GitHub Pages does).

**Own server instead (Vultr, 1 GB).** Build here and copy `dist/` to it. With Caddy, which gets the https certificate by itself:

    gallery.example.com {
        root * /var/www/gallery
        encode zstd gzip
        file_server
    }
