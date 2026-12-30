// ============================================================================
//  Cloudflare Access JWT verification.
//
//  Cloudflare Access (Zero Trust) sits in front of /admin and /api/admin/* and
//  authenticates the editor with email/Google — no GitHub. On every allowed
//  request it injects a signed JWT (header `Cf-Access-Jwt-Assertion`, also the
//  `CF_Authorization` cookie). We re-verify it here as defense-in-depth, so the
//  commit endpoint can't be reached by bypassing Access (e.g. via workers.dev).
//
//  Verification: RS256 signature against the team's published JWKS, plus issuer,
//  audience (the Access application's AUD tag), and expiry checks.
// ============================================================================

function b64urlToBytes(s: string): Uint8Array {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlToString(s: string): string {
  return new TextDecoder().decode(b64urlToBytes(s));
}

let cachedKeys: { at: number; keys: any[] } | null = null;

export interface AccessPayload {
  email?: string;
  sub?: string;
  aud: string | string[];
  iss: string;
  exp: number;
  [k: string]: unknown;
}

export async function verifyAccessJwt(
  token: string,
  teamDomain: string,
  aud: string,
): Promise<AccessPayload> {
  if (!token) throw new Error("No Access token present");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed Access token");
  const [h, p, sig] = parts;

  const header = JSON.parse(b64urlToString(h));
  const payload = JSON.parse(b64urlToString(p)) as AccessPayload;

  const iss = `https://${teamDomain}`;
  if (payload.iss !== iss) throw new Error("Access token: bad issuer");

  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(aud)) throw new Error("Access token: bad audience");

  if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) {
    throw new Error("Access token expired");
  }

  // Fetch + cache the signing keys (rotated periodically by Cloudflare).
  if (!cachedKeys || Date.now() - cachedKeys.at > 3_600_000) {
    const res = await fetch(`${iss}/cdn-cgi/access/certs`);
    if (!res.ok) throw new Error("Cannot fetch Access signing keys");
    const data = (await res.json()) as { keys?: any[] };
    cachedKeys = { at: Date.now(), keys: data.keys ?? [] };
  }

  const jwk = cachedKeys.keys.find((k: any) => k.kid === header.kid);
  if (!jwk) throw new Error("Access token: signing key not found");

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const ok = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    b64urlToBytes(sig),
    new TextEncoder().encode(`${h}.${p}`),
  );
  if (!ok) throw new Error("Access token: invalid signature");

  return payload;
}
