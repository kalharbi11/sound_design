# Putting it online

`npm run build` makes plain files in `dist/`. The visitor's computer does the 3D and the sound; the server only sends files.

## Where it stands (2026-12-16)
The repository is https://github.com/kalharbi11/sound_design (public). Work happens there, and every push to `main` builds and
publishes it at https://kalharbi11.github.io/sound_design/ through `.github/workflows/pages.yml`. The same workflow can be started
by hand under Actions > Publish to GitHub Pages > Run workflow.

## Changing the site
- **Small edits on github.com:** open the file, press the pencil, commit to `main`. The signs' words are in `src/works.js`.
- **On the PC:** `C:\Users\khalid\wirescape-gallery` is a copy of the repository. `git pull` before starting, `git push` to publish.
- **After a push:** look at the Actions tab. If the build fails, the old site stays up.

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
