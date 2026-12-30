// @ts-check
import { defineConfig, sessionDrivers } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss()]
  },

  // We don't use Astro sessions. Adding SSR endpoints (the /admin API) flips
  // the Cloudflare adapter into server mode, where it otherwise auto-enables a
  // Workers-KV-backed session store and injects a `SESSION` KV binding — which
  // would require creating/binding a KV namespace just to deploy. Pointing
  // sessions at the in-memory driver avoids that external dependency entirely.
  session: { driver: sessionDrivers.memory() },

  // imageService: 'compile' optimizes images with sharp at BUILD time into
  // static .webp files. Our pages are prerendered, so this avoids any runtime
  // image endpoint / Cloudflare Images binding (which wasn't configured and
  // caused images to break on Cloudflare).
  //
  // platformProxy.enabled exposes the Cloudflare runtime (env vars / secrets
  // from wrangler.jsonc + .dev.vars) to server endpoints during `astro dev`,
  // so the /admin save endpoint can run in MOCK mode locally.
  adapter: cloudflare({
    imageService: "compile",
    platformProxy: { enabled: true },
  }),
});