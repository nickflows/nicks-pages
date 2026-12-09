# Seattle winter spots

A password-protected list of cozy winter spots in Seattle, hosted on GitHub Pages.

## How the password works

GitHub Pages can't require a login, so the content is encrypted instead:

- `data/places.json` is the plaintext content. It is **gitignored** and never published.
- `data/places.enc.json` is the AES-256-GCM encrypted copy (key derived from your password with PBKDF2, 600k iterations). This is what gets committed.
- The page asks for the password and decrypts the file in the browser. Without the password, the links and details can't be read, even from the repo.

The page shell (title, layout) is public; only the content is protected. Use a long, unique password.

## Editing content

1. Edit `data/places.json` (places, areas, categories, start-here picks, notes).
2. Re-encrypt (also how you change the password):

   ```sh
   node scripts/encrypt.mjs
   ```

3. Commit and push `data/places.enc.json`.

Visitors can star places (saved in their browser) and copy a link to their picks.

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.
