/**
 * Google Identity Services (GIS) OAuth 2.0 + RFC 6238 Google Authenticator (TOTP) utilities.
 *
 * - Provides 100% browser-native Google OAuth 2.0 sign-in using the configured public
 *   Google OAuth Client ID whenever the Go backend is not running locally (eliminating
 *   "Network Error" on frontend-only dev runs).
 * - Fetches live Google profile data (sub, name, given_name, family_name, email,
 *   email_verified, picture, hd) directly from https://www.googleapis.com/oauth2/v3/userinfo.
 * - Provides real Web Crypto HMAC-SHA1 RFC 6238 TOTP generation and verification for
 *   Google Authenticator enrollment in Settings when offline from the Go backend.
 */

export const GOOGLE_OAUTH_CLIENT_ID =
  process.env.REACT_APP_GOOGLE_CLIENT_ID ||
  '247438951473-ohis6sjuisp0srmefgrjh4ocqgle1sag.apps.googleusercontent.com';

export interface GoogleUserProfile {
  sub: string;
  name: string;
  given_name?: string;
  family_name?: string;
  email: string;
  email_verified?: boolean;
  picture?: string;
  hd?: string;
}

export interface GoogleGISAuthResult {
  accessToken: string;
  profile: GoogleUserProfile;
  authenticatedAt: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initCodeClient?: (config: {
            client_id: string;
            scope: string;
            ux_mode?: 'popup' | 'redirect';
            redirect_uri?: string;
            select_account?: boolean;
            callback: (response: {
              code?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestCode: () => void;
          };
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            callback: (response: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
          };
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

let gisScriptPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment.'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => {
        gisScriptPromise = null;
        reject(new Error('Failed to load Google Identity Services script.'));
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Could not load Google Sign-In script (check your internet connection or ad-blocker).'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch Google user profile (HTTP ${resp.status}).`);
  }
  const data = await resp.json();
  if (!data?.email) {
    throw new Error('Google account did not return an email address.');
  }
  return {
    sub: String(data.sub || data.id || ''),
    name: String(
      data.name ||
        [data.given_name, data.family_name].filter(Boolean).join(' ') ||
        String(data.email).split('@')[0]
    ),
    given_name: data.given_name ? String(data.given_name) : undefined,
    family_name: data.family_name ? String(data.family_name) : undefined,
    email: String(data.email),
    email_verified: Boolean(data.email_verified ?? true),
    picture: data.picture ? String(data.picture) : undefined,
    hd: data.hd ? String(data.hd) : undefined,
  };
}

/**
 * Opens Google's official OAuth 2.0 Authorization Code popup (GIS Code Model,
 * ux_mode: 'popup', redirect_uri: 'postmessage').
 * Only requires the page origin (e.g. http://localhost:3000) under Authorized
 * JavaScript origins — avoids path-specific redirect_uri_mismatch errors while
 * keeping the OAuth Client Secret strictly on the Go backend.
 */
export async function requestGoogleAuthCodePopup(clientId = GOOGLE_OAUTH_CLIENT_ID): Promise<string> {
  await loadGoogleIdentityScript();
  const initCodeClient = window.google?.accounts?.oauth2?.initCodeClient;
  if (!initCodeClient) {
    throw new Error('Google Identity Services Code Client is unavailable.');
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    const codeClient = initCodeClient({
      client_id: clientId || GOOGLE_OAUTH_CLIENT_ID,
      scope: 'openid email profile',
      ux_mode: 'popup',
      select_account: true,
      callback: (response) => {
        if (response.error) {
          finish(() =>
            reject(
              new Error(
                response.error_description ||
                  (response.error === 'access_denied'
                    ? 'Google sign-in was cancelled.'
                    : `Google OAuth error: ${response.error}`)
              )
            )
          );
          return;
        }
        if (!response.code) {
          finish(() => reject(new Error('Google did not return an authorization code.')));
          return;
        }
        finish(() => resolve(response.code!));
      },
      error_callback: (err) => {
        const type = err?.type || '';
        const errObj: any = new Error(
          type === 'popup_closed'
            ? 'Google sign-in popup was closed before completing authentication.'
            : type === 'popup_failed_to_open'
              ? 'Browser blocked the Google Sign-In popup. Please allow popups for this site and try again.'
              : err?.message || 'Google Sign-In encountered an error.'
        );
        errObj.gisErrorType = type;
        finish(() => reject(errObj));
      },
    });

    codeClient.requestCode();
  });
}

/**
 * Triggers Google's official OAuth 2.0 account-chooser popup in the browser
 * and returns a verified Google user profile (used when Go backend is offline).
 */
export async function signInWithGoogleBrowser(clientId = GOOGLE_OAUTH_CLIENT_ID): Promise<GoogleGISAuthResult> {
  await loadGoogleIdentityScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google Identity Services failed to initialize.');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    const tokenClient = oauth2.initTokenClient({
      client_id: clientId || GOOGLE_OAUTH_CLIENT_ID,
      scope: 'openid email profile',
      prompt: 'select_account',
      callback: (response) => {
        if (response.error) {
          finish(() =>
            reject(
              new Error(
                response.error_description ||
                  (response.error === 'access_denied'
                    ? 'Google sign-in was cancelled.'
                    : `Google OAuth error: ${response.error}`)
              )
            )
          );
          return;
        }
        if (!response.access_token) {
          finish(() => reject(new Error('Google did not return an access token.')));
          return;
        }
        finish(() => resolve(response.access_token!));
      },
      error_callback: (err) => {
        const msg =
          err?.type === 'popup_closed'
            ? 'Google sign-in popup was closed before completing authentication.'
            : err?.type === 'popup_failed_to_open'
              ? 'Browser blocked the Google Sign-In popup. Please allow popups for localhost:3000 and try again.'
              : err?.message || 'Google Sign-In encountered an error.';
        finish(() => reject(new Error(msg)));
      },
    });

    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });

  const profile = await fetchGoogleUserProfile(accessToken);
  return {
    accessToken,
    profile,
    authenticatedAt: new Date().toISOString(),
  };
}

// ── RFC 6238 Google Authenticator (TOTP) Browser Support ────────────────────

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(byteLength = 20): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function buildOtpAuthUri(email: string, secret: string, issuer = 'RivicQ'): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const cleanSecret = secret.replace(/\s+/g, '').toUpperCase();
  return `otpauth://totp/${label}?secret=${cleanSecret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

function decodeBase32(secret: string): Uint8Array {
  const cleaned = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

async function computeTotpAtCounter(secretBytes: Uint8Array, counter: number): Promise<string> {
  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  view.setUint32(0, high, false);
  view.setUint32(4, low, false);

  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes.buffer as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, counterBuf));
  const offset = sig[sig.length - 1] & 0x0f;
  const binCode =
    ((sig[offset] & 0x7f) << 24) |
    ((sig[offset + 1] & 0xff) << 16) |
    ((sig[offset + 2] & 0xff) << 8) |
    (sig[offset + 3] & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

/**
 * Verifies a 6-digit Google Authenticator TOTP code against a Base32 secret
 * allowing +/- 1 time step (30s) for clock skew.
 */
export async function verifyLocalTotpCode(secret: string, code: string): Promise<boolean> {
  const normalized = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  const secretBytes = decodeBase32(secret);
  if (secretBytes.length === 0) return false;

  const currentCounter = Math.floor(Date.now() / 1000 / 30);
  for (const drift of [-1, 0, 1]) {
    const expected = await computeTotpAtCounter(secretBytes, currentCounter + drift);
    if (expected === normalized) return true;
  }
  return false;
}
