#!/usr/bin/env node
// Encrypts private/review-source.html into review/index.html.
// The plaintext never ships: the page only holds AES-256-GCM ciphertext,
// and the browser decrypts it after deriving a key from the password (PBKDF2-SHA256).
//
// Usage: REVIEW_PASSWORD='...' node tools/build-review.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const password = process.env.REVIEW_PASSWORD;
if (!password) {
  console.error('Set REVIEW_PASSWORD in the environment.');
  process.exit(1);
}

const ITERATIONS = 600000;
const root = new URL('..', import.meta.url);
const source = readFileSync(new URL('private/review-source.html', root), 'utf8');

const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
  baseKey,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt']
);
const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(source)));

const b64 = (u8) => Buffer.from(u8).toString('base64');
const payload = JSON.stringify({ s: b64(salt), i: b64(iv), c: b64(cipher), n: ITERATIONS });

const shell = readFileSync(new URL('tools/review-shell.html', root), 'utf8');
writeFileSync(new URL('review/index.html', root), shell.replace('__PAYLOAD__', () => payload));
console.log(`review/index.html written (${cipher.length} encrypted bytes).`);
