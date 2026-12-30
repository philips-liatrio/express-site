# Knoxville Express website

Same stack as ice-site: Astro, Tailwind CSS v4, TypeScript, Cloudflare Workers,
a no-code editor at `/admin` (Cloudflare Access login), and GitHub Actions.

## Develop

Needs Node.js 22+.

```sh
npm install
npm run dev      # http://localhost:4321 (editor at /admin runs in mock mode)
npm run build
```

## Content

Edit at `/admin`, or edit the JSON files in `src/data/` directly. Photos live in
`src/assets/media/`. Empty values show as "coming soon" on the site.

Get a parent's permission before posting a child's name or photo.

## Going live

See `docs/CMS-SETUP.md`.
