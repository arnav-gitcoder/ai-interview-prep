# Putting the app online

The app runs as one Docker container that serves the website and the API from the same address. That keeps the login cookie simple and secure, and there is one thing to deploy and roll back. The container includes the Chrome browser that makes the PDFs.

These steps use [Render](https://render.com) and MongoDB Atlas. Any host that runs a Docker container works the same way.

## Before the first deployment

1. Run `npm run check:ai` with your Gemini key in `Backend/.env`. Read the questions it prints, and don't go live until its checks pass.
2. Decide which Gemini plan to use. On the free tier, Google may use what you send to improve its products, and your users' resumes are part of that. A paid key avoids it. If you stay on the free tier, tell your users.
3. Read the privacy page of the app (`Frontend/src/pages/Privacy.jsx`). Add who runs the site and how to reach you.
4. Set a spending limit or budget alert for your Gemini key in Google's console.

## 1. Database

1. In MongoDB Atlas, create a separate cluster or database for the live site. Don't reuse the one you develop with.
2. Create a database user that can only read and write that database, with a long random password.
3. Under **Network Access**, allow only the outbound addresses of your host. On Render, they are on the **Outbound** tab of the service's **Connect** menu. Other Render services in the region share them, so the database password still matters. Use `0.0.0.0/0` only if your host has no fixed addresses.

The app creates its collections and indexes when it starts.

## 2. Host

`render.yaml` holds the settings for Render: a Docker web service in Singapore on the free plan, with the health check and a random `JWT_SECRET`.

1. Put the project in a **private** GitHub repository. `.gitignore` already keeps `Backend/.env` out of it. Check that it isn't in the list of files before you push.
2. In Render, choose **New**, then **Blueprint**, and pick the repository.
3. Render asks for `MONGO_URI` and `GOOGLE_GENAI_API_KEY`. Paste them there and apply.

The free plan is fine for a demo. It sleeps after 15 minutes without visitors, and the next visit then takes about a minute. In a test with the same limits (0.1 CPU and 512 MB), a resume PDF took 11 seconds, and up to 50 seconds with three at once. For real users, choose a paid plan by changing `plan` in `render.yaml`.

**Password reset emails.** `BREVO_API_KEY` and `MAIL_FROM` are optional. If Render asks for them, you can leave them empty and follow step 5 later.

On another host, use at least 512 MB of memory, `/api/health` as the health check, and these settings:

| Setting | Value |
| --- | --- |
| `MONGO_URI` | The connection string of the live database, with the database name before the `?` |
| `JWT_SECRET` | A new random value. Make one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `GOOGLE_GENAI_API_KEY` | A Gemini key that only the live site uses |
| `CLIENT_URL` | The address of the site, such as `https://prep.example.com`. On Render, only needed with your own domain |
| `TRUST_PROXY` | The number of proxies in front of the app. See step 3 |
| `AI_DAILY_LIMIT_PER_USER` | Optional, 40 by default. `render.yaml` sets 20 |
| `AI_DAILY_LIMIT_TOTAL` | Optional, 500 by default. `render.yaml` sets 200. This caps your daily AI cost |
| `BREVO_API_KEY`, `MAIL_FROM` | Optional. The key and the sender address for password reset emails. See step 5 |
| `GEMINI_MODEL` | Optional, `gemini-3.5-flash-lite` by default. On the free Gemini plan it wrote a report in 11 seconds, while `gemini-3.6-flash` took over 90. Run `npm run check:ai` again after a change |
| `GEMINI_FALLBACK_MODEL` | Optional, `gemini-3.6-flash` by default. Used when the first model is slow or fails |

The Dockerfile sets `NODE_ENV=production` and `CHROME_SANDBOX=false`. The app refuses to start in production while `CLIENT_URL` is empty, a localhost address or not HTTPS.

Never put these values in the code or in a chat. Enter them only in the host's settings page.

## 3. Set `TRUST_PROXY`

Rate limits count each visitor by address. The app sees the right address only if it knows how many proxies the host puts in front of it. Render doesn't document the number, so measure it:

1. On Render, use `TRUST_PROXY=3`, which `render.yaml` already sets. On another host, start with `TRUST_PROXY=1`. Then open `https://your-site/api/ip`.
2. Compare it with your address on a site such as <https://whatismyipaddress.com>.
3. If they differ, raise the number by one, deploy and look again. Stop at the first number that matches. A number that is too high lets visitors fake their address.

## 4. Check the live site

- `/api/health` shows `{"status":"ok"}`, and `http://` addresses redirect to `https://`.
- Register, make a plan with a sample resume, answer a question and download a resume.
- Open the plan's address in a private window. It must ask you to log in. Log in there with a second account. It must say that the report was not found.
- Delete the plan, then the second account.
- Look at the host's log. It must not show names, emails, resumes or keys.

## 5. Password reset emails (optional)

Until you do this, the site works without a "Forgot your password?" link. The app sends its emails through the web API of [Brevo](https://www.brevo.com), because Render's free plan blocks the usual ports for email. Brevo's free plan allows 300 emails a day.

1. Create a free Brevo account.
2. Open **Settings**, then **Senders, Domains, IPs**, then **Senders**, and add the address that the emails should come from. Brevo sends a code to it to check that it is yours.
3. Create an API key under **SMTP & API**. Choose an API key, not an SMTP key.
4. On Render, open the service's **Environment** page and add `BREVO_API_KEY` and `MAIL_FROM`, which is the address from step 2. Save and deploy. An existing Blueprint doesn't ask for new values, so add them by hand.
5. Test it with your own account. Look in the spam folder too: a sender without its own domain, such as a Gmail address, lands there more often.

If no email arrives, search the log for `reset_mail_failed`. Brevo can refuse unknown addresses. In that case, add Render's outbound addresses under **Security**, then **Authorized IPs**.

## Updates and rollbacks

Before each update, run `npm run lint`, `npm test` and `npm run build`, and make a backup.

Render starts the new version next to the old one and switches only when the health check passes. A version that can't start never replaces the working one.

To go back, open the service's **Deploys** page and click **Rollback** next to the last good version. This turns off automatic deploys, so turn them on again in **Settings** after you fix the problem. A rollback doesn't change the database.

**Database changes.** Everything added so far is optional fields and new collections, so old data keeps working with the new version and the other way round. Keep it that way: add new fields as optional first, and remove old ones only in a later version, after a backup.

## Backups

Atlas's free cluster has no backups included. Use a paid cluster with backups, or make your own with [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools), at least once a week and before each update:

```
mongodump --uri="YOUR_CONNECTION_STRING" --archive=backup-2027-01-01.gz --gzip
```

Practice restoring into a separate test database, never straight into the live one:

```
mongorestore --uri="TEST_CONNECTION_STRING" --archive=backup-2027-01-01.gz --gzip
```

Backups hold resumes and email addresses. Keep them encrypted, share them with nobody, and delete old ones. When a user deletes their account, their data stays in older backups until you delete those.

## Monitoring

- Point a free uptime monitor at `/api/health` and have it email you.
- Each API request writes one line of JSON to the log with its route, status and time, and a request number that also goes to the browser as `X-Request-Id`. Search the log for `"level":"error"`.
- Watch for `ai_failed` lines. Many of them mean that Gemini is down, or that your key hit its limit.

## If a secret leaks

- **`JWT_SECRET`:** replace it and deploy. Everyone has to log in again.
- **`GOOGLE_GENAI_API_KEY`:** delete the key in Google AI Studio, create a new one and deploy.
- **`BREVO_API_KEY`:** delete the key in Brevo, create a new one and deploy.
- **`MONGO_URI`:** change the database user's password in Atlas, then update the setting.

## Good to know

- **Several servers:** login and burst limits are counted in memory by each server. Daily AI limits are kept in the database and stay correct. Run one server, or move the other limits to a shared store such as Redis.
- **Chrome's sandbox:** Chrome can't use its own sandbox in most containers, so it is off there. To make up for that, the PDF page can't run scripts or open any network address, and the server runs as a user without admin rights.
- **Separate domains:** if you ever host the website and the API on different domains, set `COOKIE_SAMESITE=none`, and set `VITE_API_URL` when you build the website. Some browsers block such cookies, so one address is more reliable.
