/* Encryption and unlocking.
 *
 * The notebook is encrypted with a random 256-bit data key (AES-GCM), item
 * by item: each record, each stroke and each stamp is sealed separately. The
 * sync server can still merge (it sees ids and timestamps, never content),
 * and the copy in this browser's storage is the same ciphertext.
 *
 * The data key is stored twice, wrapped:
 *  - with a key stretched from your passphrase (PBKDF2, 600k rounds). This
 *    copy syncs, so any device that knows the passphrase can open the
 *    notebook. It is also your recovery.
 *  - per device, with a secret released by the device's own lock: Touch ID or
 *    the Mac login password on a Mac, fingerprint or screen lock on Android,
 *    Windows Hello on Windows. This uses a passkey with the WebAuthn PRF
 *    extension. That copy never leaves the device.
 *
 * The sync address is derived from the passphrase too, with a different salt
 * and round count, so the server never sees anything that opens the data.
 */

const te = new TextEncoder();
const td = new TextDecoder();
const subtle = () => {
  if (!globalThis.crypto || !crypto.subtle) throw new Error('INSECURE');
  return crypto.subtle;
};

export const b64 = buf => {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
};
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));

const SYNC_SALT = 'break-notebook/v1/sync';
const SYNC_ITER = 310000;
const KEK_ITER = 600000;
export const MIN_PASSPHRASE = 10;

export function cryptoAvailable() {
  return !!(globalThis.crypto && crypto.subtle && globalThis.isSecureContext !== false);
}

async function pbkdf2Bits(pass, salt, iter) {
  const material = await subtle().importKey('raw', te.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return subtle().deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, material, 256);
}

/* 64 hex: the address and credential for the sync server. */
export async function deriveSyncKey(pass) {
  const bits = new Uint8Array(await pbkdf2Bits(pass, te.encode(SYNC_SALT), SYNC_ITER));
  return [...bits].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function kekFrom(pass, saltB64, iter) {
  const bits = await pbkdf2Bits(pass, unb64(saltB64), iter);
  return subtle().importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function seal(key, bytes) {
  const iv = rand(12);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return b64(out);
}
async function unseal(key, str) {
  const u = unb64(str);
  return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12)));
}

const importDek = raw => subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

/* ───────── the unlocked session ───────── */

let session = null;    // { dek: CryptoKey, raw: Uint8Array }
export const isUnlocked = () => !!session;

export async function sealJSON(obj) {
  return seal(session.dek, te.encode(JSON.stringify(obj)));
}
export async function openJSON(str) {
  return JSON.parse(td.decode(await unseal(session.dek, str)));
}

/* ───────── passphrase ───────── */

export async function createVault(pass) {
  const salt = b64(rand(16));
  const kek = await kekFrom(pass, salt, KEK_ITER);
  const raw = rand(32);
  const wrap = await seal(kek, raw);
  session = { dek: await importDek(raw), raw };
  return { salt, iter: KEK_ITER, wrap, v: 1 };
}

/* Throws if the passphrase is wrong (AES-GCM authentication fails). */
export async function unlockWithPassphrase(keys, pass) {
  const kek = await kekFrom(pass, keys.salt, keys.iter || KEK_ITER);
  let raw;
  try { raw = await unseal(kek, keys.wrap); }
  catch { throw new Error('WRONG_PASSPHRASE'); }
  session = { dek: await importDek(raw), raw };
}

/* ───────── device lock (Touch ID / Mac password, fingerprint, Hello) ───────── */

const DEVICE_KEY = 'break/device-unlock';
const HKDF_SALT = te.encode('break-notebook/v1/device');

export function deviceInfo() {
  try { return JSON.parse(localStorage.getItem(DEVICE_KEY) || 'null'); } catch { return null; }
}
export function forgetDevice() {
  try { localStorage.removeItem(DEVICE_KEY); } catch { /* storage blocked */ }
}

