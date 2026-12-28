// Clicks through the built website with a real server, database and browser.
// Only Gemini is replaced. Run "npm run build" in the main folder first.
//
// It empties its database, so it only accepts one on this computer whose name
// ends in "-e2e". Change it with E2E_MONGO_URI.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawn } = require("node:child_process")
const mongoose = require("mongoose")
const puppeteer = require("puppeteer")
const startFakeGemini = require("../fake-gemini")

const MONGO_URI = process.env.E2E_MONGO_URI || "mongodb://127.0.0.1:27017/interview-prep-e2e"
const PORT = 3999
const SITE = `http://localhost:${PORT}`
const SCREENSHOTS = process.env.E2E_SCREENSHOTS
const FIXTURES = path.join(__dirname, "../fixtures")

assert.match(MONGO_URI, /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[\w-]+-e2e$/, "E2E_MONGO_URI must be a local database whose name ends in -e2e")

const sizes = {
    desktop: { width: 1280, height: 850 },
    tablet: { width: 820, height: 1100 },
    mobile: { width: 360, height: 740 }
}

let failed = 0

function check(name, passed) {
    console.log(`${passed ? "PASS" : "FAIL"}  ${name}`)
    if (!passed) failed++
}

async function startSite(gemini) {
    const server = spawn(process.execPath, [ path.join(__dirname, "../../server.js") ], {
        env: {
            ...process.env,
            NODE_ENV: "development",
            PORT,
            MONGO_URI,
            CLIENT_URL: SITE,
            JWT_SECRET: "e2e-secret-that-is-longer-than-32-characters",
            GOOGLE_GENAI_API_KEY: "unused",
            GOOGLE_GEMINI_BASE_URL: gemini.url
        }
    })

    let output = ""
    server.stdout.on("data", (chunk) => { output += chunk })
    server.stderr.on("data", (chunk) => { output += chunk })

    for (let i = 0; i < 100 && !output.includes("Server is running"); i++) {
        await new Promise((resolve) => setTimeout(resolve, 100))
    }
    assert.ok(output.includes("Server is running"), output)

    return { server, getOutput: () => output }
}

async function run() {
    await mongoose.connect(MONGO_URI)
    await mongoose.connection.dropDatabase()

    const gemini = await startFakeGemini()
    const { server, getOutput } = await startSite(gemini)
    const browser = await puppeteer.launch()

    try {
        await clickThrough(browser, gemini)
        await checkServer(gemini, getOutput)
    } finally {
        await browser.close()
        const stopped = new Promise((resolve) => server.once("exit", resolve))
        server.kill("SIGTERM")
        // Windows ends the process at once and reports no exit code.
        check("the server stops cleanly", [ 0, null ].includes(await stopped))
        await gemini.close()
        await mongoose.connection.dropDatabase()
        await mongoose.disconnect()
    }
}

