# Test and production

| Site | Branch | Address |
| --- | --- | --- |
| Production | `main` | https://knoxvilleexpressbaseball.com |
| Test | `test` | https://expressbaseball.redins-test.com |

**Code changes:** push to `test`, check the test site, then merge a pull request
from `test` into `main`. The merge deploys production. Merge `main` into `test`
before starting a change, so the test site has the latest content.

**Content changes:** use `/admin` on production. Saves commit to `main` and are
live in a minute or two. The test site's editor is in mock mode.

# Going live

1. **Repository.** Push this project to `philips-liatrio/express-site` on `main`.
   If you use another name, change `GITHUB_REPO` in `wrangler.jsonc`.
2. **Deploys.** In the repo, add the Actions secrets `CLOUDFLARE_API_TOKEN`
   ("Edit Cloudflare Workers" permissions) and `CLOUDFLARE_ACCOUNT_ID`. Every
   push to `main` then builds and deploys (`.github/workflows/deploy.yml`).
   Leave Cloudflare's own Git integration disconnected.
3. **Protect the editor.** In Cloudflare Zero Trust, add a self-hosted Access
   application covering `<site host>/admin` and `<site host>/api/admin`, with an
   Allow policy listing each editor's email.
4. **Configure.** In `wrangler.jsonc`, set `ALLOWED_ORIGIN` (for example
   `https://expressbaseball.redins-test.com`), `CF_ACCESS_TEAM_DOMAIN` and
   `CF_ACCESS_AUD` (from the Access application).
5. **Commit token.** Create a fine-grained GitHub token limited to this one repo
   with Contents read and write, then run
   `npx wrangler secret put GITHUB_TOKEN`. Saving in `/admin` is live after this.
