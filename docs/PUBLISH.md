# Putting it online

`npm run build` makes plain files in `dist/`. The visitor's computer does the 3D and the sound; the server only sends files.

**GitHub Pages.** Create a GitHub repository and push `main`. In Settings > Pages set Source to "GitHub Actions", then in
Actions run "Publish to GitHub Pages". It only runs when started by hand. Limits (checked 2026-12-15): 1 GB site,
about 100 GB of traffic a month, not for running an online business.

**Own server (Vultr, 1 GB).** Enough: it only needs a web server. Build here, not on the server, and copy `dist/` to it.
With Caddy, which gets the https certificate by itself:

    gallery.example.com {
        root * /var/www/gallery
        encode zstd gzip
        file_server
    }

**https is required** either way: browsers only allow AudioWorklet, which the sound uses, on https or localhost.
The server must send `.wasm` files as `application/wasm` (GitHub Pages and Caddy do).