async function clickThrough(browser, gemini) {
    const page = await browser.newPage()
    const problems = []
    page.on("pageerror", (err) => problems.push(err.message))
    page.on("console", (message) => {
        if (/Content Security Policy|Warning:/.test(message.text())) problems.push(message.text())
    })
    await page.setViewport(sizes.desktop)

    const sees = (text) => page.waitForFunction(
        (wanted) => document.body.innerText.toLowerCase().includes(wanted.toLowerCase()), { timeout: 15000 }, text
    ).then(() => true, () => false)

    const press = (text) => page.evaluate((wanted) => {
        const match = [ ...document.querySelectorAll("button, a") ].find((el) => el.innerText.toLowerCase().includes(wanted.toLowerCase()))
        if (!match) throw new Error(`Nothing to press: ${wanted}`)
        match.click()
    }, text)

    const fill = async (selector, text) => {
        const input = await page.waitForSelector(selector)
        await input.click({ count: 3 })
        await input.type(text)
    }

    const register = async (name) => {
        await page.goto(`${SITE}/register`)
        await fill("#username", name)
        await fill("#email", `${name}@example.com`)
        await fill("#password", "long-enough")
        await press("Register")
        return sees("Create Your Custom")
    }

    const checkSizes = async (name) => {
        for (const [ size, viewport ] of Object.entries(sizes)) {
            await page.setViewport(viewport)
            check(`${name} fits on ${size}`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
            if (SCREENSHOTS) {
                fs.mkdirSync(SCREENSHOTS, { recursive: true })
                await page.screenshot({ path: path.join(SCREENSHOTS, `${name}-${size}.png`), fullPage: true })
            }
        }
        await page.setViewport(sizes.desktop)
    }

    // A round of quiz and a mock interview, with an account of its own
    const practice = async () => {
        // Stands in for the browser's speech services, which tests can't talk to.
        await page.evaluateOnNewDocument(() => {
            window.spoken = []
            window.speechSynthesis.speak = ({ text }) => { window.spoken.push(text) }
            window.SpeechRecognition = class {
                start() {
                    this.onresult({ resultIndex: 0, results: [ Object.assign([ { transcript: "I measured it with the Profiler." } ], { isFinal: true }) ] })
                }
                stop() { this.onend() }
                abort() { this.onend() }
            }
        })
        const text = (selector) => page.$eval(selector, (el) => el.innerText)
        const bubbles = () => page.$$eval(".bubble", (all) => all.length)
        const openPlan = async () => { await page.reload(); await sees("Fair match") }

        await register("meera")
        check("a new user has all AI requests left", await sees("40 of 40 AI requests left today") && await sees("0 tokens used"))
        await fill(".panel--left textarea", "React job")
        await fill("#selfDescription", "Two years of React")
        await press("Generate My")
        await sees("Fair match")

        // Quiz
        check("the usage counts the plan", await sees("39 of 40 AI requests left today") && await sees("1,500 tokens used"))
        await press("Quick Practice")
        await press("Start quiz")
        await sees("Question 1 of 10")
        check("the usage updates without a reload", await sees("38 of 40 AI requests left today") && await sees("3,000 tokens used"))
        const asked = new Set()
        const positions = new Set()
        for (let i = 1; i <= 10; i++) {
            await page.waitForFunction((n) => document.querySelector(".quiz__progress")?.innerText.includes(`Question ${n} of`), {}, i)
            asked.add(await text(".quiz-question h3"))
            const right = await page.$$eval(".quiz-option", (all) => all.findIndex((el) => el.innerText.startsWith("useState")))
            positions.add(right)
            await (await page.$$(".quiz-option"))[ i === 1 ? (right + 1) % 4 : right ].click()
            if (i === 1) {
                check("a wrong choice shows the right one and why", await sees("Not quite") && await sees("Correct answer") && await sees("keeps a value between renders"))
                await checkSizes("quiz")
                await press("Road Map")
                await press("Quick Practice")
                check("a round survives a look at another section", await sees("Question 1 of 10"))
            }
            await press(i === 10 ? "Finish" : "Next question")
        }
        check("the quiz counts the right answers", await sees("You got 9 of 10 right"))
        check("a round has 10 different questions, with mixed options", asked.size === 10 && positions.size > 1)
        await press("Another round")
        await sees("Question 1 of 10")
        check("the next round starts with unseen questions", !asked.has(await text(".quiz-question h3")))
        await press("Stop")
        await press("Start writing")
        check("a typed round starts", await sees("Question 1 of 5") && await page.$(".quiz .practice textarea") !== null)
        await press("Stop")

        // Interview
        await press("Mock Interview")
        await press("Read the questions aloud").catch(() => page.click(".mock__toggle input"))
        await press("Start interview")
        check("an interview starts and reads the question aloud", await sees("Question 1 of 5") && await page.evaluate(() => window.spoken.length === 1))
        await press("Speak")
        check("spoken words become the answer", await page.waitForFunction(() => document.querySelector(".mock textarea").value === "I measured it with the Profiler.").then(() => true, () => false))
        await press("Send answer")
        check("the interviewer asks a follow-up question", await sees("What would you do differently today?"))
        await checkSizes("mock")
        await openPlan()
        await press("Mock Interview")
        await press("Continue interview")
        check("an interview goes on after a reload", await sees("I measured it with the Profiler") && await sees("What would you do differently today?"))
        await fill(".mock textarea", "I would measure first.")
        await press("Send answer")
        await sees("Question 2 of 5")
        gemini.replies.push(503)
        await fill(".mock textarea", "Answer without a reaction.")
        await press("Send answer")
        check("the interview goes on when the AI fails", await sees("Question 3 of 5"))
        await press("Skip question")
        await sees("Question 4 of 5")
        await press("Skip question")
        await sees("Question 5 of 5")
        check("the transcript shows both sides", await bubbles() === 12)
        gemini.replies.push(503, 503, 503)
        await press("Skip question")
        check("a failed rating can be repeated", await sees("could not be reached") && await sees("Get my score"))
        await press("Get my score")
        // Two answers with 78, and three skipped
        check("the interview ends with a score", await sees("31 / 100") && await sees("Name the result of your work"))
        await page.click(".mock-result summary")
        await checkSizes("mock-result")
        await openPlan()
        await press("Mock Interview")
        check("earlier interviews are listed", await sees("Earlier interviews") && await sees("31 / 100"))

        await page.goto(`${SITE}/account`)
        await fill("#password", "long-enough")
        await press("Delete my account")
        check("deleting an account deletes its interviews", await sees("Your account and all its data were deleted")
            && await mongoose.connection.collection("mockinterviews").countDocuments() === 0)
    }

    // Accounts
    await page.goto(SITE)
    check("visitors are sent to the login page", await sees("Don't have an account"))
    await fill("#email", "asha@example.com")
    await fill("#password", "wrong-password")
    await press("Login")
    check("a wrong password shows a message", await sees("Invalid email or password"))
    await checkSizes("login")
    check("registration works", await register("asha"))
    await checkSizes("register-done-home")
    check("an empty history says so", await sees("Your interview plans will appear here"))
    const cookie = (await browser.cookies()).find(({ name }) => name === "token")
    check("the login cookie is protected", cookie.httpOnly && cookie.sameSite === "Lax")

    // A new plan
    await press("Generate My")
    check("a missing job description shows a message", await sees("Please add a job description"))
    await fill(".panel--left textarea", "Senior React role")
    check("the counter counts", await sees("17 / 10000"))
    await press("Generate My")
    check("a missing profile shows a message", await sees("upload a resume or write"))
    const jobUpload = await page.waitForSelector("input[aria-label='Upload job description']")
    const jobText = () => page.$eval(".panel--left textarea", (el) => el.value)
    await jobUpload.uploadFile(path.join(FIXTURES, "blank.pdf"))
    check("an unreadable job description file shows a message", await sees("No text was found in this job description"))
    check("the typed job description survives a bad file", await jobText() === "Senior React role")
    await jobUpload.uploadFile(path.join(FIXTURES, "resume.docx"))
    check("a job description file fills in the text", await sees("Filled in from resume.docx") && (await jobText()).includes("Asha Rao, React developer"))
    await checkSizes("job-file")
    await fill(".panel--left textarea", "Senior React role")
    const upload = await page.waitForSelector(".dropzone__input")
    await upload.uploadFile(path.join(FIXTURES, "../helpers.js"))
    check("a wrong file type is refused", await sees("choose a PDF or DOCX"))
    await fill("#selfDescription", "Two years of React")
    gemini.replies.push(429, 429)
    await press("Generate My")
    check("an AI failure shows a message", await sees("over its usage limit"))
    check("the form keeps its text after a failure", await page.$eval(".panel--left textarea", (el) => el.value) === "Senior React role")
    gemini.replies.push("broken")
    await press("Generate My")
    check("one bad AI answer is repeated unnoticed", await sees("Fair match"))
    check("the score shows what it is made of", await sees("Qualifications"))

    // Practice
    await press("render a component again? (1)")
    check("a question shows what it is based on", await sees("Based on: React in your resume"))
    await fill(".practice textarea", "too short")
    await press("Get feedback")
    check("a very short answer shows a message", await sees("at least a sentence"))
    await fill(".practice textarea", "It renders again when its state changes.")
    gemini.replies.push(429, 429)
    await press("Get feedback")
    check("a failed rating says that the answer is saved", await sees("Your answer is saved"))
    await page.reload()
    await sees("Fair match")
    await press("render a component again? (1)")
    await page.waitForSelector(".practice textarea")
    check("the answer survives a failed rating and a reload", await page.$eval(".practice textarea", (el) => el.value) === "It renders again when its state changes.")
    await press("Get feedback")
    check("feedback shows a score and advice", await sees("78 / 100") && await sees("Add an example from one of your projects"))
    await checkSizes("report")
    await page.reload()
    await sees("Fair match")
    await press("render a component again? (1)")
    check("feedback is still there after a reload", await sees("78 / 100"))

    // Resume PDF
    const reportUrl = page.url()
    const reportId = reportUrl.split("/").pop()
    const downloads = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-"))
    const session = await page.createCDPSession()
    await session.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads })
    await press("Download Resume")
    const pdf = path.join(downloads, `resume_${reportId}.pdf`)
    for (let i = 0; i < 80 && !fs.existsSync(pdf); i++) await new Promise((resolve) => setTimeout(resolve, 250))
    check("the resume PDF downloads", fs.existsSync(pdf) && fs.readFileSync(pdf).subarray(0, 5).toString() === "%PDF-")
    check("the PDF page can't reach the network", gemini.leaks === 0)
    const { extractResumeText } = require("../../src/services/resume.service")
    const pdfText = await extractResumeText(fs.readFileSync(pdf))
    check("the PDF page can't run scripts or read files", pdfText.includes("React developer") && !/SCRIPT RAN|root:/.test(pdfText))

    // Files
    for (const name of [ "resume.docx", "resume.pdf" ]) {
        await press("AI Interview Prep")
        await fill(".panel--left textarea", "React job")
        await (await page.waitForSelector(".dropzone__input")).uploadFile(path.join(FIXTURES, name))
        await sees(name)
        await press("Generate My")
        check(`a plan from ${name} works`, await sees("Fair match"))
    }

    // Other people's data
    await press("Log out")
    await sees("Don't have an account")
    const oldSession = await fetch(`${SITE}/api/interview`, { headers: { Cookie: `token=${cookie.value}` } })
    check("the old session is refused after logout", oldSession.status === 401)
    await register("ravi")
    await page.goto(reportUrl)
    check("another user can't open the report", await sees("report not found"))
    const statuses = await page.evaluate(async (id) => {
        const send = (method, url, body) => fetch(url, { method, body, headers: { "Content-Type": "application/json" } }).then((res) => res.status)
        return [
            await send("POST", `/api/interview/resume/pdf/${id}`),
            await send("DELETE", `/api/interview/report/${id}`),
            await send("POST", `/api/interview/report/${id}/answers`, JSON.stringify({ section: "technical", questionIndex: 0, answer: "a".repeat(30) }))
        ]
    }, reportId)
    check("another user can't download, delete or answer it", statuses.every((status) => status === 404))

    // Deleting
    await page.goto(SITE)
    await fill(".panel--left textarea", "React job")
    await fill("#selfDescription", "Two years of React")
    await press("Generate My")
    await sees("Fair match")
    await press("Delete this plan")
    await sees("Press again")
    await press("Press again")
    check("a plan can be deleted", await sees("Your interview plans will appear here"))
    await page.goto(`${SITE}/privacy`)
    check("the privacy page opens", await sees("How we handle your data"))
    await checkSizes("privacy")
    await page.goto(reportUrl.replace(/interview.*/, "login"))
    await fill(".panel--left textarea", "x")
    await page.goto(`${SITE}/account`)
    await sees("Delete account")
    await checkSizes("account")
    await fill("#password", "wrong-password")
    await press("Delete my account")
    check("deleting the account needs the right password", await sees("password is not correct"))
    await fill("#password", "long-enough")
    await press("Delete my account")
    check("the account can be deleted", await sees("Your account and all its data were deleted"))
    await fill("#email", "ravi@example.com")
    await fill("#password", "long-enough")
    await press("Login")
    check("a deleted account can't log in", await sees("Invalid email or password"))

    await practice()

    check(`no errors in the browser ${problems.join(" | ")}`, problems.length === 0)
}

