// POST /api/admin/save — save edited content.
//
//   MOCK (no GITHUB_TOKEN, i.e. local dev): validates the payload and reports
//   what WOULD be committed, but never touches GitHub/main.
//
//   LIVE (token present): enforces the Origin allowlist + Cloudflare Access
//   JWT, then commits the changed files to the branch in one commit.

import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import settingsCur from "../../../data/settings.json";
import tryoutsCur from "../../../data/tryouts.json";
import alumniCur from "../../../data/alumni.json";
import teamsCur from "../../../data/teams.json";
import scheduleCur from "../../../data/schedule.json";
import homeCur from "../../../data/home.json";
import aboutCur from "../../../data/about.json";
import { commitFiles, type CmsEnv, type FileEntry } from "../../../lib/cms/github";
import { verifyAccessJwt } from "../../../lib/cms/access";

export const prerender = false;

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const serialize = (obj: unknown) => JSON.stringify(obj, null, 2) + "\n";

function readCookie(request: Request, name: string): string {
  const cookie = request.headers.get("cookie") ?? "";
  const m = cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : "";
}

// Reject obviously unsafe image filenames before committing them.
const SAFE_IMAGE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(jpe?g|png)$/i;

export const POST: APIRoute = async ({ request }) => {
  const e = env as unknown as CmsEnv;
  const live = !!e.GITHUB_TOKEN;

  // --- Security gates (LIVE only — MOCK can't commit, so nothing to guard) ---
  if (live) {
    // Fail closed: never allow live commits unless Cloudflare Access is wired
    // up. This prevents a dangerous window where a token is set but the editor
    // is protected only by the (spoofable) Origin header.
    if (!e.CF_ACCESS_AUD || !e.CF_ACCESS_TEAM_DOMAIN || !e.ALLOWED_ORIGIN) {
      return json(
        {
          ok: false,
          error:
            "Editor not fully configured: ALLOWED_ORIGIN, CF_ACCESS_AUD and CF_ACCESS_TEAM_DOMAIN are required for live saving. Refusing to commit.",
        },
        503,
      );
    }

    const allowed = e.ALLOWED_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
    const origin = request.headers.get("origin");
    if (!origin || !allowed.includes(origin)) {
      return json({ ok: false, error: "Forbidden origin" }, 403);
    }

    const token =
      request.headers.get("cf-access-jwt-assertion") ||
      readCookie(request, "CF_Authorization");
    try {
      await verifyAccessJwt(token, e.CF_ACCESS_TEAM_DOMAIN, e.CF_ACCESS_AUD);
    } catch (err) {
      return json({ ok: false, error: "Not authenticated", detail: String(err) }, 401);
    }
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body" }, 400);
  }

  // Collect only the files that actually changed.
  const files: FileEntry[] = [];
  const changed: string[] = [];
  const candidates: Array<[string, unknown, unknown]> = [
    ["src/data/settings.json", body.settings, settingsCur],
    ["src/data/tryouts.json", body.tryouts, tryoutsCur],
    ["src/data/teams.json", body.teams, teamsCur],
    ["src/data/alumni.json", body.alumni, alumniCur],
    ["src/data/schedule.json", body.schedule, scheduleCur],
    ["src/data/home.json", body.home, homeCur],
    ["src/data/about.json", body.about, aboutCur],
  ];
  for (const [path, next, cur] of candidates) {
    if (next === undefined || next === null) continue;
    const nextStr = serialize(next);
    if (nextStr !== serialize(cur)) {
      files.push({ path, content: nextStr });
      changed.push(path);
    }
  }

  // New/updated photos: [{ name, dataBase64 }] → committed to the media library.
  const images = Array.isArray(body.images) ? body.images : [];
  for (const img of images) {
    if (!img?.name || !img?.dataBase64) continue;
    if (!SAFE_IMAGE.test(img.name)) {
      return json({ ok: false, error: `Unsafe image filename: ${img.name}` }, 400);
    }
    files.push({ path: `src/assets/media/${img.name}`, base64: img.dataBase64 });
    changed.push(`src/assets/media/${img.name}`);
  }

  // Images to remove from the media library: [ "name.jpg", ... ]
  const deletes = Array.isArray(body.deletes) ? body.deletes : [];
  for (const name of deletes) {
    if (typeof name !== "string" || !SAFE_IMAGE.test(name)) {
      return json({ ok: false, error: `Unsafe delete filename: ${name}` }, 400);
    }
    files.push({ path: `src/assets/media/${name}`, delete: true });
    changed.push(`delete src/assets/media/${name}`);
  }

  if (files.length === 0) {
    return json({ ok: true, mode: live ? "live" : "mock", changed: [], message: "No changes to save." });
  }

  if (!live) {
    return json({
      ok: true,
      mode: "mock",
      changed,
      message:
        "MOCK — nothing was committed. This is local dev; set the GITHUB_TOKEN secret on the deployed Worker to enable live saving.",
    });
  }

  try {
    const sha = await commitFiles(
      e,
      files,
      `Content update via /admin (${changed.join(", ")})`,
    );
    return json({ ok: true, mode: "live", changed, commit: sha });
  } catch (err) {
    return json({ ok: false, error: "Commit failed", detail: String(err) }, 502);
  }
};
