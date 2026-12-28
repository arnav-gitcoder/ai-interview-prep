# AI Interview Prep

Paste a job description, add a resume or a short self-description, and get an interview plan written by Gemini: a match score, likely questions with model answers, skill gaps, and a day-by-day preparation plan. You can practice each question by writing an answer and getting feedback on it, play random multiple-choice rounds, solve coding problems, or sit a mock interview with an AI interviewer that asks follow-up questions and scores you at the end. The app can also write a resume tailored to the job and download it as a PDF.

- **Demo:** visitors can open a finished sample plan at `/demo` without an account. It uses saved results and never calls Gemini.
- **Weak areas:** quizzes and interviews can focus on quiz topics you got wrong, answers that scored below 60, and the skill gaps of your plan.
- **Interview settings:** type, number of questions, difficulty and time per answer.
- **Progress:** a page with your scores over time and your weakest topics.

**Built with:** React 19, Vite, Express 5, MongoDB, Google Gemini, Puppeteer, and CodeMirror for the code editor.

## Start it on Windows

You need about 15 minutes the first time.

### 1. Install Node.js

Download the LTS version from <https://nodejs.org> and install it with the default options. The app needs version 22.12 or later.

### 2. Get a Gemini key

Open <https://aistudio.google.com/apikey>, sign in with a Google account, and click **Create API key**. Copy the key.

On Google's free tier, Google may use what you send to improve its products. Resumes hold personal details, so use a sample resume or a paid key if that matters to you.

### 3. Create a free database

1. Sign up at <https://www.mongodb.com/cloud/atlas/register> and create a free cluster.
2. Open **Clusters** and click **Connect** on your cluster.
3. Add your current IP address, then create a database user. Use only letters and numbers in the password.
4. Choose **Drivers**, then **Node.js**, and copy the connection string.
5. Put your database user's password in place of the password placeholder.
6. Add `interview-prep` just before the `?`, like this: `...mongodb.net/interview-prep?...`

### 4. Set up the app

1. Right-click the zip file, choose **Extract All**, and open the extracted folder until you see `package.json`.
2. Click the address bar of that window, type `cmd`, and press Enter. A Command Prompt opens in the right folder.
3. Run this once. It downloads everything, including the browser that makes the PDFs:

   ```
   npm run setup
   ```

4. Open the settings file:

   ```
   notepad Backend\.env
   ```

5. Paste your connection string after `MONGO_URI=` (replacing what is there) and your Gemini key after `GOOGLE_GENAI_API_KEY=`. Save and close Notepad.

### 5. Start it

```
npm run dev
```

Wait for `Connected to Database`, then open <http://localhost:5173> and register an account. Keep the window open while you use the app. Press Ctrl+C in it to stop.

Next time, you only need step 5.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `npm is not recognized` | Install Node.js, then open a new Command Prompt. |
| `running scripts is disabled on this system` | You are in PowerShell. Use Command Prompt instead. |
| `Check the settings in Backend/.env` | The lines below it name the setting to fix. |
| `querySrv ECONNREFUSED` | Remove the `#` before `DNS_SERVERS` in `Backend\.env`. |
| `Could not connect to any servers in your MongoDB Atlas cluster` | In Atlas, add your current IP address to the access list. It changes when you switch networks. |
| `bad auth` | Check the database user's name and password in `MONGO_URI`. |
| `Port 5173 is already in use` or `EADDRINUSE` | The app is already running in another window. Close that window. |
| `The AI service could not be reached` | Check the Gemini key. The Command Prompt shows Google's exact reason. |

After you change `Backend\.env`, press Ctrl+C and run `npm run dev` again.

## Commands

Run these in the main folder.

| Command | What it does |
| --- | --- |
| `npm run setup` | Installs everything and creates `Backend/.env` |
| `npm run dev` | Starts the API and the website |
| `npm test` | Tests the API without a database or a Gemini key |
| `npm run lint` | Checks the code for mistakes |
| `npm run build` | Builds the website into `Frontend/dist` |
| `npm run test:e2e` | Clicks through the built website in a real browser. Run `npm run build` first. Needs MongoDB on your own computer, and uses a separate test database |
| `npm run check:ai` | Checks the quality of Gemini's real answers with your key. Makes 8 requests |

## Folders

```
Backend/src
  config/       settings and database connection
  controllers/  what each route does
  middlewares/  login check, cross-site protection, uploads, rate limits, request log, errors
  models/       MongoDB collections
  routes/       API addresses
  services/     Gemini, resume reading, PDF, daily AI limits, weak areas, progress, emails, deleting data
Frontend/src
  features/auth/       login, registration and password reset
  features/interview/  new plan, report, answer practice, quiz, mock interview, coding round and progress
                       (demoPlan.js holds the sample plan of the demo)
  pages/               privacy page and error page
```

## How the scores work

Gemini doesn't pick a score. It rates fixed criteria from 0 to 4 and gives a reason for each, and the server works out the score from fixed weights. You can change the weights and the instructions in `Backend/src/services/ai.service.js`.

| Score | Criteria and weights |
| --- | --- |
| Match with the job | Skills 40, experience 30, projects 20, qualifications 10 |
| Practice answer | Answers the question 30, correct and convincing 30, enough detail 20, clear structure 20 |
| Mock interview | The average of its answers, each rated like a practice answer. Skipped questions count as 0 |
| Code | Correct 50, efficient 20, edge cases 15, readable 15 |

The server doesn't run the code of the coding round. Gemini reads it, so its rating can miss mistakes that a test run would find.

## AI requests

| Action | Requests |
| --- | --- |
| Make a plan, write quiz questions, rate an answer, write a resume, write a coding problem, or review code | 1 each |
| Play a quiz round | None. The questions are stored with the plan |
| Mock interview | 1 for each answer and 1 for the rating, so up to 6 with 5 questions. 1 more if the AI writes new questions, which it does for another difficulty, for weak areas, or when the plan has too few |
| The demo | None |

`AI_DAILY_LIMIT_PER_USER` and `AI_DAILY_LIMIT_TOTAL` cap them per day. Users see their requests left and tokens used on the home, plan and account pages. Your total at Google is on the [usage page of Google AI Studio](https://aistudio.google.com/usage).

## Password reset

The website shows "Forgot your password?" only when it can send emails. [DEPLOYMENT.md](DEPLOYMENT.md) explains how to set that up with a free Brevo account. A link works once, for one hour, and a new password logs out all other devices.

## Put it online

Follow [DEPLOYMENT.md](DEPLOYMENT.md).
