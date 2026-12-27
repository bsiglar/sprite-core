/**
 * End-to-end body encryption (SPEC.md §3), suite "x1":
 *   key = HKDF-SHA256(ikm = X25519(myPriv, theirPub), salt = utf8(pairId), info = "opencoms/x1"), 32 bytes
 *   body = XChaCha20-Poly1305(key, nonce = 24 random bytes, aad = "v|id|pair|from|type")
 *   h = HMAC-SHA256(HKDF-SHA256(ikm = key, no salt, info = "opencoms/x1h"), agent, thread, ts, n, c): see headerProof
 * Sealed variant "x1s" (relay MCP -> device): fresh ephemeral X25519 key per envelope, ephemeral pub in `e`.
 * All binary values are base64url without padding. Compatible with libsodium
 * (crypto_scalarmult + crypto_aead_xchacha20poly1305_ietf) plus any HKDF.
 */
import { x25519 } from "@noble/curves/ed25519.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { aadFor, type Envelope, type SealedEncBody, type SharedEncBody } from "./envelope.js";

export const b64u = {
  enc: (b: Uint8Array) => Buffer.from(b).toString("base64url"),
  dec: (s: string) => new Uint8Array(Buffer.from(s, "base64url")),
};

export interface KeyPair { priv: string; pub: string }

export function generateKeyPair(): KeyPair {
  const priv = x25519.utils.randomSecretKey();
  return { priv: b64u.enc(priv), pub: b64u.enc(x25519.getPublicKey(priv)) };
}

export function deriveKey(myPriv: string, theirPub: string, pairId: string): Uint8Array {
  const shared = x25519.getSharedSecret(b64u.dec(myPriv), b64u.dec(theirPub));
  return hkdf(sha256, shared, new TextEncoder().encode(pairId), new TextEncoder().encode("opencoms/x1"), 32);
}

type Header = Pick<Envelope, "v" | "id" | "ts" | "pair" | "from" | "type" | "agent" | "thread">;

/**
 * Locks the header fields that the associated data leaves out to this very body, so that whoever carries the
 * message can't hand it to another agent. Beside the ciphertext, not in it: versions that don't know it pass over it.
 * Each field is its length in bytes, ":" and the field, or "-" when it isn't there, so that none can run into the next.
 */
export function headerProof(key: Uint8Array, header: Pick<Header, "agent" | "thread" | "ts">, sealed: { n: string; c: string }): string {
  const text = new TextEncoder();
  const fields = [header.agent, header.thread, String(header.ts), sealed.n, sealed.c].map((f) => (f == null ? "-" : `${text.encode(f).length}:${f}`));
  return b64u.enc(hmac(sha256, hkdf(sha256, key, undefined, text.encode("opencoms/x1h"), 32), text.encode(fields.join(""))));
}

/**
 * The last character inside the ciphertext of a body that was sent with `h`. Only who has the key can take it off,
 * so it gives away a missing `h`. JSON allows it there: versions that don't know it read the body as before.
 */
const HAS_PROOF = "\n";

/** Without `h`: what the relay's own endpoint seals, and what versions before `h` send. */
export function encryptText(key: Uint8Array, header: Header, text: string): { n: string; c: string } {
  const n = new Uint8Array(randomBytes(24));
  const c = xchacha20poly1305(key, n, aadFor(header)).encrypt(new TextEncoder().encode(text));
  return { n: b64u.enc(n), c: b64u.enc(c) };
}

export function encryptBody(key: Uint8Array, header: Header, body: unknown): SharedEncBody {
  const sealed = encryptText(key, header, JSON.stringify(body) + HAS_PROOF);
  return { $enc: "x1", ...sealed, h: headerProof(key, header, sealed) };
}

/** A body from before `h` opens too: whether to take one is up to the caller (BodyCrypto in packages/bridge/src/link.ts). */
export function decryptBody<B = unknown>(key: Uint8Array, env: Envelope): B {
  const b = env.body as SharedEncBody;
  if (!b || b.$enc !== "x1") throw new Error("body is not x1-encrypted");
  if (b.h !== undefined) {
    const [is, should] = [Buffer.from(String(b.h)), Buffer.from(headerProof(key, env, b))];
    if (is.length !== should.length || !timingSafeEqual(is, should)) throw new Error("the agent, conversation or time was changed on the way");
  }
  const text = new TextDecoder().decode(xchacha20poly1305(key, b64u.dec(b.n), aadFor(env)).decrypt(b64u.dec(b.c)));
  if (b.h === undefined && text.endsWith(HAS_PROOF)) throw new Error("the proof of its agent was taken off on the way");
  return JSON.parse(text) as B;
}

export function sealBody(recipientPub: string, header: Header, body: unknown): SealedEncBody {
  const eph = generateKeyPair();
  const key = deriveKey(eph.priv, recipientPub, header.pair);
  return { $enc: "x1s", e: eph.pub, ...encryptText(key, header, JSON.stringify(body)) };
}

export function openSealed<B = unknown>(recipientPriv: string, env: Envelope): B {
  const b = env.body as SealedEncBody;
  if (!b || b.$enc !== "x1s") throw new Error("body is not x1s-sealed");
  const key = deriveKey(recipientPriv, b.e, env.pair);
  return decryptBody<B>(key, { ...env, body: { $enc: "x1", n: b.n, c: b.c } });
}

export function randomToken(bytes = 24): string {
  return b64u.enc(new Uint8Array(randomBytes(bytes)));
}
