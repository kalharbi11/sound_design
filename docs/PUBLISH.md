# Putting it online

`npm run build` makes plain files in `dist/`. The visitor's computer does the 3D and the sound; the server only sends files.

## Where it stands (2026-12-16)
The repository is https://github.com/kalharbi11/sound_design (public, empty). The owner has approved, for that repository: pushing
everything, adding and changing files, and turning on GitHub Pages. From then on the work happens directly in that repository,
and every push to `main` publishes. The address will be https://kalharbi11.github.io/sound_design/.

Waiting for a GitHub sign-in on khalid-pc: a test push was refused because git has no login there. Being signed in to GitHub in
the browser doesn't cover git. Ask the owner; don't look for saved logins.

## Steps
1. Push `main` from `C:\Users\khalid\wirescape-gallery` to the repository, once the owner has approved a sign-in (`gh auth login`).
2. In the repository, Settings > Pages > Source: "GitHub Actions". The workflow `.github/workflows/pages.yml` then builds and
   publishes on every push to `main`; it can also be started by hand under Actions.
3. Open the published address and walk through it: sound starts at Enter, each panel opens, plays and closes, no errors in the
   console, and once on a phone. Panels that open pages of this site need `works/<id>/` to load under the sub-folder address.
4. Update `AGENTS.md` (work in the repository, pushing is allowed there), `README.md` (the address) and `docs/PLAN.md`.

## To settle before it is public
- **Engine source.** The sound engine, `public/sound/wirescape.wasm`, is GPL-3.0-only, so the site should offer the source it was
  built from. Compared file by file on 2026-12-16: `engine`, `sdk`, `targets` and `modules` at workshop commit `1ad4b63` are the same
  as in the public https://github.com/kalharbi11/wirescape-lab at `8f36ef4`, except for two of the owner's own modules that are
  not public yet, `modules/ember` and `modules/glue`. The C minor patch uses Ember. Publishing those two folders settles it; the owner decides.
- **Email address.** Every commit carries the owner's personal email. It is already public in the commits of `kalharbi11/wirescape`,
  so this adds nothing new; the newer `wirescape-lab` uses GitHub's private address.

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