export function deviceLockName() {
  const p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua)) return 'Face ID or your passcode';
  if (/Mac/i.test(p) && navigator.maxTouchPoints > 1) return 'Face ID or your passcode';
  if (/Mac/i.test(p)) return 'Touch ID or your Mac password';
  if (/Android/i.test(ua)) return 'your fingerprint or screen lock';
  if (/Win/i.test(p)) return 'Windows Hello';
  return 'your device lock';
}

export async function deviceUnlockAvailable() {
  if (!cryptoAvailable() || !globalThis.PublicKeyCredential) return false;
  try {
    if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return false;
  } catch { return false; }
  try {
    if (typeof PublicKeyCredential.getClientCapabilities === 'function') {
      const caps = await PublicKeyCredential.getClientCapabilities();
      if (caps && caps['extension:prf'] === false) return false;
    }
  } catch { /* unknown: try anyway */ }
  return true;
}

async function prfKey(bytes) {
  const base = await subtle().importKey('raw', bytes, 'HKDF', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: HKDF_SALT, info: te.encode('wrap') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

async function prfEval(credId, salt) {
  const a = await navigator.credentials.get({
    publicKey: {
      challenge: rand(32),
      rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: credId }],
      userVerification: 'required',
      timeout: 120000,
      extensions: { prf: { eval: { first: salt } } }
    }
  });
  const r = a.getClientExtensionResults().prf;
  if (!r || !r.results || !r.results.first) throw new Error('NO_PRF');
  return r.results.first;
}

/* Step 1: create the passkey. Some browsers hand back the PRF secret right
   away; others need a second prompt (step 2). Returns 'done' or 'step2'. */
let pending = null;
export async function enrollDevice() {
  if (!session) throw new Error('LOCKED');
  const prfSalt = rand(32);
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: rand(32),
      rp: { name: 'Break Notebook', id: location.hostname },
      user: { id: rand(16), name: 'Break Notebook', displayName: 'Break Notebook' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 120000,
      extensions: { prf: { eval: { first: prfSalt } } }
    }
  });
  const ext = cred.getClientExtensionResults();
  if (!ext.prf || ext.prf.enabled === false) throw new Error('NO_PRF');
  pending = { credId: new Uint8Array(cred.rawId), prfSalt };
  if (ext.prf.results && ext.prf.results.first) return finishEnroll(ext.prf.results.first);
  try {
    return await finishEnroll(await prfEval(pending.credId, prfSalt));
  } catch (err) {
    if (err && err.message === 'NO_PRF') throw err;
    return 'step2';
  }
}
export async function enrollStep2() {
  if (!pending) throw new Error('NO_PENDING');
  return finishEnroll(await prfEval(pending.credId, pending.prfSalt));
}
async function finishEnroll(secret) {
  const key = await prfKey(secret);
  const wrap = await seal(key, session.raw);
  localStorage.setItem(DEVICE_KEY, JSON.stringify({ credId: b64(pending.credId), prfSalt: b64(pending.prfSalt), wrap, at: Date.now() }));
  pending = null;
  return 'done';
}

export async function unlockWithDevice() {
  const info = deviceInfo();
  if (!info) throw new Error('NO_DEVICE');
  const secret = await prfEval(unb64(info.credId), unb64(info.prfSalt));
  const raw = await unseal(await prfKey(secret), info.wrap);
  session = { dek: await importDek(raw), raw };
}

/* Small secrets kept on this device, sealed with the data key so they are
   useless until the notebook is unlocked (the sync key, for one). */
export async function sealLocal(name, value) {
  localStorage.setItem('break/sealed/' + name, await sealJSON(value));
}
export async function openLocal(name) {
  const s = localStorage.getItem('break/sealed/' + name);
  if (!s) return null;
  try { return await openJSON(s); } catch { return null; }
}
export function dropLocal(name) { localStorage.removeItem('break/sealed/' + name); }
