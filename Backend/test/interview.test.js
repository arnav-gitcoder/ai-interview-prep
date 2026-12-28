const { test, before, beforeEach, after, mock } = require("node:test")
const assert = require("node:assert/strict")
const JSZip = require("jszip")
const { ai, question, userModel, blacklistModel, reportModel, answerModel, usageModel, mockInterviewModel, quizResultModel, codingChallengeModel, fixture, loginCookie, query, startServer } = require("./helpers")
const { aiLimiter } = require("../src/middlewares/rateLimit.middleware")

const OWNER = "64b000000000000000000001"
const STRANGER = "64b000000000000000000002"
const REPORT_ID = "64b0000000000000000000aa"

const storedReport = {
    _id: REPORT_ID, resume: "r", selfDescription: "", jobDescription: "j",
    technicalQuestions: [ question ], behavioralQuestions: [ question ]
}

let server
let usage
let savedAnswer
let savedFeedback

before(async () => {
    server = await startServer()
    mock.method(blacklistModel, "exists", async () => null)
    mock.method(userModel, "exists", async () => true)
    mock.method(reportModel, "create", async (data) => ({ _id: REPORT_ID, ...data }))
    mock.method(reportModel, "findOne", ({ _id, user }) => query(_id === REPORT_ID && user === OWNER ? storedReport : null))
    mock.method(reportModel, "deleteOne", async () => {})
    mock.method(answerModel, "deleteMany", async () => {})
    mock.method(mockInterviewModel, "deleteMany", async () => {})
    mock.method(mockInterviewModel, "find", () => query([]))
    mock.method(answerModel, "findOneAndUpdate", async (filter, { $set }) => { savedAnswer = $set.answer; return { _id: "a1" } })
    mock.method(answerModel, "updateOne", async (filter, { $set }) => { savedFeedback = $set.feedback })
    mock.method(usageModel, "findOneAndUpdate", async ({ _id }) => ({ count: usage[ _id.split(":")[ 1 ] ] ?? 1 }))
})

beforeEach(() => {
    aiLimiter.resetKey(OWNER)
    usage = {}
    savedAnswer = savedFeedback = undefined
    ai.generateInterviewReport.mock.resetCalls()
    ai.generateResumePdf.mock.resetCalls()
    ai.evaluateAnswer.mock.resetCalls()
})

after(() => server.close())

function createReport({ file, name = "resume.pdf", ...fields }) {
    const body = new FormData()
    Object.entries(fields).forEach(([ key, value ]) => body.append(key, value))
    if (file) body.append("resume", new Blob([ file ]), name)

    return fetch(`${server.url}/api/interview`, { method: "POST", headers: { Cookie: loginCookie(OWNER) }, body })
}

/** A small file that takes a lot of memory to open. */
async function bigDocx() {
    const zip = await JSZip.loadAsync(fixture("resume.docx"))
    zip.file("word/document.xml", Buffer.alloc(60 * 1024 * 1024, " "))

    return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" })
}

const downloadResume = (userId, reportId = REPORT_ID) => fetch(`${server.url}/api/interview/resume/pdf/${reportId}`, {
    method: "POST",
    headers: userId ? { Cookie: loginCookie(userId) } : {}
})

test("only the owner can download the resume PDF", async () => {
    assert.equal((await downloadResume(null)).status, 401)
    assert.equal((await downloadResume(STRANGER)).status, 404)
    assert.equal(ai.generateResumePdf.mock.callCount(), 0)

    const res = await downloadResume(OWNER)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get("content-type"), "application/pdf")
})

test("a malformed report id is reported as not found", async () => {
    assert.equal((await downloadResume(OWNER, "abc")).status, 404)
})

test("a damaged report opens without its missing lists", async () => {
    mock.method(answerModel, "find", () => query([]))

    const { interviewReport } = await (await fetch(`${server.url}/api/interview/report/${REPORT_ID}`, {
        headers: { Cookie: loginCookie(OWNER) }
    })).json()

    assert.equal(interviewReport.technicalQuestions.length, 1)
    assert.deepEqual(interviewReport.skillGaps, [])
    assert.deepEqual(interviewReport.preparationPlan, [])
})

test("a self description is enough without a resume", async () => {
    const res = await createReport({ jobDescription: "React job", selfDescription: "Two years of React" })

    assert.equal(res.status, 201)
    assert.equal(ai.generateInterviewReport.mock.calls[ 0 ].arguments[ 0 ].resume, "")
})

