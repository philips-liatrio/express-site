// GET /api/admin/content — current editable content for the /admin editor.
// Returns the content as it exists in the deployed build (always matches what's
// live). No secrets required; safe to call in MOCK and LIVE alike.

import type { APIRoute } from "astro";
// Cloudflare runtime env (vars from wrangler.jsonc + secrets; populated in dev
// by the adapter's platformProxy). Replaces the removed Astro.locals.runtime.env.
import { env } from "cloudflare:workers";
import settings from "../../../data/settings.json";
import tryouts from "../../../data/tryouts.json";
import alumni from "../../../data/alumni.json";
import teams from "../../../data/teams.json";
import schedule from "../../../data/schedule.json";
import home from "../../../data/home.json";
import about from "../../../data/about.json";
import type { CmsEnv } from "../../../lib/cms/github";

export const prerender = false;

// Existing photo filenames per folder, discovered at build time.
const names = (glob: Record<string, unknown>) =>
  Object.keys(glob)
    .map((p) => p.split("/").pop() as string)
    .sort();

// One shared media library. The built asset URL lets /admin preview photos even
// when the GitHub repository is private.
const media = import.meta.glob<string>("../../../assets/media/*.{jpeg,jpg,png,JPEG,JPG,PNG}", {
  eager: true,
  query: "?url",
  import: "default",
});
const photoUrls = Object.fromEntries(
  Object.entries(media).map(([p, url]) => [p.split("/").pop() as string, url]),
);
const mediaPhotos = Object.keys(photoUrls).sort();

export const GET: APIRoute = () => {
  const e = env as unknown as CmsEnv;
  const mode = e.GITHUB_TOKEN ? "live" : "mock";

  return new Response(
    JSON.stringify({
      mode,
      repo: e.GITHUB_REPO ?? "",
      branch: e.GIT_BRANCH ?? "main",
      photos: mediaPhotos,
      photoUrls,
      settings,
      tryouts,
      teams,
      alumni,
      schedule,
      home,
      about,
    }),
    {
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
      },
    },
  );
};
