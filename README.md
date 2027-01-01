# Knoxville Express website

Astro, Tailwind CSS v4 and TypeScript on Cloudflare Workers, with a no-code
editor at `/admin`, deployed by GitHub Actions.

**Coming back after a break? Start here.**

## Test and production

| | Test | Production |
| --- | --- | --- |
| Address | https://expressbaseball.redins-test.com | https://knoxvilleexpressbaseball.com |
| Git branch | `test` | `main` |
| Cloudflare Worker | `express-site-test` | `express-site` |
| `/admin` editor | Practice only, saves nothing | Saves for real |
| Login (Cloudflare Access) | Always | Until launch, then `/admin` only |

A push to either branch builds and deploys that site
(`.github/workflows/deploy.yml`). Check progress in the repo's
[Actions tab](https://github.com/philips-liatrio/express-site/actions). The
settings for both Workers are in `wrangler.jsonc`.

## Change the code or design

1. Bring `test` up to date with production (see the next section but one).
2. Commit to `test` and push. Never push code straight to `main`, which
   deploys production and is not protected by a branch rule.
3. Check the test site.
4. Promote: [open a pull request from `test` into `main`](https://github.com/philips-liatrio/express-site/compare/main...test)
   and merge it with **Create a merge commit** (not squash or rebase, which make
   the branches drift apart). Keep the `test` branch.

Everything on `test` is promoted together, so check there is nothing unfinished
on it before you merge.

## Change the content

Use https://knoxvilleexpressbaseball.com/admin/ and check that the badge says
**LIVE**. A save commits to `main` and is on the site in a minute or two. It
does not go through test first. Wait for that deploy before saving again, or the
editor may still hold the old content and overwrite your last save.

The test editor says **LOCAL MOCK**. You can try things there, but nothing is
kept.

Content lives in `src/data/`, photos in `src/assets/media/`. Empty values show
as "coming soon". Get a parent's permission before posting a child's name or
photo.

## Copy production content back to test

Editor saves only reach `main`, so `test` falls behind. Either
[open a pull request from `main` into `test`](https://github.com/philips-liatrio/express-site/compare/test...main)
and merge it, or run:

```sh
git fetch origin
git switch test
git pull
git merge origin/main
git push origin test
```

If GitHub says there is nothing to compare, `test` is already up to date. If
there is a conflict in `src/data/`, keep the values from `main` unless the code
change needs a new shape for that file.

## Secrets (names only, never commit values)

| Name | Where it is stored | Used for |
| --- | --- | --- |
| `GITHUB_TOKEN` | Cloudflare → Workers & Pages → `express-site` → Settings → Variables and Secrets, type **Secret** | Lets the production editor commit |
| `CLOUDFLARE_API_TOKEN` | GitHub repo → Settings → Secrets and variables → Actions | Deploys both sites |
| `CLOUDFLARE_ACCOUNT_ID` | Same place | Deploys both sites |

- Never add `GITHUB_TOKEN` to `express-site-test`.
- Add it as **Secret**, not Text. Deploys replace Text variables with what is in
  `wrangler.jsonc`.

## Renew the GitHub token

Do this when GitHub emails that the token is expiring, or when a save fails with
`401 Bad credentials`.

1. On [GitHub's fine-grained tokens page](https://github.com/settings/personal-access-tokens),
   open the token and choose **Regenerate token**. If it is gone,
   [create one](https://github.com/settings/personal-access-tokens/new): only the
   `express-site` repository, with **Contents: Read and write**.
2. Copy the new value (it starts with `github_pat_`).
3. In Cloudflare, edit `GITHUB_TOKEN` on the `express-site` Worker, paste it,
   keep the type **Secret** and deploy.
4. Save something in the production editor to check it.

If deploys fail with a Cloudflare authentication error, renew
`CLOUDFLARE_API_TOKEN` instead: create a token from the "Edit Cloudflare
Workers" template covering both domains, and update the GitHub Actions secret.

## Launch checklist

The working to-do list is the Claude doc "Knoxville Express website to-do list".
What was left on 1 January 2027:

- [ ] Replace test text and fill in real contact, tryout and About information
- [ ] Get each player's OK for their name and photo (a parent's if under 18)
- [ ] Check every page on a phone
- [ ] Make `www.knoxvilleexpressbaseball.com` work
- [ ] Update packages that have security warnings
- [ ] Note when the GitHub token expires
- [ ] Decide whether to make this repository private (it is public, including
      player names and photos)
- [ ] Open production to the public (below)

**Open production to the public:** in Cloudflare
[Zero Trust](https://one.dash.cloudflare.com) → Access controls → Applications,
edit the application for `knoxvilleexpressbaseball.com`. Replace its `/*`
destination with two: `knoxvilleexpressbaseball.com/admin` and
`knoxvilleexpressbaseball.com/api/admin`. Edit the existing application rather
than making a new one, so `CF_ACCESS_AUD` in `wrangler.jsonc` stays valid.
Then, in a private window, check that the home page loads without a login, that
`/admin` still asks for one, and that you can still save. Leave the test site's
application alone.

## Develop locally

Needs Node.js 22.12 or newer.

```sh
npm install
npm run dev      # http://localhost:4321 (editor runs in mock mode)
npm run build
```
