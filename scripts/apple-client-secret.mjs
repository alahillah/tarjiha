#!/usr/bin/env node
/**
 * Generate the "Sign in with Apple" client secret (an ES256-signed JWT) that
 * Supabase needs in its Apple provider → "Secret Key (for OAuth)" field.
 *
 * This is ONLY required for the web OAuth flow. Native iOS sign-in (the mobile
 * app) does not use it — there, Supabase trusts the bundle id `com.tarjiha.app`
 * listed under "Client IDs" and no secret is needed.
 *
 * Apple caps the lifetime at 6 months, so this must be regenerated periodically.
 * Zero dependencies — uses Node's built-in crypto (Node 16+).
 *
 * Usage (values from the Apple Developer portal):
 *   APPLE_TEAM_ID=ABCDE12345 \
 *   APPLE_KEY_ID=KEY1234567 \
 *   APPLE_SERVICES_ID=com.tarjiha.app.web \
 *   APPLE_P8_PATH=~/Downloads/AuthKey_KEY1234567.p8 \
 *   node scripts/apple-client-secret.mjs
 *
 *   APPLE_TEAM_ID    — your 10-char Apple Team ID (top-right of the portal)
 *   APPLE_KEY_ID     — the Key ID of the .p8 you created (Keys section)
 *   APPLE_SERVICES_ID— the Services ID you registered (the WEB client_id, NOT
 *                      the bundle id). Goes in the JWT `sub` claim.
 *   APPLE_P8_PATH    — path to the downloaded AuthKey_XXXX.p8 file
 *
 * Paste the printed token into Supabase → Authentication → Providers → Apple →
 * "Secret Key (for OAuth)".
 */

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import crypto from 'node:crypto';

const { APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_SERVICES_ID, APPLE_P8_PATH } = process.env;

const missing = ['APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_SERVICES_ID', 'APPLE_P8_PATH'].filter(
  (k) => !process.env[k],
);
if (missing.length) {
  console.error(`Missing required env var(s): ${missing.join(', ')}`);
  console.error('See the header of this file for usage.');
  process.exit(1);
}

const b64url = (input) => Buffer.from(input).toString('base64url');
const p8Path = APPLE_P8_PATH.startsWith('~') ? APPLE_P8_PATH.replace('~', homedir()) : APPLE_P8_PATH;

const now = Math.floor(Date.now() / 1000);
const SIX_MONTHS = 15777000; // Apple's maximum allowed lifetime (seconds)

const header = { alg: 'ES256', kid: APPLE_KEY_ID };
const payload = {
  iss: APPLE_TEAM_ID,
  iat: now,
  exp: now + SIX_MONTHS,
  aud: 'https://appleid.apple.com',
  sub: APPLE_SERVICES_ID,
};

const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;

let privateKey;
try {
  privateKey = crypto.createPrivateKey(readFileSync(p8Path));
} catch (err) {
  console.error(`Could not read the .p8 key at "${p8Path}": ${err.message}`);
  process.exit(1);
}

// ES256 JWTs need the signature in raw R||S (JOSE) form, not DER.
const signature = crypto.sign('sha256', Buffer.from(signingInput), {
  key: privateKey,
  dsaEncoding: 'ieee-p1363',
});

const token = `${signingInput}.${b64url(signature)}`;
const expDate = new Date((now + SIX_MONTHS) * 1000).toISOString().slice(0, 10);

console.log(token);
console.error(`\n✓ Apple client secret generated. Expires ${expDate} — regenerate before then.`);
