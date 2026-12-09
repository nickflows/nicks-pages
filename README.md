# Nick's Pages

A password-protected, interactive "what do you want to do?" page hosted on GitHub Pages.

## How the password works

GitHub Pages can't require a login, so the content is encrypted instead:

- `data/options.json` is the plaintext content. It is **gitignored** and never published.
- `data/options.enc.json` is the AES-256-GCM encrypted copy (key derived from your password with PBKDF2, 600k iterations). This is what gets committed.
- The page asks for the password and decrypts the file in the browser. Without the password, the links and details can't be read, even from the repo.

The page shell (title, layout) is public; only the content is protected. Use a long, unique password.

## Editing content

1. Edit `data/options.json`:
   - `categories`: filter chips (`id`, `label`, optional `icon`).
   - `options`: each card. `category` must match a category `id`. `links` is a list of `{ "label", "url" }`.
2. Re-encrypt (also how you change the password):

   ```sh
   node scripts/encrypt.mjs
   ```

3. Commit and push `data/options.enc.json`.

Each option can be deep-linked with `#<option id>`, e.g. `https://nickflows.github.io/nicks-pages/#website`.

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.
