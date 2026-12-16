# Putting it online

`npm run build` makes plain files in `dist/`. The visitor's computer does the 3D and the sound; the server only sends files.

## Where it stands (2026-12-16)
Waiting for the owner to create a new GitHub repository (account `kalharbi11`) and send its link. The owner has approved, for
that repository: pushing everything, adding and changing files, and turning on GitHub Pages. From then on the work happens
directly in that repository, and every push to `main` publishes.

## Steps
1. Push `main` from `C:\Users\khalid\wirescape-gallery` to the new repository. This PC isn't signed in to GitHub (checked 2026-12-16):
   either the session gets push access to the repository, or the owner runs `gh auth login` on the PC once.
2. In the repository, Settings > Pages > Source: "GitHub Actions". The workflow `.github/workflows/pages.yml` then builds and
   publishes on every push to `main`; it can also be started by hand under Actions.
3. Open the published address and walk through it: sound starts at Enter, each panel opens, plays and closes, no errors in the
   console, and once on a phone. Panels that open pages of this site need `works/<id>/` to load under the sub-folder address.
4. Update `AGENTS.md` (work in the repository, pushing is allowed there), `README.md` (the address) and `docs/PLAN.md`.

## To settle before it is public
- **Engine source.** The sound engine, `public/sound/wirescape.wasm`, is GPL-3.0-only, so the site must offer the source it was
  built from. The commit named in `CREDITS.md` is not in the public `wirescape` or `wirescape-lab` repositories (checked 2026-12-16).
  Push that commit to one of them as a tag and link it from `CREDITS.md` and the site, or rebuild the wasm from a public commit.
- **Email address.** Every commit carries the owner's personal email. In a public repository anyone can read it. Using GitHub's
  no-reply address means rewriting the history before the first push, so ask the owner first.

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
