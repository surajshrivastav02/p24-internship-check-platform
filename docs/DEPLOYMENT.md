# Deploy Listing Check on Vercel

Listing Check serves the student-facing form from `public/`. The form posts to `/api/check`, which runs the Node.js handler in `api/check.js`. Import the repository root so Vercel can deploy both parts.

## Import the project

1. Push the extracted project to GitHub with `package.json`, `vercel.json`, `public/` and `api/` at the repository root. Keep `docs/` alongside them for access through GitHub.
2. In Vercel, open [New Project](https://vercel.com/new), connect the GitHub account and select the repository. If it is private, grant the Vercel GitHub App access to that repository.
3. Use the settings below and choose **Deploy**.

| Setting | Value |
| --- | --- |
| Framework preset | Other |
| Root directory | Repository root (`.`) |
| Node.js version | 24.x (tested locally) |
| Build and install command overrides | Leave unset. The project has no build script or package dependencies. |
| Output directory | `public` (set in `vercel.json`) |
| Environment variables | None required. Set `SERPER_API_KEY` in server-side settings only if you want in-report web search results. |

## Verify the production URL

Open the production URL. Enter **Infosys** as the company, select the upfront-payment checkbox and submit the form. The report should say **Pause and verify** and list **Upfront payment reported**. This works even if a news provider is unavailable.

To check the function directly, replace `YOUR-PRODUCTION-HOST` with the hostname shown in Vercel.

```sh
curl -i -X POST 'https://YOUR-PRODUCTION-HOST/api/check' \
  -H 'Content-Type: application/json' \
  -d '{"company":"Infosys","fee":true}'
```

Expect HTTP 200, JSON and a verdict with title `Pause and verify`. A browser visit directly to `/api/check` sends GET and should return HTTP 405. If the form loads but the POST returns a 404 or HTML, check the project's root directory and confirm that Vercel deployed `api/check.js`.

To verify the source locally, run `npm test` and then `npm start` from the repository root. Open `http://localhost:3000` and repeat the same form check.