for (const name of [ "resume.pdf", "resume.docx" ]) {
    test(`the text of ${name} reaches the AI`, async () => {
        const res = await createReport({ jobDescription: "React job", file: fixture(name), name })

        assert.equal(res.status, 201)
        assert.match(ai.generateInterviewReport.mock.calls[ 0 ].arguments[ 0 ].resume, /Asha Rao, React developer/)
    })
}

function readJobDescription(userId, file) {
    const body = new FormData()
    if (file) body.append("jobDescription", new Blob([ file ]), "job.pdf")

    return fetch(`${server.url}/api/interview/job-description`, {
        method: "POST",
        headers: userId ? { Cookie: loginCookie(userId) } : {},
        body
    })
}

for (const name of [ "resume.pdf", "resume.docx" ]) {
    test(`the text of a job description file comes back without using the AI (${name})`, async () => {
        const res = await readJobDescription(OWNER, fixture(name))

        assert.equal(res.status, 200)
        assert.match((await res.json()).text, /Asha Rao, React developer/)
        assert.equal(ai.generateInterviewReport.mock.callCount(), 0)
    })
}

test("a job description file needs a login and a readable file", async () => {
    assert.equal((await readJobDescription(null, fixture("resume.pdf"))).status, 401)

    for (const file of [ null, "hello", "%PDF-1.4 broken", await bigDocx(), fixture("blank.pdf") ]) {
        const res = await readJobDescription(OWNER, file)
        const { message } = await res.json()

        assert.equal(res.status, 400)
        assert.doesNotMatch(message, /resume/)
    }

    assert.equal((await readJobDescription(OWNER, Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413)
})

const send = (method, path, userId, body) => fetch(`${server.url}/api/interview${path}`, {
    method,
    headers: { "Content-Type": "application/json", Cookie: loginCookie(userId) },
    body: JSON.stringify(body)
})

const goodAnswer = { section: "technical", questionIndex: 0, answer: "React renders again when state changes." }

test("only the owner can delete a report or answer its questions", async () => {
    assert.equal((await send("DELETE", `/report/${REPORT_ID}`, STRANGER)).status, 404)
    assert.equal(reportModel.deleteOne.mock.callCount(), 0)
    assert.equal((await send("POST", `/report/${REPORT_ID}/answers`, STRANGER, goodAnswer)).status, 404)
    assert.equal(savedAnswer, undefined)

    assert.equal((await send("DELETE", `/report/${REPORT_ID}`, OWNER)).status, 200)
    assert.equal(answerModel.deleteMany.mock.callCount(), 1)
    for (const model of [ mockInterviewModel, quizResultModel, codingChallengeModel ]) {
        assert.equal(model.deleteMany.mock.callCount(), 1)
    }
    assert.equal(reportModel.deleteOne.mock.callCount(), 1)
})

test("only the owner can add quiz questions", async () => {
    let update
    mock.method(reportModel, "findOneAndUpdate", (filter, change) => { update = change; return query({ quizQuestions: [ { question: "new" } ] }) })

    assert.equal((await send("POST", `/report/${REPORT_ID}/quiz`, STRANGER)).status, 404)
    assert.equal(ai.generateQuiz.mock.callCount(), 0)

    const res = await send("POST", `/report/${REPORT_ID}/quiz`, OWNER)
    assert.equal(res.status, 201)
    assert.equal((await res.json()).quizQuestions[ 0 ].question, "new")
    assert.equal(update.$push.quizQuestions.$slice, -60)
})

test("an answer is saved and rated", async () => {
    const res = await send("POST", `/report/${REPORT_ID}/answers`, OWNER, goodAnswer)

    assert.equal(res.status, 200)
    assert.equal((await res.json()).answer.feedback.score, 75)
    assert.deepEqual(savedFeedback, { score: 75 })
})

test("an answer is kept when the AI fails", async () => {
    const HttpError = require("../src/utils/httpError")
    ai.evaluateAnswer.mock.mockImplementationOnce(async () => { throw new HttpError(502, "The AI is down.") })

    const res = await send("POST", `/report/${REPORT_ID}/answers`, OWNER, goodAnswer)

    assert.equal(res.status, 502)
    assert.equal((await res.json()).message, "Your answer is saved. The AI is down.")
    assert.equal(savedAnswer, goodAnswer.answer)
})

test("answers are checked before anything is saved", async () => {
    const bad = [
        { ...goodAnswer, answer: "short" },
        { ...goodAnswer, answer: "a".repeat(5001) },
        { ...goodAnswer, answer: { $gt: "" } },
        { ...goodAnswer, section: "__proto__" },
        { ...goodAnswer, questionIndex: 1.5 },
        { ...goodAnswer, questionIndex: 99 }
    ]

    for (const body of bad) {
        const { status } = await send("POST", `/report/${REPORT_ID}/answers`, OWNER, body)
        assert.ok(status === 400 || status === 404, `${status}`)
    }

    assert.equal(savedAnswer, undefined)
})

test("the daily limits stop requests before they reach the AI", async () => {
    usage = { [ OWNER ]: 41 }
    assert.equal((await downloadResume(OWNER)).status, 429)

    usage = { total: 501 }
    assert.equal((await downloadResume(OWNER)).status, 503)

    assert.equal(ai.generateResumePdf.mock.callCount(), 0)
})

test("users see their own usage, and never more than the site has left", async () => {
    const day = new Date().toISOString().slice(0, 10)
    const getUsage = async (userId, entries) => {
        mock.method(usageModel, "find", ({ _id }) => query(entries.filter((entry) => _id.$in.includes(entry._id))))
        const res = await fetch(`${server.url}/api/interview/usage`, { headers: userId ? { Cookie: loginCookie(userId) } : {} })
        return userId ? (await res.json()).usage : res.status
    }
    const own = { _id: `${day}:${OWNER}`, count: 7, tokens: 24000 }

    assert.equal(await getUsage(null, []), 401)

    const usage = await getUsage(OWNER, [ own, { _id: `${day}:total`, count: 100 } ])
    assert.deepEqual([ usage.requestsLeft, usage.requestLimit, usage.tokensUsed ], [ 33, 40, 24000 ])
    assert.ok(new Date(usage.resetsAt) > new Date())

    assert.equal((await getUsage(STRANGER, [ own ])).tokensUsed, 0)
    assert.equal((await getUsage(OWNER, [ own, { _id: `${day}:total`, count: 498 } ])).requestsLeft, 2)
    assert.equal((await getUsage(OWNER, [ { ...own, count: 45 } ])).requestsLeft, 0)
})

test("bursts of AI requests are slowed down", async () => {
    const statuses = []

    for (let i = 0; i < 31; i++) statuses.push((await downloadResume(OWNER)).status)

    assert.equal(statuses[ 29 ], 200)
    assert.equal(statuses[ 30 ], 429)
})

test("a full job description with line breaks fits", async () => {
    // Browsers send every line break in a form as two characters.
    const jobDescription = "line of text here!!\n".repeat(999) + "a".repeat(20)

    assert.equal(jobDescription.length, 20000)
    assert.equal((await createReport({ jobDescription, selfDescription: "me" })).status, 201)
    assert.equal(ai.generateInterviewReport.mock.calls[ 0 ].arguments[ 0 ].jobDescription, jobDescription)
})

const rejected = [
    [ "no job description", 400, () => ({ selfDescription: "me" }) ],
    [ "a job description over 20000 characters", 400, () => ({ jobDescription: "a".repeat(20001), selfDescription: "me" }) ],
    [ "neither resume nor self description", 400, () => ({ jobDescription: "job" }) ],
    [ "a file that is not a resume", 400, () => ({ jobDescription: "job", file: "hello" }) ],
    [ "a damaged PDF", 400, () => ({ jobDescription: "job", file: "%PDF-1.4 broken" }) ],
    [ "a DOCX that unpacks to 60 MB", 400, async () => ({ jobDescription: "job", file: await bigDocx() }) ],
    [ "a PDF without text", 400, () => ({ jobDescription: "job", file: fixture("blank.pdf") }) ],
    [ "a file over 5 MB", 413, () => ({ jobDescription: "job", file: Buffer.alloc(5 * 1024 * 1024 + 1) }) ]
]

for (const [ name, status, fields ] of rejected) {
    test(`rejects ${name} with a message`, async () => {
        const res = await createReport(await fields())

        assert.equal(res.status, status)
        assert.ok((await res.json()).message)
        assert.equal(ai.generateInterviewReport.mock.callCount(), 0)
    })
}

test("a plan isn't saved when its account was deleted while the AI was working", async () => {
    const create = mock.method(reportModel, "create", async () => assert.fail("saved"))
    const exists = userModel.exists
    ai.generateInterviewReport.mock.mockImplementationOnce(async () => {
        userModel.exists = async () => null
        return {}
    })

    try {
        assert.equal((await createReport({ jobDescription: "job", selfDescription: "me" })).status, 401)
    } finally {
        userModel.exists = exists
    }
    assert.equal(create.mock.callCount(), 0)
})

test("broken addresses and old page files are not server errors", async () => {
    assert.equal((await fetch(`${server.url}/api/interview/report/%`, { headers: { Cookie: loginCookie(OWNER) } })).status, 400)
})
