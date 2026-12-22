# ScreenSavvy on Vercel, Render and Atlas

This deployment uses Vercel Hobby for the React frontend, Render Free for Express, and MongoDB Atlas Free for data. The backend image is stored in a private Docker Hub repository. No Git repository is required. Vercel Hobby is for personal and non-commercial use.

## Set up Atlas

1. Create an Atlas **Free** cluster and a database user with read/write access to the `users` database. Keep paid backups and upgrades disabled.
2. Copy the TLS connection string, including the `/users` database name. URL-encode special characters in the password.
3. Keep the connection string private. You will add Render's outbound IP ranges to the Atlas project IP access list after creating the Render service.

Replace and revoke the TMDB key previously included in `.env.example` through your TMDB account or support. Use the replacement only in Render's environment settings.

## Publish the backend image

1. Start Docker Desktop with its Linux engine. Create a **private** Docker Hub repository named `screensavvy-backend`. Docker Personal currently permits one private repository.
2. Sign in locally with a Docker Hub access token that has push access.

   ```powershell
   docker login --username YOUR_DOCKERHUB_USER
   ./scripts/Publish-Backend.ps1 -DockerHubUser YOUR_DOCKERHUB_USER
   ```

   The script builds a Linux amd64 image and pushes a timestamped tag and `latest`. Enter the token at Docker's password prompt. Secrets must never be copied into the image.

## Create the Render service

1. In Render, create a **Web Service** using **Existing Image**. Enter `docker.io/YOUR_DOCKERHUB_USER/screensavvy-backend:latest`. Add a separate read-only Docker Hub token as the registry credential.
2. Choose the **Free** instance and a region near Atlas. Set these environment variables in the Render dashboard.

   | Variable | Value |
   | --- | --- |
   | `MONGO_URI` | Atlas connection string |
   | `TMDB_API_KEY` | Replacement TMDB API key |
   | `COOKIE_SECURE` | `true` |

   Render supplies `PORT`. Do not put secrets in Vercel environment variables.

3. After the service is created, open **Connect → Outbound** and add its outbound CIDR ranges to the Atlas IP access list. These ranges are shared with other Render services in the region. Keep strong database credentials and avoid `0.0.0.0/0`.
4. Verify `https://YOUR_SERVICE.onrender.com/api/health` returns `{"status":"ready"}`. Set the Render health check path to `/api/health` after Atlas connectivity works.

Render Free sleeps after 15 minutes of inactivity. The next request can take about a minute. Atlas Free can pause after 30 days without activity; resume it in Atlas if needed. The service URL remains assigned while the service exists.

## Deploy the frontend

Sign in to Vercel with a Hobby account and run from the project root.

```powershell
npx --yes vercel@latest login
./scripts/Deploy-Frontend.ps1 -RenderUrl https://YOUR_SERVICE.onrender.com
```

The script writes the fixed Render origin into `vercel.json` and runs a production deployment. On the first run, select the personal account and create or link the ScreenSavvy project. The production URL is the stable `*.vercel.app` project address. The frontend uses same-origin `/api` requests and Secure, HttpOnly session cookies.

The default rewrite points at an invalid placeholder until the script configures it. Re-run the script if the Render hostname changes. Vercel uploads exclude backend files and local secrets.

## Update and verify

1. Run the backend publishing script again. In Render select **Manual Deploy → Deploy latest reference**. Image pushes alone do not trigger redeployment.
2. Run the frontend deployment script after frontend changes. Keep the same Render URL.
3. Open the Vercel production URL. Test registration, login, reload, logout, account deletion and separate users' watchlists. Check movie search, details, trailers and `X-Cache` on repeated TMDB requests.
4. Refresh a nested route and check that JS and CSS load. After Render has slept, verify the startup message and retry behavior. The app retries health checks for up to 110 seconds, then offers a manual retry.
5. Review usage in each dashboard. Free plans have limits and can change. Keep paid upgrades and paid backups disabled if zero spend is required.

## Troubleshooting

- A 503 health response usually means Atlas is unavailable, paused or missing the Render outbound IP ranges. Check Render logs and Atlas Network Access.
- A Vercel 502 may indicate a cold start exceeding the proxy timeout or an incorrect Render hostname. Retry manually and verify the direct health endpoint.
- If login succeeds but the next request is unauthenticated, inspect the browser's cookie and network panels. Check the HTTPS production URL, `COOKIE_SECURE=true`, and that requests go through `/api` on the Vercel origin.
- If Render cannot pull the image, verify the private repository name and read-only registry credential. Keep the image in Docker Hub for restarts.

Platform guides [Vercel rewrites](https://vercel.com/docs/routing/rewrites), [Render image deployment](https://render.com/docs/deploying-an-image), [Render outbound IPs](https://render.com/docs/outbound-ip-addresses), [Atlas Free clusters](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/).
