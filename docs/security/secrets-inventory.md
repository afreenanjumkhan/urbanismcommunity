# Secrets inventory

Names, where each lives, who owns it, and rotation. **Never values.**

| Name | Stored in | Used by | Owner | Rotation |
|---|---|---|---|---|
| `DATABASE_URL` | Railway service variables (reference to the Postgres service) | API | Railway / owner | On suspected leak; Railway rotates with the database |
| `AUTH_JWT_SECRET` | Railway service variables | API: signs board tokens | Owner | Yearly, or at once on a leak. Rotating signs everyone out. |
| `AUTH_BOOTSTRAP_TOKEN` | Railway service variables, plus a private file on the owner's computer, outside the repository | API: one-time super-admin activation | Owner | Remove from Railway after activation, and delete the private file |
| `ALLOWED_ORIGINS` | Railway service variables | API: CORS and origin guard | Owner | Not secret. Change only with domains. |
| `PASSWORD_BREACH_CHECK` | Railway (unset means on) | API | Owner | Not secret |
| `VITE_API_URL` | Vercel project env | Website build | Owner | Not secret |
| Vercel and Railway CLI sessions | The owner's machine | Deploys | Owner | Sign out of unused machines |
| GitHub credentials | The owner's machine | Pushes to `afreenanjumkhan/urbanismcommunity` | Owner | Per GitHub policy |
| Planned: `MIGRATE_DATABASE_URL`, `ORIGIN_AUTH_SECRET`, backup `age` key, log-drain token | Not created yet (phases E and F) | | Owner | |

CI generates its own throwaway sign-in secrets on every run, so none are stored in GitHub.
