// Private lesson: its content is stored encrypted (AES-GCM, key from a password via PBKDF2),
// so the public site and repo show nothing of it. Only someone with the password can open it.
// The encrypted file is made with:  node tools/encrypt-private.mjs private/lesson.json
export const ENC_URL = "./data/private-lesson.enc.json";
const KEY_STORE = "pianoTrainerPrivateKey";

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

let encCache;
async function fetchEnc() {
  if (encCache !== undefined) return encCache;
  try {
    const r = await fetch(ENC_URL, { cache: "no-cache" });
    encCache = r.ok ? await r.json() : null;
  } catch (e) { encCache = null; }
  return encCache;
}

export async function hasPrivateFile() { return !!(await fetchEnc()); }

async function deriveKey(password, enc) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: unb64(enc.salt), iterations: enc.iter, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
}

async function decryptWith(key, enc) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(enc.iv) }, key, unb64(enc.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

// Unlock with the password. Returns the lesson data, or null if the password is wrong.
export async function unlock(password, remember) {
  const enc = await fetchEnc();
  if (!enc) return null;
  try {
    const key = await deriveKey(password, enc);
    const data = await decryptWith(key, enc);
    if (remember) localStorage.setItem(KEY_STORE, b64(await crypto.subtle.exportKey("raw", key)));
    return data;
  } catch (e) { return null; }
}

// On a device where "remember" was ticked: open without asking.
export async function unlockRemembered() {
  const raw = localStorage.getItem(KEY_STORE);
  if (!raw) return null;
  const enc = await fetchEnc();
  if (!enc) return null;
  try {
    const key = await crypto.subtle.importKey("raw", unb64(raw), "AES-GCM", false, ["decrypt"]);
    return await decryptWith(key, enc);
  } catch (e) { localStorage.removeItem(KEY_STORE); return null; }   // file re-encrypted with a new password
}

export function forget() { localStorage.removeItem(KEY_STORE); }
