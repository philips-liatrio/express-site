# Setup reference

Day-to-day publishing is described in the [README](../README.md). The steps below
are only for setting the sites up again from scratch.

1. **Repository.** `philips-liatrio/express-site`, with `main` and `test`
   branches. If you use another name, change `GITHUB_REPO` in `wrangler.jsonc`.
2. **Deploys.** Add the Actions secrets `CLOUDFLARE_API_TOKEN` ("Edit Cloudflare
   Workers" permissions, covering both domains) and `CLOUDFLARE_ACCOUNT_ID`.
   Leave Cloudflare's own Git integration disconnected.
3. **Login.** In Cloudflare Zero Trust, add a self-hosted Access application for
   each site, with an Allow policy listing each editor's email. The README says
   which paths each one covers before and after launch.
4. **Configure.** In `wrangler.jsonc`, set production's `ALLOWED_ORIGIN`,
   `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` (from its Access application).
5. **Commit token.** Create a fine-grained GitHub token limited to this one repo
   with Contents read and write, then run `npx wrangler secret put GITHUB_TOKEN`.
   This sets it on production only.