async function checkServer(gemini, getOutput) {
    const count = (name) => mongoose.connection.collection(name).countDocuments()
    const users = await mongoose.connection.collection("users").find().toArray()

    check("only the deleted account's data is gone", users.length === 1 && await count("interviewreports") === 3 && await count("practiceanswers") === 1)
    check("passwords are stored as hashes", users.every(({ password }) => password.startsWith("$2")))

    const health = await fetch(`${SITE}/api/health`)
    check("the health check answers", health.status === 200)

    const home = await fetch(SITE)
    check("the website sends security headers", home.headers.get("content-security-policy").includes("script-src 'self'") && home.headers.get("x-frame-options") === "SAMEORIGIN")
    check("an unknown API address gives a JSON error", (await fetch(`${SITE}/api/nothing`)).headers.get("content-type").includes("json"))

    const plan = await mongoose.connection.collection("interviewreports").findOne()
    const output = getOutput()
    const secrets = [ "asha@example.com", "ravi", "long-enough", "Two years of React", "state changes", plan._id.toString(), "token=" ]
    check("the server log holds no personal data", secrets.every((secret) => !output.includes(secret)))
}

run().then(() => {
    console.log(failed ? `\n${failed} checks failed` : "\nAll checks passed")
    process.exit(failed ? 1 : 0)
}, (err) => {
    console.error(err)
    process.exit(1)
})
