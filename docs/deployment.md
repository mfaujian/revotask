# Deployment

| Part | Platform | URL |
| --- | --- | --- |
| API | Railway, service `revotask-api` | https://revotask-api-production.up.railway.app/api |
| Database | Railway, service `Postgres` (PostgreSQL 18) | private network only for the API |
| Frontend | Vercel, project `revotask` | https://revotask-three.vercel.app |

Production `CORS_ORIGINS` is exactly `https://revotask-three.vercel.app`.

## API on Railway

Variables on `revotask-api` (values live only in Railway):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | reference `${{Postgres.DATABASE_URL}}` |
| `JWT_SECRET_KEY` | 64 random hexadecimal characters, generated with `openssl rand -hex 32` |
| `JWT_ACCESS_TOKEN_EXPIRES_SECONDS` | `3600` |
| `CORS_ORIGINS` | exact allowed origins, comma separated, never `*` |

Service settings:

| Setting | Value |
| --- | --- |
| Pre-deploy command | `flask --app "app:create_app" db upgrade` |
| Start command | `gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2` |
| Health check | `/api/health`, timeout 60 s |
| Restart policy | on failure, 3 retries |

Python 3.14.5 is pinned by `backend/.python-version`.

These are service settings, not a config file. Railway has deprecated `railway.json`, and a new
service does not apply it: the first deploy with that file failed with "No start command detected".

## Redeploying

Deploy from a clean export of committed files, so that local `.env` files cannot be uploaded:

```bash
git archive HEAD backend | tar -x -C <empty-directory>
cd <empty-directory>/backend
railway link --project RevoTask --environment production
railway up --service revotask-api
```

## Frontend on Vercel

Production variables, both set to the API URL including `/api`: `NEXT_PUBLIC_API_BASE_URL`
(public, built into the browser bundle) and `API_BASE_URL` (server only). Deploy the same way,
from a clean export, so that no local file is uploaded:

```bash
git archive HEAD frontend | tar -x -C <empty-directory>
cd <empty-directory>/frontend
npx vercel link --project revotask
rm -f .env.local          # written by `vercel link`; not needed for a deploy
npx vercel deploy --prod
```

## After a deployment

GitHub is not connected to either hosting project: a push deploys nothing. Only the parts that
changed need a deployment. Then run the Playwright suite against the production URL (see the
[README](../README.md#tests)). Use the production URL, `https://revotask-three.vercel.app`.
Vercel protects the per-deployment URLs with a Vercel login, and the API's CORS setting allows
only the production origin.

| Date | Deployed | Commit |
| --- | --- | --- |
| 2026-11-29 | API | `cc6b0fe` (no backend change since) |
| 2026-11-30 | Frontend | `ce25a2f` |

