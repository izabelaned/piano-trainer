#!/usr/bin/env node
// Encrypt the private lesson with your password, for the public site.
//   node tools/encrypt-private.mjs private/lesson.json
// Writes data/private-lesson.enc.json (safe to commit). The plain file stays in private/,
// which is in .gitignore — never commit it. To change the password, run this again.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline";

const src = process.argv[2] || "private/lesson.json";
const out = "data/private-lesson.enc.json";
const plain = readFileSync(src, "utf8");
JSON.parse(plain);                                     // fail early on a broken file

function ask(q) {                                      // password prompt that doesn't echo
  return new Promise(res => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = s => { if (s.includes(q)) process.stdout.write(s); };
    rl.question(q, a => { rl.close(); process.stdout.write("\n"); res(a); });
  });
}

const pw = await ask("Password: ");
if (pw !== await ask("Again: ")) { console.error("Passwords don't match."); process.exit(1); }
if (pw.length < 10) { console.error("Use at least 10 characters — the encrypted file is public."); process.exit(1); }

const { subtle, getRandomValues } = globalThis.crypto;
const b64 = b => Buffer.from(b).toString("base64");
const iter = 600000, salt = getRandomValues.call(crypto, new Uint8Array(16)), iv = getRandomValues.call(crypto, new Uint8Array(12));
const base = await subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
const key = await subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const data = await subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain));
mkdirSync("data", { recursive: true });
writeFileSync(out, JSON.stringify({ v: 1, iter, salt: b64(salt), iv: b64(iv), data: b64(data) }) + "\n");
console.log("Wrote " + out + " — commit it. On devices that remembered the old password, unlock once again.");
