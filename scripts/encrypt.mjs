// Encrypts data/options.json -> data/options.enc.json.
// Usage: PAGES_PASSWORD='...' node scripts/encrypt.mjs   (or run without it to be prompted)
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";

const SRC = new URL("../data/options.json", import.meta.url);
const OUT = new URL("../data/options.enc.json", import.meta.url);
const ITERATIONS = 600_000;

async function getPassword() {
  if (process.env.PAGES_PASSWORD) return process.env.PAGES_PASSWORD;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const pw = await rl.question("Password: ");
  rl.close();
  return pw;
}

const b64 = (buf) => Buffer.from(buf).toString("base64");

const password = await getPassword();
if (password.length < 8) {
  console.error("Use a password of at least 8 characters.");
  process.exit(1);
}

const plaintext = await readFile(SRC, "utf8");
JSON.parse(plaintext);

const { subtle } = globalThis.crypto;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const baseKey = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
const key = await subtle.deriveKey(
  { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
  baseKey,
  { name: "AES-GCM", length: 256 },
  false,
  ["encrypt"]
);
const ciphertext = await subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));

await writeFile(
  OUT,
  JSON.stringify({ iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), ciphertext: b64(ciphertext) }, null, 2) + "\n"
);
console.log("Wrote data/options.enc.json");
